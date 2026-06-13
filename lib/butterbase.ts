/**
 * DealGhost — Butterbase client
 * ─────────────────────────────────────────────────────────────────────────────
 * Tomorrow's wire-up is just: set BUTTERBASE_API_KEY in .env.local
 * and every call below switches from mock → live transparently.
 *
 * BUTTERBASE_API_KEY missing → mock mode. Reads/writes return mock data
 * from lib/mockData + lib/transcripts. Logs once on construction.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * EXPECTED POSTGRES SCHEMA (target — implement in Butterbase migrations)
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *   CREATE TABLE transcripts (
 *     id              TEXT PRIMARY KEY,
 *     company         TEXT NOT NULL,
 *     call_type       TEXT NOT NULL,
 *     date            TIMESTAMPTZ NOT NULL,
 *     duration_min    INT  NOT NULL,
 *     rep             TEXT NOT NULL,
 *     contact         TEXT NOT NULL,
 *     contact_title   TEXT NOT NULL,
 *     outcome         TEXT NOT NULL CHECK (outcome IN ('WON','LOST','OPEN')),
 *     body            TEXT NOT NULL,
 *     pii_redacted    BOOLEAN NOT NULL DEFAULT TRUE,
 *     created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
 *     idempotency_key TEXT UNIQUE
 *   );
 *
 *   CREATE TABLE deals (
 *     id                   TEXT PRIMARY KEY,
 *     name                 TEXT NOT NULL,
 *     company_name         TEXT NOT NULL,
 *     status               TEXT NOT NULL CHECK (status IN ('won','lost','open')),
 *     created_at           TIMESTAMPTZ NOT NULL,
 *     last_contact_at      TIMESTAMPTZ,
 *     arr_at_risk          BIGINT,
 *     predicted_loss_days  INT,
 *     competitor           TEXT,
 *     is_saved_deal        BOOLEAN NOT NULL DEFAULT FALSE,
 *     saved_deal_note      TEXT,
 *     had_early_warning_resolved BOOLEAN NOT NULL DEFAULT FALSE,
 *     pii_redacted         BOOLEAN NOT NULL DEFAULT TRUE,
 *     updated_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
 *     idempotency_key      TEXT UNIQUE
 *   );
 *
 *   CREATE TABLE signals (
 *     id               TEXT PRIMARY KEY,
 *     deal_id          TEXT NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
 *     type             TEXT NOT NULL,
 *     description      TEXT NOT NULL,
 *     severity         TEXT NOT NULL CHECK (severity IN ('low','medium','high')),
 *     minute_in_call   INT  NOT NULL,
 *     source           TEXT NOT NULL CHECK (source IN ('ai','auto')),
 *     resolved         BOOLEAN NOT NULL DEFAULT FALSE,
 *     created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
 *     idempotency_key  TEXT UNIQUE
 *   );
 *
 *   -- RAG vectors stored per-signal (best granularity per prior eng review)
 *   CREATE EXTENSION IF NOT EXISTS vector;
 *   CREATE TABLE signal_embeddings (
 *     signal_id   TEXT PRIMARY KEY REFERENCES signals(id) ON DELETE CASCADE,
 *     embedding   vector(768) NOT NULL,
 *     created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
 *   );
 *   CREATE INDEX ON signal_embeddings USING ivfflat (embedding vector_cosine_ops);
 *
 *   -- Patterns: derived layer, rebuilt by background job; stored for fast reads
 *   CREATE TABLE patterns (
 *     id               TEXT PRIMARY KEY,
 *     name             TEXT NOT NULL,
 *     description      TEXT NOT NULL,
 *     confidence       NUMERIC(4,3) NOT NULL,
 *     signal_types     TEXT[] NOT NULL,
 *     deals_found_in   INT NOT NULL,
 *     refreshed_at     TIMESTAMPTZ NOT NULL DEFAULT now()
 *   );
 *
 *   CREATE TABLE risk_assessments (
 *     id              TEXT PRIMARY KEY,
 *     deal_id         TEXT NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
 *     risk_score      INT NOT NULL CHECK (risk_score BETWEEN 0 AND 100),
 *     matched_pattern_ids TEXT[] NOT NULL,
 *     top_signal_ids  TEXT[] NOT NULL,
 *     recommendation  TEXT NOT NULL,
 *     created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
 *   );
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { allDeals, patterns as mockPatterns } from "@/lib/mockData";
import { transcripts as mockTranscripts } from "@/lib/transcripts";
import type { TranscriptRecord } from "@/lib/transcripts";
import type {
  Deal,
  Pattern,
  RiskAssessment,
  Signal,
} from "@/types";

// ─── Errors ────────────────────────────────────────────────────────────────

export type ButterbaseErrorKind =
  | "auth"
  | "not_found"
  | "network"
  | "validation"
  | "rate_limited"
  | "unknown";

export class ButterbaseError extends Error {
  kind: ButterbaseErrorKind;
  status?: number;
  cause?: unknown;
  constructor(
    kind: ButterbaseErrorKind,
    message: string,
    opts?: { status?: number; cause?: unknown }
  ) {
    super(message);
    this.name = "ButterbaseError";
    this.kind = kind;
    this.status = opts?.status;
    this.cause = opts?.cause;
  }
}

// ─── Types ─────────────────────────────────────────────────────────────────

export type ClientMode = "live" | "mock" | "dry-run";

export interface ButterbaseClientOptions {
  apiKey?: string;
  baseUrl?: string;
  mode?: ClientMode;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

export interface PageOpts {
  limit?: number;
  cursor?: string | null;
}

export type SaveOpts = { idempotencyKey?: string };

type EventName =
  | "transcript:saved"
  | "deal:saved"
  | "signal:saved"
  | "pattern:saved"
  | "risk:saved";

type EventPayload = {
  "transcript:saved": { id: string; record: TranscriptRecord };
  "deal:saved": { id: string; deal: Deal };
  "signal:saved": { id: string; signal: Signal; dealId: string };
  "pattern:saved": { id: string; pattern: Pattern };
  "risk:saved": { id: string; assessment: RiskAssessment };
};

type Listener<E extends EventName> = (p: EventPayload[E]) => void;

// ─── Client ────────────────────────────────────────────────────────────────

const DEFAULT_BASE_URL = "https://api.butterbase.io/v1";

export class ButterbaseClient {
  private apiKey: string | undefined;
  private baseUrl: string;
  public readonly mode: ClientMode;
  private listeners: Map<EventName, Set<Listener<EventName>>> = new Map();

  // Stable mock-id memo so re-saves return same ID for same idempotencyKey
  private mockIdMemo = new Map<string, string>();

  constructor(opts: ButterbaseClientOptions = {}) {
    this.apiKey =
      opts.apiKey ??
      (typeof process !== "undefined"
        ? process.env.BUTTERBASE_API_KEY
        : undefined);
    this.baseUrl =
      opts.baseUrl ??
      (typeof process !== "undefined"
        ? process.env.BUTTERBASE_BASE_URL
        : undefined) ??
      DEFAULT_BASE_URL;

    if (opts.mode) {
      this.mode = opts.mode;
    } else if (!this.apiKey) {
      this.mode = "mock";
    } else {
      this.mode = "live";
    }

    if (this.mode === "mock") {
      // eslint-disable-next-line no-console
      console.info("[butterbase] Butterbase not connected yet — mock mode");
    } else if (this.mode === "dry-run") {
      // eslint-disable-next-line no-console
      console.info("[butterbase] dry-run mode — payloads logged, not written");
    }
  }

  // ─── Events ──────────────────────────────────────────────────────────────

  on<E extends EventName>(event: E, listener: Listener<E>): () => void {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event)!.add(listener as Listener<EventName>);
    return () => {
      this.listeners.get(event)?.delete(listener as Listener<EventName>);
    };
  }

  private emit<E extends EventName>(event: E, payload: EventPayload[E]) {
    const set = this.listeners.get(event);
    if (!set) return;
    set.forEach((l) => {
      try {
        (l as Listener<E>)(payload);
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error("[butterbase] listener threw", err);
      }
    });
  }

  // ─── Mock id helper ──────────────────────────────────────────────────────

  private mockId(prefix: string, idempotencyKey?: string): string {
    if (idempotencyKey) {
      const cached = this.mockIdMemo.get(idempotencyKey);
      if (cached) return cached;
      const id = `${prefix}_${idempotencyKey}`;
      this.mockIdMemo.set(idempotencyKey, id);
      return id;
    }
    const rnd =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID().slice(0, 8)
        : Math.random().toString(36).slice(2, 10);
    return `${prefix}_${rnd}`;
  }

  // ─── HTTP plumbing ───────────────────────────────────────────────────────

  private async request<T>(
    path: string,
    init: RequestInit & { idempotencyKey?: string } = {}
  ): Promise<T> {
    if (!this.apiKey) {
      throw new ButterbaseError("auth", "BUTTERBASE_API_KEY is not set");
    }
    const url = `${this.baseUrl.replace(/\/$/, "")}${path}`;
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${this.apiKey}`,
      ...((init.headers as Record<string, string>) ?? {}),
    };
    if (init.idempotencyKey) headers["Idempotency-Key"] = init.idempotencyKey;

    let res: Response;
    try {
      res = await fetch(url, { ...init, headers });
    } catch (cause) {
      throw new ButterbaseError("network", "Butterbase request failed", {
        cause,
      });
    }

    if (res.status === 401 || res.status === 403) {
      throw new ButterbaseError("auth", "Butterbase auth rejected", {
        status: res.status,
      });
    }
    if (res.status === 404) {
      throw new ButterbaseError("not_found", `Butterbase 404 ${path}`, {
        status: res.status,
      });
    }
    if (res.status === 422) {
      throw new ButterbaseError("validation", "Butterbase validation error", {
        status: res.status,
      });
    }
    if (res.status === 429) {
      throw new ButterbaseError("rate_limited", "Butterbase rate limited", {
        status: res.status,
      });
    }
    if (!res.ok) {
      throw new ButterbaseError("unknown", `Butterbase ${res.status}`, {
        status: res.status,
      });
    }

    // 204 No Content
    if (res.status === 204) return undefined as unknown as T;
    return (await res.json()) as T;
  }

  // ─── Mutations ───────────────────────────────────────────────────────────

  async saveTranscript(
    transcript: TranscriptRecord,
    opts: SaveOpts = {}
  ): Promise<string> {
    if (this.mode === "live") {
      const out = await this.request<{ id: string }>("/transcripts", {
        method: "POST",
        body: JSON.stringify(transcript),
        idempotencyKey: opts.idempotencyKey,
      });
      this.emit("transcript:saved", { id: out.id, record: transcript });
      return out.id;
    }
    if (this.mode === "dry-run") {
      // eslint-disable-next-line no-console
      console.info("[butterbase:dry-run] saveTranscript", transcript.id);
    }
    const id = this.mockId("tx", opts.idempotencyKey ?? transcript.id);
    this.emit("transcript:saved", { id, record: transcript });
    return id;
  }

  async saveDeal(deal: Deal, opts: SaveOpts = {}): Promise<string> {
    if (this.mode === "live") {
      const out = await this.request<{ id: string }>("/deals", {
        method: "POST",
        body: JSON.stringify(deal),
        idempotencyKey: opts.idempotencyKey,
      });
      this.emit("deal:saved", { id: out.id, deal });
      return out.id;
    }
    if (this.mode === "dry-run") {
      // eslint-disable-next-line no-console
      console.info("[butterbase:dry-run] saveDeal", deal.id);
    }
    const id = this.mockId("deal", opts.idempotencyKey ?? deal.id);
    this.emit("deal:saved", { id, deal });
    return id;
  }

  async saveSignal(
    signal: Signal,
    dealId: string,
    opts: SaveOpts = {}
  ): Promise<string> {
    if (this.mode === "live") {
      const out = await this.request<{ id: string }>(
        `/deals/${encodeURIComponent(dealId)}/signals`,
        {
          method: "POST",
          body: JSON.stringify(signal),
          idempotencyKey: opts.idempotencyKey,
        }
      );
      this.emit("signal:saved", { id: out.id, signal, dealId });
      return out.id;
    }
    if (this.mode === "dry-run") {
      // eslint-disable-next-line no-console
      console.info("[butterbase:dry-run] saveSignal", signal.id, "→", dealId);
    }
    const id = this.mockId("sig", opts.idempotencyKey ?? `${dealId}:${signal.id}`);
    this.emit("signal:saved", { id, signal, dealId });
    return id;
  }

  async savePattern(pattern: Pattern, opts: SaveOpts = {}): Promise<string> {
    if (this.mode === "live") {
      const out = await this.request<{ id: string }>("/patterns", {
        method: "POST",
        body: JSON.stringify(pattern),
        idempotencyKey: opts.idempotencyKey,
      });
      this.emit("pattern:saved", { id: out.id, pattern });
      return out.id;
    }
    if (this.mode === "dry-run") {
      // eslint-disable-next-line no-console
      console.info("[butterbase:dry-run] savePattern", pattern.id);
    }
    const id = this.mockId("pat", opts.idempotencyKey ?? pattern.id);
    this.emit("pattern:saved", { id, pattern });
    return id;
  }

  async saveRiskAssessment(
    assessment: RiskAssessment,
    opts: SaveOpts = {}
  ): Promise<string> {
    if (this.mode === "live") {
      const out = await this.request<{ id: string }>("/risk-assessments", {
        method: "POST",
        body: JSON.stringify(assessment),
        idempotencyKey: opts.idempotencyKey,
      });
      this.emit("risk:saved", { id: out.id, assessment });
      return out.id;
    }
    if (this.mode === "dry-run") {
      // eslint-disable-next-line no-console
      console.info(
        "[butterbase:dry-run] saveRiskAssessment",
        assessment.dealId
      );
    }
    const id = this.mockId(
      "risk",
      opts.idempotencyKey ?? `${assessment.dealId}:${assessment.riskScore}`
    );
    this.emit("risk:saved", { id, assessment });
    return id;
  }

  // ─── Reads ───────────────────────────────────────────────────────────────

  async queryMemory(query: string, limit = 10): Promise<Deal[]> {
    if (this.mode === "live") {
      const out = await this.request<{ deals: Deal[] }>("/rag/query", {
        method: "POST",
        body: JSON.stringify({ query, limit }),
      });
      return out.deals;
    }
    // mock: naive text match across company / name / signal descriptions
    const q = query.trim().toLowerCase();
    if (!q) return allDeals.slice(0, limit);
    const scored = allDeals
      .map((d) => {
        const hay = [
          d.companyName,
          d.name,
          d.competitor ?? "",
          ...d.signals.map((s) => s.description),
          ...d.signals.map((s) => s.type),
        ]
          .join(" ")
          .toLowerCase();
        let score = 0;
        q.split(/\s+/).forEach((tok) => {
          if (tok && hay.includes(tok)) score += 1;
        });
        return { d, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((x) => x.d);
    return scored;
  }

  async getAllDeals(opts: PageOpts = {}): Promise<Deal[]> {
    if (this.mode === "live") {
      const params = new URLSearchParams();
      if (opts.limit) params.set("limit", String(opts.limit));
      if (opts.cursor) params.set("cursor", opts.cursor);
      const qs = params.toString();
      const out = await this.request<Page<Deal>>(
        `/deals${qs ? `?${qs}` : ""}`
      );
      return out.items;
    }
    const list = allDeals.slice();
    return typeof opts.limit === "number" ? list.slice(0, opts.limit) : list;
  }

  async getDealById(id: string): Promise<Deal | null> {
    if (this.mode === "live") {
      try {
        return await this.request<Deal>(`/deals/${encodeURIComponent(id)}`);
      } catch (err) {
        if (err instanceof ButterbaseError && err.kind === "not_found")
          return null;
        throw err;
      }
    }
    return allDeals.find((d) => d.id === id) ?? null;
  }

  async getSignalsForDeal(dealId: string): Promise<Signal[]> {
    if (this.mode === "live") {
      const out = await this.request<{ signals: Signal[] }>(
        `/deals/${encodeURIComponent(dealId)}/signals`
      );
      return out.signals;
    }
    return allDeals.find((d) => d.id === dealId)?.signals ?? [];
  }

  async getAllPatterns(): Promise<Pattern[]> {
    if (this.mode === "live") {
      const out = await this.request<{ patterns: Pattern[] }>("/patterns");
      return out.patterns;
    }
    return mockPatterns.slice();
  }

  // ─── Convenience ─────────────────────────────────────────────────────────

  /** Returns mock transcript corpus when in mock mode. Live mode hits storage. */
  async getAllTranscripts(): Promise<TranscriptRecord[]> {
    if (this.mode === "live") {
      const out = await this.request<{ items: TranscriptRecord[] }>(
        "/transcripts"
      );
      return out.items;
    }
    return mockTranscripts.slice();
  }

  /** Health check — call once on app boot. Cheap. */
  async health(): Promise<{ ok: boolean; mode: ClientMode; status?: number }> {
    if (this.mode !== "live") return { ok: true, mode: this.mode };
    try {
      await this.request<unknown>("/health");
      return { ok: true, mode: this.mode };
    } catch (err) {
      const status = err instanceof ButterbaseError ? err.status : undefined;
      return { ok: false, mode: this.mode, status };
    }
  }
}

// ─── Singleton ─────────────────────────────────────────────────────────────

export const butterbase = new ButterbaseClient();
