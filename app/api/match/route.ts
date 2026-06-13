import { NextRequest, NextResponse } from "next/server";
import { completeN } from "@/lib/nebius";
import { searchDealMemory } from "@/lib/everos";

const APP_ID = "app_cw5obj9od1rd";
const COLLECTION = "deal-transcripts";
const BB_KEY = process.env.BUTTERBASE_API_KEY!;
const BB_BASE = "https://api.butterbase.ai";

async function ragQuery(query: string, topK = 5) {
  const res = await fetch(
    `${BB_BASE}/v1/${APP_ID}/rag/collections/${COLLECTION}/query`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${BB_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query, top_k: topK, threshold: 0.3 }),
    }
  );
  const json = await res.json();
  if (!res.ok) throw new Error(`RAG query error: ${JSON.stringify(json)}`);
  return json.chunks ?? [];
}

const REASON_SYSTEM = `You are a sales risk intelligence AI. Analyze historical sales call data and return a JSON object with EXACTLY this shape:
{
  "riskScore": <0-100 integer>,
  "matchedPatterns": [
    { "id": "pattern_<name>", "name": "<short name>", "description": "<1 sentence>", "confidence": <0.0-1.0>, "signalTypes": ["<type>"], "dealsFoundIn": <integer> }
  ],
  "topSignals": [
    { "id": "sig_<id>", "type": "<signal_type>", "description": "<what was observed>", "severity": "<low|medium|high>", "minuteInCall": <integer>, "source": "ai" }
  ],
  "recommendation": "<1-2 sentence actionable recommendation>"
}

Signal types: pricing_objection, champion_disengaged, champion_silence, competitor_mentioned, no_executive_sponsor, sentiment_negative, follow_up_missed, category_fit, build_internal, exec_disengaged`;

// Merge 3 parallel Nebius samples into one consensus result.
// Takes median risk score, unions patterns and signals (deduped by id/type),
// and picks the recommendation from the highest-risk sample.
function mergeAnalyses(raw: string[]): {
  riskScore: number;
  matchedPatterns: unknown[];
  topSignals: unknown[];
  recommendation: string;
  samplesUsed: number;
} {
  const parsed = raw.map((s) => {
    try {
      const cleaned = s.trim().replace(/^```json|^```|```$/gm, "").trim();
      return JSON.parse(cleaned);
    } catch {
      return null;
    }
  }).filter(Boolean);

  if (parsed.length === 0) {
    return { riskScore: 0, matchedPatterns: [], topSignals: [], recommendation: "Analysis failed.", samplesUsed: 0 };
  }

  // Median risk score across samples
  const scores = parsed.map((a) => Number(a.riskScore) || 0).sort((a, b) => a - b);
  const median = scores[Math.floor(scores.length / 2)];

  // Union patterns by id, keep highest-confidence version
  const patternMap = new Map<string, { confidence: number; [k: string]: unknown }>();
  for (const a of parsed) {
    for (const p of (a.matchedPatterns ?? [])) {
      const existing = patternMap.get(p.id);
      if (!existing || (p.confidence ?? 0) > existing.confidence) {
        patternMap.set(p.id, p);
      }
    }
  }

  // Union signals by type, keep highest-severity version
  const SEVERITY = { high: 3, medium: 2, low: 1 };
  const signalMap = new Map<string, { severity: string; [k: string]: unknown }>();
  for (const a of parsed) {
    for (const s of (a.topSignals ?? [])) {
      const existing = signalMap.get(s.type);
      const newWeight = SEVERITY[s.severity as keyof typeof SEVERITY] ?? 0;
      const existWeight = SEVERITY[existing?.severity as keyof typeof SEVERITY] ?? 0;
      if (!existing || newWeight > existWeight) signalMap.set(s.type, s);
    }
  }

  // Recommendation from the highest-risk sample
  const best = parsed.reduce((a, b) => (b.riskScore > a.riskScore ? b : a));

  return {
    riskScore: median,
    matchedPatterns: [...patternMap.values()],
    topSignals: [...signalMap.values()],
    recommendation: best.recommendation ?? "",
    samplesUsed: parsed.length,
  };
}

// POST /api/match — parallel Nebius sampling (n=3) over RAG + EverOS context
export async function POST(req: NextRequest) {
  const { query, company, signals } = await req.json();

  if (!query && !company) {
    return NextResponse.json({ error: "query or company required" }, { status: 400 });
  }

  const searchQuery = query ?? `${company} deal risk signals churn patterns`;

  // Fetch RAG chunks + EverOS company memory in parallel
  const [chunks, everosMemory] = await Promise.all([
    ragQuery(searchQuery, 8),
    searchDealMemory(searchQuery, company).catch(() => ({ episodes: [], profiles: [] })),
  ]);

  if (chunks.length === 0 && everosMemory.episodes.length === 0) {
    return NextResponse.json({
      riskScore: 0,
      matchedPatterns: [],
      topSignals: [],
      recommendation: "No historical data found. Run POST /api/crm-update first.",
      chunksUsed: 0,
      everosEpisodes: 0,
      samplesUsed: 0,
    });
  }

  const ragContext = chunks
    .map(
      (c: { content?: string; text?: string; score: number }, i: number) =>
        `[Historical deal ${i + 1} — similarity ${(c.score * 100).toFixed(0)}%]\n${(c.content ?? c.text ?? "").slice(0, 600)}`
    )
    .join("\n\n---\n\n");

  const everosContext = [
    everosMemory.episodes.length > 0
      ? `[Company Memory — ${everosMemory.episodes.length} past interactions]\n` +
        everosMemory.episodes.map((e) => `• ${e.summary}`).join("\n")
      : "",
    everosMemory.profiles.length > 0
      ? `[Company Profile]\n` +
        everosMemory.profiles
          .flatMap((p) => [
            ...p.profile_data.explicit_info.map((x) => `• ${x}`),
            ...p.profile_data.implicit_traits.map((x) => `• (trait) ${x}`),
          ])
          .join("\n")
      : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const currentContext = [
    company ? `Current deal: ${company}` : "",
    signals?.length
      ? `Live signals: ${signals.map((s: { type: string; severity: string }) => `${s.type} (${s.severity})`).join(", ")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const userPrompt = [
    currentContext,
    ragContext ? `Historical similar deals (RAG):\n\n${ragContext}` : "",
    everosContext ? `Company memory (EverOS):\n\n${everosContext}` : "",
    "Assess risk and return your JSON analysis.",
  ]
    .filter(Boolean)
    .join("\n\n");

  // n=3 parallel samples — Nebius generates 3 independent risk assessments simultaneously
  // using server-side parallel inference, then we merge to a consensus result
  const rawSamples = await completeN(REASON_SYSTEM, userPrompt, 3);
  const analysis = mergeAnalyses(rawSamples);

  return NextResponse.json({
    ...analysis,
    chunksUsed: chunks.length,
    everosEpisodes: everosMemory.episodes.length,
    query: searchQuery,
  });
}

// GET /api/match?q=... — quick RAG search only
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q");
  if (!q) return NextResponse.json({ error: "q param required" }, { status: 400 });
  const chunks = await ragQuery(q, 5);
  return NextResponse.json({ chunks });
}
