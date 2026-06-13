import { NextRequest, NextResponse } from "next/server";
import { transcripts } from "@/lib/transcripts";
import { complete } from "@/lib/nebius";
import { runPostExtractionPipeline } from "@/lib/pipeline";
import type { Signal } from "@/types";

const APP_ID = "app_cw5obj9od1rd";
const COLLECTION = "deal-transcripts";
const BB_KEY = process.env.BUTTERBASE_API_KEY!;
const BB_BASE = "https://api.butterbase.ai";

const EXTRACT_SYSTEM = `You are a sales intelligence AI. Analyze a sales call transcript and extract churn risk signals.

Return a JSON object with this exact shape:
{
  "signals": [
    {
      "id": "sig_<random 6 chars>",
      "type": "<signal type>",
      "description": "<1-2 sentence description>",
      "severity": "<low|medium|high>",
      "minuteInCall": <integer>,
      "source": "ai"
    }
  ]
}

Signal types (use exact strings only):
pricing_objection, champion_disengaged, champion_silence, competitor_mentioned,
no_executive_sponsor, sentiment_negative, follow_up_missed, category_fit,
build_internal, exec_disengaged

Only extract clearly present signals. Return empty array if none found.`;

async function ingestToRAG(text: string, metadata: object): Promise<string> {
  const res = await fetch(
    `${BB_BASE}/v1/${APP_ID}/rag/collections/${COLLECTION}/ingest`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${BB_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text, metadata }),
    }
  );
  const json = await res.json();
  if (!res.ok) throw new Error(`RAG ingest error: ${JSON.stringify(json)}`);
  return json.documentId ?? json.id ?? json.document_id ?? "unknown";
}

// POST /api/ingest — ingest all transcripts or a single one
// Body: {} for all, { transcriptId: "tx_..." } for one
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const targets = body.transcriptId
    ? transcripts.filter((t) => t.id === body.transcriptId)
    : transcripts;

  if (targets.length === 0) {
    return NextResponse.json({ error: "No transcripts found" }, { status: 404 });
  }

  // Step 1: Extract signals from all transcripts in parallel via Nebius
  const extractions = await Promise.all(
    targets.map(async (tx) => {
      const raw = await complete(
        EXTRACT_SYSTEM,
        `Transcript ID: ${tx.id}\nCompany: ${tx.company}\nOutcome: ${tx.outcome}\n\n${tx.body}`
      );
      let signals: Signal[] = [];
      try {
        const parsed = JSON.parse(raw);
        signals = (parsed.signals ?? []).map((s: Signal, i: number) => ({
          ...s,
          id: `${tx.id}_${s.type}_${i}`,
        }));
      } catch {
        signals = [];
      }
      return { tx, signals };
    })
  );

  // Step 2: Ingest each transcript + signals into Butterbase RAG + run substrate pipeline
  const results = await Promise.all(
    extractions.map(async ({ tx, signals }) => {
      const riskScore = Math.min(
        100,
        signals.reduce(
          (sum, s) => sum + (s.severity === "high" ? 30 : s.severity === "medium" ? 15 : 5),
          0
        )
      );

      const ragText = [
        `Company: ${tx.company}`,
        `Outcome: ${tx.outcome}`,
        `Call type: ${tx.callType}`,
        `Date: ${tx.date}`,
        `Rep: ${tx.rep}`,
        `Contact: ${tx.contact} (${tx.contactTitle})`,
        `Risk score: ${riskScore}`,
        `Signals detected: ${signals.map((s) => `${s.type} (${s.severity})`).join(", ") || "none"}`,
        `Signal descriptions: ${signals.map((s) => s.description).join(" | ") || "none"}`,
        ``,
        `Transcript:`,
        tx.body,
      ].join("\n");

      const [ragDocId, pipelineResults] = await Promise.all([
        ingestToRAG(ragText, {
          transcript_id: tx.id,
          company: tx.company,
          outcome: tx.outcome,
          risk_score: riskScore,
          signal_count: signals.length,
          call_type: tx.callType,
          date: tx.date,
        }),
        runPostExtractionPipeline({
          transcriptId: tx.id,
          company: tx.company,
          outcome: tx.outcome,
          transcript: tx.body,
          rep: tx.rep,
          signals,
          riskScore,
        }),
      ]);

      return {
        transcriptId: tx.id,
        company: tx.company,
        outcome: tx.outcome,
        signalCount: signals.length,
        riskScore,
        ragDocId,
        pipelineSteps: pipelineResults.length,
      };
    })
  );

  return NextResponse.json({
    ingested: results.length,
    results,
  });
}

// GET /api/ingest — check collection status
export async function GET() {
  const res = await fetch(
    `${BB_BASE}/v1/${APP_ID}/rag/collections/${COLLECTION}/documents`,
    { headers: { Authorization: `Bearer ${BB_KEY}` }, cache: "no-store" }
  );
  const json = await res.json();
  return NextResponse.json(json);
}
