import { NextRequest, NextResponse } from "next/server";
import { parallelComplete } from "@/lib/nebius";
import { transcripts } from "@/lib/transcripts";
import type { Signal, SignalType, Severity } from "@/types";

const SYSTEM = `You are a sales intelligence AI. Analyze a sales call transcript and extract churn risk signals.

Return a JSON object with this exact shape:
{
  "signals": [
    {
      "id": "sig_<random 6 chars>",
      "type": "<signal type>",
      "description": "<1-2 sentence description of what was said>",
      "severity": "<low|medium|high>",
      "minuteInCall": <integer minute>,
      "source": "ai"
    }
  ]
}

Signal types you must detect (use exact strings):
- pricing_objection: prospect pushes back on price
- champion_disengaged: internal champion goes quiet or disengaged
- champion_silence: champion stops responding between calls
- competitor_mentioned: competitor named or compared
- no_executive_sponsor: no exec-level buy-in
- sentiment_negative: overall negative tone or frustration
- follow_up_missed: rep missed a follow-up commitment
- category_fit: prospect questioning if product fits their category
- build_internal: prospect considering building in-house
- exec_disengaged: executive sponsor disengaging

Only extract signals that are clearly present. Return empty array if none found.`;

export async function GET() {
  const prompts = transcripts.map((tx) => ({
    system: SYSTEM,
    user: `Transcript ID: ${tx.id}\nCompany: ${tx.company}\nOutcome: ${tx.outcome}\n\n${tx.body}`,
    txId: tx.id,
  }));

  const raw = await parallelComplete(prompts);

  const results = raw.map((json, i) => {
    const tx = transcripts[i];
    let signals: Signal[] = [];
    try {
      const parsed = JSON.parse(json);
      signals = (parsed.signals ?? []).map((s: Signal) => ({
        ...s,
        id: `${tx.id}_${s.type}_${i}`,
      }));
    } catch {
      signals = [];
    }
    return {
      transcriptId: tx.id,
      company: tx.company,
      outcome: tx.outcome,
      signals,
    };
  });

  return NextResponse.json({ results });
}

export async function POST(req: NextRequest) {
  const { transcriptId } = await req.json();
  const tx = transcripts.find((t) => t.id === transcriptId);
  if (!tx) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const json = await parallelComplete([
    {
      system: SYSTEM,
      user: `Transcript ID: ${tx.id}\nCompany: ${tx.company}\nOutcome: ${tx.outcome}\n\n${tx.body}`,
    },
  ]);

  let signals: Signal[] = [];
  try {
    const parsed = JSON.parse(json[0]);
    signals = (parsed.signals ?? []).map((s: Signal, i: number) => ({
      ...s,
      id: `${tx.id}_${s.type}_${i}`,
    }));
  } catch {
    signals = [];
  }

  return NextResponse.json({ transcriptId, company: tx.company, outcome: tx.outcome, signals });
}
