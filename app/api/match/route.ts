import { NextRequest, NextResponse } from "next/server";
import { complete } from "@/lib/nebius";

const APP_ID = "app_cw5obj9od1rd";
const COLLECTION = "deal-transcripts";
const BB_KEY = process.env.BUTTERBASE_API_KEY!;
const BB_BASE = "https://api.butterbase.ai";

async function ragQuery(query: string, topK = 5, filter?: object) {
  const res = await fetch(
    `${BB_BASE}/v1/${APP_ID}/rag/collections/${COLLECTION}/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${BB_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query, top_k: topK, threshold: 0.3, ...(filter ? { filter } : {}) }),
    }
  );
  const json = await res.json();
  if (!res.ok) throw new Error(`RAG query error: ${JSON.stringify(json)}`);
  return json.chunks ?? [];
}

const REASON_SYSTEM = `You are a sales risk intelligence AI. You have retrieved semantically similar historical sales call chunks.

Analyze the historical evidence and return a JSON object with this exact shape:
{
  "riskScore": <0-100 integer>,
  "matchedPatterns": [
    { "id": "pattern_<name>", "name": "<short name>", "description": "<1 sentence>", "confidence": <0.0-1.0>, "signalTypes": ["<type>"], "dealsFoundIn": <integer> }
  ],
  "topSignals": [
    { "id": "sig_<id>", "type": "<signal_type>", "description": "<what was observed>", "severity": "<low|medium|high>", "minuteInCall": <integer>, "source": "ai" }
  ],
  "recommendation": "<1-2 sentence actionable recommendation for the rep>"
}

Signal types: pricing_objection, champion_disengaged, champion_silence, competitor_mentioned, no_executive_sponsor, sentiment_negative, follow_up_missed, category_fit, build_internal, exec_disengaged`;

// POST /api/match — semantic match a deal against historical RAG + Nebius reasoning
export async function POST(req: NextRequest) {
  const { query, company, signals } = await req.json();

  if (!query && !company) {
    return NextResponse.json({ error: "query or company required" }, { status: 400 });
  }

  const searchQuery = query ?? `${company} deal risk signals churn patterns`;

  // Retrieve semantically similar historical chunks
  const chunks = await ragQuery(searchQuery, 8);

  if (chunks.length === 0) {
    return NextResponse.json({
      riskScore: 0,
      matchedPatterns: [],
      topSignals: [],
      recommendation: "No historical data found. Ingest transcripts first via POST /api/ingest.",
      rawChunks: [],
    });
  }

  const context = chunks
    .map(
      (c: { content?: string; text?: string; score: number; metadata?: { company?: string; outcome?: string } }, i: number) =>
        `[Historical deal ${i + 1} — similarity ${(c.score * 100).toFixed(0)}%]\n${(c.content ?? c.text ?? "").slice(0, 600)}`
    )
    .join("\n\n---\n\n");

  const currentDealContext = [
    company ? `Current deal company: ${company}` : "",
    signals?.length
      ? `Current signals: ${signals.map((s: { type: string; severity: string }) => `${s.type} (${s.severity})`).join(", ")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const userPrompt = `${currentDealContext ? currentDealContext + "\n\n" : ""}Historical similar deals retrieved from memory:\n\n${context}\n\nBased on the historical patterns above, assess the risk and return your JSON analysis.`;

  const raw = await complete(REASON_SYSTEM, userPrompt);

  let analysis;
  try {
    analysis = JSON.parse(raw);
  } catch {
    analysis = { riskScore: 0, matchedPatterns: [], topSignals: [], recommendation: raw };
  }

  return NextResponse.json({
    ...analysis,
    chunksUsed: chunks.length,
    query: searchQuery,
  });
}

// GET /api/match?q=... — quick semantic search, no Nebius reasoning
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q");
  if (!q) return NextResponse.json({ error: "q param required" }, { status: 400 });

  const chunks = await ragQuery(q, 5);
  return NextResponse.json({ chunks });
}
