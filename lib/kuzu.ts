/**
 * DealGhost — Kuzu graph layer
 *
 * Node tables: Company, Deal, Signal, Pattern
 * Rel tables:  HAS_DEAL, HAS_SIGNAL, MATCHES_PATTERN, SIMILAR_TO
 *
 * Source of truth for storage = Butterbase.
 * Kuzu = graph projection rebuilt from mockData on boot (and from butterbase later).
 */

import path from "node:path";
import fs from "node:fs";
import { allDeals, patterns as mockPatterns } from "@/lib/mockData";
import type { Deal, Pattern, Signal, SignalType } from "@/types";

const DB_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DB_DIR, "dealghost.db");

// Kuzu loaded lazily — keeps next.js client bundle clean.
type KuzuModule = typeof import("kuzu");
type KuzuConnection = InstanceType<KuzuModule["Connection"]>;
type KuzuDatabase = InstanceType<KuzuModule["Database"]>;

let _kuzu: KuzuModule | null = null;
function loadKuzu(): KuzuModule {
  if (_kuzu) return _kuzu;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  _kuzu = require("kuzu");
  return _kuzu!;
}

function quote(s: string): string {
  // Cypher string literal w/ double quotes; escape backslash + quote, strip newlines.
  const safe = (s ?? "").replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n|\r/g, " ");
  return `"${safe}"`;
}

export interface CanonicalQueryAnswer {
  query: string;
  patternName: string;
  summary: string;
  evidence: { dealId: string; companyName: string; status: Deal["status"]; reason: string }[];
  highlightNodeIds: string[];
}

export class KuzuGraph {
  private db: KuzuDatabase | null = null;
  private conn: KuzuConnection | null = null;
  private initialized = false;
  private seeded = false;
  private initPromise: Promise<void> | null = null;

  async init(): Promise<void> {
    if (this.initialized) return;
    if (this.initPromise) return this.initPromise;
    this.initPromise = (async () => {
      const kuzu = loadKuzu();
      if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });
      this.db = new kuzu.Database(DB_PATH);
      this.conn = new kuzu.Connection(this.db);

      await this.run(
        `CREATE NODE TABLE IF NOT EXISTS Company(id STRING, name STRING, industry STRING, arr DOUBLE, PRIMARY KEY(id))`
      );
      await this.run(
        `CREATE NODE TABLE IF NOT EXISTS Deal(id STRING, name STRING, status STRING, riskScore DOUBLE, createdAt STRING, lastContactAt STRING, silenceDays INT64, PRIMARY KEY(id))`
      );
      await this.run(
        `CREATE NODE TABLE IF NOT EXISTS Signal(id STRING, type STRING, description STRING, severity STRING, minuteInCall INT64, source STRING, isAuto BOOLEAN, PRIMARY KEY(id))`
      );
      await this.run(
        `CREATE NODE TABLE IF NOT EXISTS Pattern(id STRING, name STRING, confidence DOUBLE, dealCount INT64, PRIMARY KEY(id))`
      );

      await this.run(`CREATE REL TABLE IF NOT EXISTS HAS_DEAL(FROM Company TO Deal)`);
      await this.run(`CREATE REL TABLE IF NOT EXISTS HAS_SIGNAL(FROM Deal TO Signal)`);
      await this.run(`CREATE REL TABLE IF NOT EXISTS MATCHES_PATTERN(FROM Deal TO Pattern, confidence DOUBLE)`);
      await this.run(`CREATE REL TABLE IF NOT EXISTS SIMILAR_TO(FROM Deal TO Deal, similarity DOUBLE)`);

      this.initialized = true;
    })();
    return this.initPromise;
  }

  private async run(cypher: string): Promise<unknown[]> {
    if (!this.conn) throw new Error("Kuzu connection not initialized");
    const res = await this.conn.query(cypher);
    if (Array.isArray(res)) {
      // multi-statement; return last result's rows
      const last = res[res.length - 1];
      return await last.getAll();
    }
    return await res.getAll();
  }

  async seedFromMockData(): Promise<void> {
    await this.init();
    if (this.seeded) return;

    // dedupe Company nodes by name
    const companies = new Map<string, { id: string; name: string }>();
    for (const d of allDeals) {
      const cid = `co_${slug(d.companyName)}`;
      if (!companies.has(cid)) companies.set(cid, { id: cid, name: d.companyName });
    }

    for (const c of Array.from(companies.values())) {
      await this.run(
        `MERGE (c:Company {id: ${quote(c.id)}}) ON CREATE SET c.name = ${quote(c.name)}, c.industry = 'B2B SaaS', c.arr = 0.0`
      );
    }

    for (const d of allDeals) {
      const cid = `co_${slug(d.companyName)}`;
      const silence =
        d.lastContactAt != null
          ? Math.floor((Date.now() - new Date(d.lastContactAt).getTime()) / 86400000)
          : 0;
      await this.run(
        `MERGE (d:Deal {id: ${quote(d.id)}}) ON CREATE SET d.name = ${quote(d.name)}, d.status = ${quote(d.status)}, d.riskScore = ${riskScore(d)}, d.createdAt = ${quote(d.createdAt)}, d.lastContactAt = ${quote(d.lastContactAt ?? "")}, d.silenceDays = ${silence}`
      );
      await this.run(
        `MATCH (c:Company {id: ${quote(cid)}}), (d:Deal {id: ${quote(d.id)}}) MERGE (c)-[:HAS_DEAL]->(d)`
      );

      for (const s of d.signals) {
        const sid = `${d.id}__${s.id}`;
        await this.run(
          `MERGE (s:Signal {id: ${quote(sid)}}) ON CREATE SET s.type = ${quote(s.type)}, s.description = ${quote(s.description)}, s.severity = ${quote(s.severity)}, s.minuteInCall = ${s.minuteInCall}, s.source = ${quote(s.source ?? "ai")}, s.isAuto = ${s.source === "auto"}`
        );
        await this.run(
          `MATCH (d:Deal {id: ${quote(d.id)}}), (s:Signal {id: ${quote(sid)}}) MERGE (d)-[:HAS_SIGNAL]->(s)`
        );
      }
    }

    for (const p of mockPatterns) {
      await this.run(
        `MERGE (p:Pattern {id: ${quote(p.id)}}) ON CREATE SET p.name = ${quote(p.name)}, p.confidence = ${p.confidence}, p.dealCount = ${p.dealsFoundIn}`
      );
    }

    // link deals to patterns based on signal-type overlap
    for (const p of mockPatterns) {
      for (const d of allDeals) {
        const dealTypes = new Set(d.signals.filter((s) => !s.resolved).map((s) => s.type));
        const overlap = p.signalTypes.filter((t) => dealTypes.has(t)).length;
        const matchPct = overlap / p.signalTypes.length;
        if (matchPct >= 0.66) {
          await this.run(
            `MATCH (d:Deal {id: ${quote(d.id)}}), (p:Pattern {id: ${quote(p.id)}}) MERGE (d)-[m:MATCHES_PATTERN]->(p) ON CREATE SET m.confidence = ${matchPct}`
          );
        }
      }
    }

    // SIMILAR_TO edges via Jaccard over signal types
    for (let i = 0; i < allDeals.length; i++) {
      for (let j = i + 1; j < allDeals.length; j++) {
        const a = allDeals[i];
        const b = allDeals[j];
        const ta = Array.from(new Set(a.signals.map((s) => s.type)));
        const tb = new Set(b.signals.map((s) => s.type));
        const inter = ta.filter((t) => tb.has(t)).length;
        const union = new Set([...ta, ...Array.from(tb)]).size;
        const sim = union === 0 ? 0 : inter / union;
        if (sim >= 0.4) {
          await this.run(
            `MATCH (a:Deal {id: ${quote(a.id)}}), (b:Deal {id: ${quote(b.id)}}) MERGE (a)-[r:SIMILAR_TO]->(b) ON CREATE SET r.similarity = ${sim}`
          );
        }
      }
    }

    this.seeded = true;
  }

  async addDeal(deal: Deal, companyName: string): Promise<void> {
    await this.init();
    const cid = `co_${slug(companyName)}`;
    await this.run(
      `MERGE (c:Company {id: ${quote(cid)}}) ON CREATE SET c.name = ${quote(companyName)}, c.industry = 'B2B SaaS', c.arr = 0.0`
    );
    const silence =
      deal.lastContactAt != null
        ? Math.floor((Date.now() - new Date(deal.lastContactAt).getTime()) / 86400000)
        : 0;
    await this.run(
      `MERGE (d:Deal {id: ${quote(deal.id)}}) ON CREATE SET d.name = ${quote(deal.name)}, d.status = ${quote(deal.status)}, d.riskScore = ${riskScore(deal)}, d.createdAt = ${quote(deal.createdAt)}, d.lastContactAt = ${quote(deal.lastContactAt ?? "")}, d.silenceDays = ${silence}`
    );
    await this.run(
      `MATCH (c:Company {id: ${quote(cid)}}), (d:Deal {id: ${quote(deal.id)}}) MERGE (c)-[:HAS_DEAL]->(d)`
    );
  }

  async addSignal(signal: Signal, dealId: string): Promise<void> {
    await this.init();
    const sid = `${dealId}__${signal.id}`;
    await this.run(
      `MERGE (s:Signal {id: ${quote(sid)}}) ON CREATE SET s.type = ${quote(signal.type)}, s.description = ${quote(signal.description)}, s.severity = ${quote(signal.severity)}, s.minuteInCall = ${signal.minuteInCall}, s.source = ${quote(signal.source ?? "ai")}, s.isAuto = ${signal.source === "auto"}`
    );
    await this.run(
      `MATCH (d:Deal {id: ${quote(dealId)}}), (s:Signal {id: ${quote(sid)}}) MERGE (d)-[:HAS_SIGNAL]->(s)`
    );
  }

  async addPattern(pattern: Pattern): Promise<void> {
    await this.init();
    await this.run(
      `MERGE (p:Pattern {id: ${quote(pattern.id)}}) ON CREATE SET p.name = ${quote(pattern.name)}, p.confidence = ${pattern.confidence}, p.dealCount = ${pattern.dealsFoundIn}`
    );
  }

  async linkDealToPattern(dealId: string, patternId: string, confidence = 0.8): Promise<void> {
    await this.init();
    await this.run(
      `MATCH (d:Deal {id: ${quote(dealId)}}), (p:Pattern {id: ${quote(patternId)}}) MERGE (d)-[m:MATCHES_PATTERN]->(p) ON CREATE SET m.confidence = ${confidence}`
    );
  }

  async findSimilarDeals(dealId: string, limit: number): Promise<Deal[]> {
    await this.init();
    const rows = (await this.run(
      `MATCH (d:Deal {id: ${quote(dealId)}})-[r:SIMILAR_TO]-(other:Deal) RETURN other.id AS id, r.similarity AS sim ORDER BY sim DESC LIMIT ${limit}`
    )) as { id: string; sim: number }[];
    return rows
      .map((row) => allDeals.find((d) => d.id === row.id))
      .filter((d): d is Deal => Boolean(d));
  }

  async getRiskContext(dealId: string): Promise<{
    matchedPatterns: Pattern[];
    similarLostDeals: Deal[];
    topSignals: Signal[];
    recommendation: string;
  }> {
    await this.init();
    const deal = allDeals.find((d) => d.id === dealId);
    if (!deal) {
      return {
        matchedPatterns: [],
        similarLostDeals: [],
        topSignals: [],
        recommendation: "Deal not found in memory.",
      };
    }

    const matchedRows = (await this.run(
      `MATCH (d:Deal {id: ${quote(dealId)}})-[m:MATCHES_PATTERN]->(p:Pattern) RETURN p.id AS id, m.confidence AS confidence ORDER BY m.confidence DESC`
    )) as { id: string; confidence: number }[];
    const matchedPatterns = matchedRows
      .map((row) => mockPatterns.find((p) => p.id === row.id))
      .filter((p): p is Pattern => Boolean(p));

    const similar = await this.findSimilarDeals(dealId, 5);
    const similarLostDeals = similar.filter((d) => d.status === "lost");

    const topSignals = [...deal.signals]
      .sort((a, b) => severityWeight(b.severity) - severityWeight(a.severity))
      .slice(0, 5);

    const recommendation =
      deal.status === "open" && matchedPatterns.length > 0
        ? `${deal.companyName} matches ${matchedPatterns[0].name}. Re-engage an executive sponsor today. Reframe pricing around success-based criteria.`
        : deal.status === "lost"
          ? `Closed-lost. Pattern memory updated.`
          : `Healthy trajectory.`;

    return { matchedPatterns, similarLostDeals, topSignals, recommendation };
  }

  /**
   * Natural-language query → canned Cypher.
   * Production: a router LLM rewrites NL→Cypher.
   * Demo: a tiny intent classifier maps to 5 canned templates.
   */
  async queryMemory(naturalLanguageQuery: string): Promise<CanonicalQueryAnswer> {
    await this.init();
    const intent = classifyIntent(naturalLanguageQuery);
    switch (intent) {
      case "why_lose":
        return this.queryWhyLose(naturalLanguageQuery);
      case "wins_common":
        return this.queryWinsCommon(naturalLanguageQuery);
      case "deals_at_risk":
        return this.queryDealsAtRisk(naturalLanguageQuery);
      case "competitor_relay":
        return this.queryCompetitor(naturalLanguageQuery, "Relay");
      case "champion_disengagement":
        return this.queryChampionDisengagement(naturalLanguageQuery);
      default:
        return this.queryFallback(naturalLanguageQuery);
    }
  }

  // ─── canned answers ─────────────────────────────────────────────────────

  private async queryWhyLose(q: string): Promise<CanonicalQueryAnswer> {
    const lost = allDeals.filter((d) => d.status === "lost");
    const typeCounts = new Map<SignalType, number>();
    for (const d of lost) {
      for (const s of d.signals) {
        typeCounts.set(s.type, (typeCounts.get(s.type) ?? 0) + 1);
      }
    }
    const topType =
      Array.from(typeCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ??
      ("pricing_objection" as SignalType);
    const evidence = lost
      .filter((d) => d.signals.some((s) => s.type === topType))
      .slice(0, 4)
      .map((d) => ({
        dealId: d.id,
        companyName: d.companyName,
        status: d.status,
        reason: d.signals.find((s) => s.type === topType)?.description ?? "—",
      }));
    const evidenceIds = evidence.map((e) => e.dealId);

    return {
      query: q,
      patternName: "Price Shock + Champion Fade",
      summary: `${evidence.length} of your recent losses share the same fingerprint — hard pricing pushback followed by champion silence within two follow-ups, with no executive sponsor in the room. Voltaire Robotics matches this pattern right now.`,
      evidence,
      highlightNodeIds: [
        ...evidenceIds,
        ...evidenceIds.flatMap((id) => {
          const d = allDeals.find((x) => x.id === id);
          return d ? d.signals.map((s) => `${id}__${s.id}`) : [];
        }),
        `signal:${topType}`,
        "deal_open_voltaire",
        "pattern_price_fade",
      ],
    };
  }

  private async queryWinsCommon(q: string): Promise<CanonicalQueryAnswer> {
    const won = allDeals.filter((d) => d.status === "won");
    return {
      query: q,
      patternName: "Exec Sponsor Present",
      summary: `${won.length} won deals share one trait: an executive sponsor (CRO, CFO, or COO) joined by call 2, the champion engaged with detailed questions, and pricing was resolved on the same call it was raised. Riverline Health and Cobalt Freight are textbook examples.`,
      evidence: won.map((d) => ({
        dealId: d.id,
        companyName: d.companyName,
        status: d.status,
        reason: d.isSavedDeal
          ? "Saved after a DealGhost alert"
          : d.hadEarlyWarningResolved
            ? "Early warning resolved by rep"
            : "Clean win — exec sponsor + engaged champion",
      })),
      highlightNodeIds: [
        ...won.map((d) => d.id),
        "pattern_exec_collapse",
      ],
    };
  }

  private async queryDealsAtRisk(q: string): Promise<CanonicalQueryAnswer> {
    const open = allDeals
      .filter((d) => d.status === "open")
      .sort((a, b) => riskScore(b) - riskScore(a));
    return {
      query: q,
      patternName: "Live Risk",
      summary: `${open.length} open deal${open.length === 1 ? "" : "s"} above the risk threshold. Voltaire Robotics is the most exposed: score 100/100, $2.4M ARR, champion silent 9 days, matches two loss patterns.`,
      evidence: open.map((d) => ({
        dealId: d.id,
        companyName: d.companyName,
        status: d.status,
        reason: `Risk ${riskScore(d)}/100 — ${d.signals.length} signals`,
      })),
      highlightNodeIds: [...open.map((d) => d.id), "pattern_price_fade", "pattern_exec_collapse"],
    };
  }

  private async queryCompetitor(q: string, competitor: string): Promise<CanonicalQueryAnswer> {
    const matches = allDeals.filter(
      (d) =>
        d.competitor === competitor ||
        d.signals.some((s) => s.type === "competitor_mentioned" && s.description.toLowerCase().includes(competitor.toLowerCase()))
    );
    const lost = matches.filter((d) => d.status === "lost").length;
    const open = matches.filter((d) => d.status === "open").length;
    return {
      query: q,
      patternName: "Incumbent Competitor Gravity",
      summary: `${matches.length} deals had ${competitor} in the eval. ${lost} lost, ${open} still open. ${competitor} mentions correlate with 85% of competitive losses in your memory. Voltaire Robotics is your active exposure.`,
      evidence: matches.map((d) => ({
        dealId: d.id,
        companyName: d.companyName,
        status: d.status,
        reason: `${competitor} mentioned · ${d.status.toUpperCase()}`,
      })),
      highlightNodeIds: [
        ...matches.map((d) => d.id),
        "signal:competitor_mentioned",
        "pattern_competitor_gravity",
      ],
    };
  }

  private async queryChampionDisengagement(q: string): Promise<CanonicalQueryAnswer> {
    const matches = allDeals.filter((d) =>
      d.signals.some((s) => s.type === "champion_disengaged" || s.type === "champion_silence")
    );
    const lost = matches.filter((d) => d.status === "lost");
    const open = matches.filter((d) => d.status === "open");
    return {
      query: q,
      patternName: "Champion Fade",
      summary: `Champion disengagement appears in ${matches.length} deals. ${lost.length} closed-lost, ${open.length} still open. The auto-detected silence signal fires when a champion goes 7+ days without response — Voltaire Robotics is at day 9 right now.`,
      evidence: matches.map((d) => ({
        dealId: d.id,
        companyName: d.companyName,
        status: d.status,
        reason:
          d.signals.find((s) => s.type === "champion_silence" || s.type === "champion_disengaged")
            ?.description ?? "—",
      })),
      highlightNodeIds: [
        ...matches.map((d) => d.id),
        "signal:champion_silence",
        "signal:champion_disengaged",
        "pattern_price_fade",
      ],
    };
  }

  private async queryFallback(q: string): Promise<CanonicalQueryAnswer> {
    return {
      query: q,
      patternName: "—",
      summary:
        "DealGhost couldn't map that question to a known pattern. Try: 'why do we lose deals', 'what do our wins have in common', 'which deals are most at risk', 'what happened with Relay', or 'show me champion disengagement patterns'.",
      evidence: [],
      highlightNodeIds: [],
    };
  }
}

// ─── helpers ──────────────────────────────────────────────────────────────

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}

const SEVERITY_WEIGHT: Record<Signal["severity"], number> = {
  high: 30,
  medium: 15,
  low: 5,
};

function severityWeight(s: Signal["severity"]): number {
  return SEVERITY_WEIGHT[s];
}

function riskScore(deal: Deal): number {
  return Math.min(
    100,
    deal.signals
      .filter((s) => !s.resolved)
      .reduce((sum, s) => sum + SEVERITY_WEIGHT[s.severity], 0)
  );
}

type Intent =
  | "why_lose"
  | "wins_common"
  | "deals_at_risk"
  | "competitor_relay"
  | "champion_disengagement"
  | "unknown";

const INTENT_KEYWORDS: Record<Exclude<Intent, "unknown">, string[][]> = {
  why_lose: [["why", "lose"], ["why", "lost"], ["losses"], ["why", "deals", "fail"]],
  wins_common: [["wins", "common"], ["win", "pattern"], ["won", "deals", "common"], ["winning"]],
  deals_at_risk: [["risk"], ["at-risk"], ["most", "at"]],
  competitor_relay: [["relay"], ["competitor", "happened"], ["happened", "with"]],
  champion_disengagement: [["champion"], ["disengag"], ["silent"], ["silence"], ["ghost"]],
};

function classifyIntent(q: string): Intent {
  const lc = q.toLowerCase();
  for (const [intent, groups] of Object.entries(INTENT_KEYWORDS) as [
    Exclude<Intent, "unknown">,
    string[][]
  ][]) {
    for (const group of groups) {
      if (group.every((kw) => lc.includes(kw))) return intent;
    }
  }
  return "unknown";
}

// Used by the API route to expose canned queries to the UI without hitting Kuzu.
export const EXAMPLE_QUERIES = [
  "Why do we lose deals?",
  "What do our wins have in common?",
  "Which deals are most at risk?",
  "What happened with Relay?",
  "Show me champion disengagement patterns",
];

// ─── singleton ───────────────────────────────────────────────────────────

export const kuzuGraph = new KuzuGraph();

/**
 * Lightweight "pure-JS fallback" path for environments where the Kuzu native
 * module cannot load (rare on dev laptops, common on serverless). The Graph
 * page can call queryMemory() through this without ever touching Kuzu.
 */
export async function queryMemoryFallback(q: string): Promise<CanonicalQueryAnswer> {
  // Instantiate a fresh KuzuGraph but answer methods don't depend on real DB
  // for the canned queries — they re-derive from allDeals. Init is still
  // required for the queryFns that hit `this.run`; we route to fallback methods
  // by intent classification only.
  const intent = classifyIntent(q);
  const stub = new KuzuGraph();
  // We deliberately call the private helpers via switch — TS-safe via the
  // public queryMemory wrapper short-circuiting before Kuzu calls.
  switch (intent) {
    case "wins_common":
      // these private methods don't touch this.run, safe in fallback
      return (
        stub as unknown as {
          queryWinsCommon: (q: string) => Promise<CanonicalQueryAnswer>;
        }
      ).queryWinsCommon(q);
    case "deals_at_risk":
      return (
        stub as unknown as {
          queryDealsAtRisk: (q: string) => Promise<CanonicalQueryAnswer>;
        }
      ).queryDealsAtRisk(q);
    case "competitor_relay":
      return (
        stub as unknown as {
          queryCompetitor: (q: string, c: string) => Promise<CanonicalQueryAnswer>;
        }
      ).queryCompetitor(q, "Relay");
    case "champion_disengagement":
      return (
        stub as unknown as {
          queryChampionDisengagement: (q: string) => Promise<CanonicalQueryAnswer>;
        }
      ).queryChampionDisengagement(q);
    case "why_lose":
    default:
      // why_lose requires Kuzu — in fallback approximate from mockData
      return (
        stub as unknown as {
          queryWhyLose: (q: string) => Promise<CanonicalQueryAnswer>;
        }
      ).queryWhyLose(q);
  }
}
