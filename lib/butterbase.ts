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
  DealStatus,
  Pattern,
  RiskAssessment,
  Signal,
  SignalSource,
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

const DEFAULT_BASE_URL = "https://api.butterbase.ai/v1/app_cw5obj9od1rd";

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
      const bodyText = await res.text().catch(() => "<no body>");
      // eslint-disable-next-line no-console
      console.error(
        `[butterbase] ${res.status} ${init.method ?? "GET"} ${url}`,
        "\n  REQUEST BODY:",
        typeof init.body === "string" ? init.body : "<non-string>",
        "\n  RESPONSE BODY:",
        bodyText
      );
      throw new ButterbaseError("unknown", `Butterbase ${res.status}: ${bodyText}`, {
        status: res.status,
      });
    }

    // 204 No Content
    if (res.status === 204) return undefined as unknown as T;
    return (await res.json()) as T;
  }

  // ─── Row mappers (camelCase TS → snake_case Postgres) ────────────────────

  private dealToRow(d: Deal): Record<string, unknown> {
    return {
      id: d.id,
      name: d.name,
      company_name: d.companyName,
      status: d.status,
      created_at: d.createdAt,
      last_contact_at: d.lastContactAt ?? null,
      arr_at_risk: d.arrAtRisk ?? null,
      predicted_loss_days: d.predictedLossInDays ?? null,
      competitor: d.competitor ?? null,
      is_saved_deal: d.isSavedDeal ?? false,
      saved_deal_note: d.savedDealNote ?? null,
      had_early_warning_resolved: d.hadEarlyWarningResolved ?? false,
      pii_redacted: d.piiRedacted ?? true,
    };
  }

  private signalToRow(s: Signal, dealId: string): Record<string, unknown> {
    return {
      id: s.id,
      deal_id: dealId,
      type: s.type,
      description: s.description,
      severity: s.severity,
      minute_in_call: s.minuteInCall,
      source: s.source ?? "ai",
      resolved: s.resolved ?? false,
    };
  }

  private transcriptToRow(t: TranscriptRecord): Record<string, unknown> {
    return {
      id: t.id,
      company: t.company,
      call_type: t.callType,
      date: t.date,
      duration_min: t.durationMin,
      rep: t.rep,
      contact: t.contact,
      contact_title: t.contactTitle,
      outcome: t.outcome,
      body: t.body,
      pii_redacted: true,
    };
  }

  private patternToRow(p: Pattern): Record<string, unknown> {
    return {
      id: p.id,
      name: p.name,
      description: p.description,
      confidence: p.confidence,
      signal_types: p.signalTypes,
      deals_found_in: p.dealsFoundIn,
    };
  }

  private riskToRow(r: RiskAssessment): Record<string, unknown> {
    return {
      id: `risk_${r.dealId}_${Date.now()}`,
      deal_id: r.dealId,
      risk_score: r.riskScore,
      matched_pattern_ids: r.matchedPatterns.map((p) => p.id),
      top_signal_ids: r.topSignals.map((s) => s.id),
      recommendation: r.recommendation,
    };
  }

  // ─── Mutations ───────────────────────────────────────────────────────────

  /**
   * Treats a POST that fails with VALIDATION_UNIQUE_CONSTRAINT_VIOLATION on the
   * primary key as success — Butterbase's per-app REST has no update verb for
   * text-PK rows, so re-running a pipeline with the same id is a no-op write
   * rather than a hard 400.
   */
  private isPkConflict(err: unknown): boolean {
    if (!(err instanceof ButterbaseError)) return false;
    if (err.status !== 400) return false;
    return (
      err.message.includes("VALIDATION_UNIQUE_CONSTRAINT_VIOLATION") &&
      err.message.includes("(id)=")
    );
  }

  async saveTranscript(
    transcript: TranscriptRecord,
    opts: SaveOpts = {}
  ): Promise<string> {
    if (this.mode === "live") {
      try {
        const out = await this.request<{ id: string }>("/transcripts", {
          method: "POST",
          body: JSON.stringify(this.transcriptToRow(transcript)),
          idempotencyKey: opts.idempotencyKey,
        });
        this.emit("transcript:saved", { id: out.id, record: transcript });
        return out.id;
      } catch (err) {
        if (this.isPkConflict(err)) {
          this.emit("transcript:saved", { id: transcript.id, record: transcript });
          return transcript.id;
        }
        throw err;
      }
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
      try {
        const out = await this.request<{ id: string }>("/deals", {
          method: "POST",
          body: JSON.stringify(this.dealToRow(deal)),
          idempotencyKey: opts.idempotencyKey,
        });
        this.emit("deal:saved", { id: out.id, deal });
        return out.id;
      } catch (err) {
        if (this.isPkConflict(err)) {
          this.emit("deal:saved", { id: deal.id, deal });
          return deal.id;
        }
        throw err;
      }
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
      try {
        const out = await this.request<{ id: string }>("/signals", {
          method: "POST",
          body: JSON.stringify(this.signalToRow(signal, dealId)),
          idempotencyKey: opts.idempotencyKey,
        });
        this.emit("signal:saved", { id: out.id, signal, dealId });
        return out.id;
      } catch (err) {
        if (this.isPkConflict(err)) {
          this.emit("signal:saved", { id: signal.id, signal, dealId });
          return signal.id;
        }
        throw err;
      }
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
      try {
        const out = await this.request<{ id: string }>("/patterns", {
          method: "POST",
          body: JSON.stringify(this.patternToRow(pattern)),
          idempotencyKey: opts.idempotencyKey,
        });
        this.emit("pattern:saved", { id: out.id, pattern });
        return out.id;
      } catch (err) {
        if (this.isPkConflict(err)) {
          this.emit("pattern:saved", { id: pattern.id, pattern });
          return pattern.id;
        }
        throw err;
      }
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
      const out = await this.request<{ id: string }>("/risk_assessments", {
        method: "POST",
        body: JSON.stringify(this.riskToRow(assessment)),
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

  // ─── Row → TS mappers (snake_case Postgres → camelCase TS) ───────────────

  private rowToDeal(r: Record<string, unknown>, signals: Signal[] = []): Deal {
    return {
      id: String(r.id),
      name: String(r.name),
      companyName: String(r.company_name),
      status: (r.status as DealStatus) ?? "open",
      createdAt: String(r.created_at),
      signals,
      arrAtRisk: r.arr_at_risk == null ? undefined : Number(r.arr_at_risk),
      predictedLossInDays:
        r.predicted_loss_days == null ? undefined : Number(r.predicted_loss_days),
      lastContactAt: r.last_contact_at == null ? undefined : String(r.last_contact_at),
      isSavedDeal: Boolean(r.is_saved_deal),
      savedDealNote: r.saved_deal_note == null ? undefined : String(r.saved_deal_note),
      hadEarlyWarningResolved: Boolean(r.had_early_warning_resolved),
      competitor: r.competitor == null ? undefined : String(r.competitor),
      piiRedacted: Boolean(r.pii_redacted),
    };
  }

  private rowToSignal(r: Record<string, unknown>): Signal {
    return {
      id: String(r.id),
      type: r.type as Signal["type"],
      description: String(r.description),
      severity: r.severity as Signal["severity"],
      minuteInCall: Number(r.minute_in_call ?? 0),
      source: (r.source as SignalSource) ?? "ai",
      resolved: Boolean(r.resolved),
    };
  }

  private rowToPattern(r: Record<string, unknown>): Pattern {
    return {
      id: String(r.id),
      name: String(r.name),
      description: String(r.description),
      confidence: Number(r.confidence ?? 0),
      signalTypes: (r.signal_types as Pattern["signalTypes"]) ?? [],
      dealsFoundIn: Number(r.deals_found_in ?? 0),
    };
  }

  private rowToRiskAssessment(
    r: Record<string, unknown>,
    patternIndex: Map<string, Pattern>,
    signalIndex: Map<string, Signal>
  ): RiskAssessment {
    const patternIds = (r.matched_pattern_ids as string[]) ?? [];
    const signalIds = (r.top_signal_ids as string[]) ?? [];
    return {
      dealId: String(r.deal_id),
      riskScore: Number(r.risk_score ?? 0),
      matchedPatterns: patternIds
        .map((id) => patternIndex.get(id))
        .filter((p): p is Pattern => Boolean(p)),
      topSignals: signalIds
        .map((id) => signalIndex.get(id))
        .filter((s): s is Signal => Boolean(s)),
      recommendation: String(r.recommendation ?? ""),
    };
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
      const params = new URLSearchParams({ order: "created_at.desc" });
      if (opts.limit) params.set("limit", String(opts.limit));
      const dealRows = await this.request<Record<string, unknown>[]>(
        `/deals?${params.toString()}`
      );
      if (dealRows.length === 0) return [];
      const ids = dealRows.map((r) => String(r.id));
      const sigParams = new URLSearchParams({
        deal_id: `in.(${ids.join(",")})`,
        order: "minute_in_call.asc",
      });
      const signalRows = await this.request<Record<string, unknown>[]>(
        `/signals?${sigParams.toString()}`
      );
      const signalsByDeal = new Map<string, Signal[]>();
      for (const row of signalRows) {
        const dealId = String(row.deal_id);
        const s = this.rowToSignal(row);
        const arr = signalsByDeal.get(dealId) ?? [];
        arr.push(s);
        signalsByDeal.set(dealId, arr);
      }
      return dealRows.map((r) =>
        this.rowToDeal(r, signalsByDeal.get(String(r.id)) ?? [])
      );
    }
    const list = allDeals.slice();
    return typeof opts.limit === "number" ? list.slice(0, opts.limit) : list;
  }

  async getDealById(id: string): Promise<Deal | null> {
    if (this.mode === "live") {
      const rows = await this.request<Record<string, unknown>[]>(
        `/deals?id=eq.${encodeURIComponent(id)}&limit=1`
      );
      if (rows.length === 0) return null;
      const signals = await this.getSignalsForDeal(id);
      return this.rowToDeal(rows[0], signals);
    }
    return allDeals.find((d) => d.id === id) ?? null;
  }

  async getSignalsForDeal(dealId: string): Promise<Signal[]> {
    if (this.mode === "live") {
      const rows = await this.request<Record<string, unknown>[]>(
        `/signals?deal_id=eq.${encodeURIComponent(dealId)}&order=minute_in_call.asc`
      );
      return rows.map((r) => this.rowToSignal(r));
    }
    return allDeals.find((d) => d.id === dealId)?.signals ?? [];
  }

  async getAllPatterns(): Promise<Pattern[]> {
    if (this.mode === "live") {
      const rows = await this.request<Record<string, unknown>[]>(
        `/patterns?order=confidence.desc`
      );
      return rows.map((r) => this.rowToPattern(r));
    }
    return mockPatterns.slice();
  }

  async getAllRiskAssessments(): Promise<RiskAssessment[]> {
    if (this.mode === "live") {
      const [rows, patterns, signalRows] = await Promise.all([
        this.request<Record<string, unknown>[]>(
          `/risk_assessments?order=created_at.desc`
        ),
        this.getAllPatterns(),
        this.request<Record<string, unknown>[]>(`/signals`),
      ]);
      const patternIndex = new Map(patterns.map((p) => [p.id, p]));
      const signalIndex = new Map<string, Signal>();
      for (const row of signalRows) {
        const s = this.rowToSignal(row);
        signalIndex.set(s.id, s);
      }
      return rows.map((r) =>
        this.rowToRiskAssessment(r, patternIndex, signalIndex)
      );
    }
    return [];
  }

  // ─── Convenience ─────────────────────────────────────────────────────────

  /** Returns mock transcript corpus when in mock mode. Live mode hits storage. */
  async getAllTranscripts(): Promise<TranscriptRecord[]> {
    if (this.mode === "live") {
      const rows = await this.request<Record<string, unknown>[]>(
        `/transcripts?order=date.desc`
      );
      return rows.map((r) => ({
        id: String(r.id),
        company: String(r.company),
        callType: String(r.call_type),
        date: String(r.date),
        durationMin: Number(r.duration_min ?? 0),
        rep: String(r.rep),
        contact: String(r.contact),
        contactTitle: String(r.contact_title),
        outcome: r.outcome as TranscriptRecord["outcome"],
        body: String(r.body),
      }));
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

// ─── Substrate-flavored helpers (used by /api/alert, /api/crm-update) ─────
// Imports kept inline to avoid pulling server-only substrate client into the
// client bundle when butterbase is read-only-referenced from a Server Component.

/**
 * Propose a re-engagement decision in Substrate. Recorded as record_decision —
 * email delivery is now handled by Twilio outbound call from the pipeline.
 */
export async function proposeReEngagement(
  dealName: string,
  repName: string,
  reason: string
): Promise<{ action_id: string; verdict: unknown; requires_approval: boolean }> {
  const { substrate } = await import("@/lib/substrate");
  return substrate.propose("record_decision", {
    title: `Re-engage ${dealName} (rep: ${repName})`,
    kind: "operational",
    rationale: reason,
  });
}

/**
 * Persist a full sale memory snapshot to Substrate (artifact + decision +
 * per-skill learnings). Returns the ids of the proposed actions.
 */
export async function saveSaleMemory(opts: {
  transcriptId: string;
  transcriptBody: string;
  company: string;
  rep: string;
  contact: string;
  contactTitle: string;
  outcome: "WON" | "LOST" | "OPEN";
  riskScore: number;
  skillOutputs: Record<string, object>;
  topSignals: string[];
  recommendation: string;
}): Promise<string[]> {
  const { substrate } = await import("@/lib/substrate");
  const ids: string[] = [];

  try {
    const artifact = await substrate.propose("upsert_source_artifact", {
      kind: "call_transcript",
      title: `${opts.company} — Call Transcript`,
      content: opts.transcriptBody,
      external_id: opts.transcriptId,
    });
    ids.push(artifact.action_id);
  } catch {
    // best-effort
  }

  try {
    const decision = await substrate.propose("record_decision", {
      title: `Risk ${opts.riskScore}/100 on ${opts.company}`,
      kind: "operational",
      rationale: opts.recommendation,
    });
    ids.push(decision.action_id);
  } catch {
    // best-effort
  }

  for (const [skill, output] of Object.entries(opts.skillOutputs)) {
    try {
      const learning = await substrate.propose("record_learning", {
        title: `${skill} — ${opts.company}`,
        description: JSON.stringify(output).slice(0, 1500),
      });
      ids.push(learning.action_id);
    } catch {
      // best-effort
    }
  }

  return ids;
}
