import { NextRequest, NextResponse } from "next/server";
import { transcripts } from "@/lib/transcripts";
import { processTranscript } from "@/lib/pipeline";
import { saveDealMemory, saveAgentActions } from "@/lib/everos";

// POST /api/crm-update — run full pipeline on a transcript and write to Butterbase + EverOS
export async function POST(req: NextRequest) {
  const { transcriptId } = await req.json();
  const tx = transcriptId
    ? transcripts.find((t) => t.id === transcriptId)
    : transcripts[0];

  if (!tx) return NextResponse.json({ error: "Transcript not found" }, { status: 404 });

  const status =
    tx.outcome === "WON" ? "won" : tx.outcome === "LOST" ? "lost" : "open";

  // Run full pipeline: 5 Nebius skills → Butterbase (deal+signals+risk) → Kuzu → Substrate
  const result = await processTranscript(
    tx.body,
    `${tx.company} — ${tx.callType}`,
    tx.company,
    status
  );

  // Fire EverOS saves non-blocking — don't delay the response
  Promise.allSettled([
    saveDealMemory({
      transcriptId: tx.id,
      transcriptBody: tx.body,
      company: tx.company,
      rep: tx.rep,
      contact: tx.contact,
      contactTitle: tx.contactTitle,
      outcome: tx.outcome,
      riskScore: result.riskAssessment.riskScore,
      date: tx.date,
      competitor: result.deal.competitor,
      topSignals: result.riskAssessment.topSignals
        .slice(0, 5)
        .map((s) => `${s.type} (${s.severity})`),
    }),
    saveAgentActions({
      transcriptId: tx.id,
      company: tx.company,
      skillResults: [
        { skill: "pain_points", output: result.skillsRaw.painPoints },
        { skill: "objections", output: result.skillsRaw.objections },
        { skill: "sentiment", output: result.skillsRaw.sentiment },
        { skill: "product_fit", output: result.skillsRaw.productFit },
        { skill: "relationship", output: result.skillsRaw.relationship },
      ],
    }),
  ]).catch(() => {});

  return NextResponse.json({
    dealId: result.deal.id,
    company: tx.company,
    riskScore: result.riskAssessment.riskScore,
    signalCount: result.signals.length,
    pipelineSteps: result.steps.length,
    skillsRun: ["pain_points", "objections", "sentiment", "product_fit", "relationship"],
    source: result.source,
  });
}

// GET /api/crm-update — run all transcripts in batch
export async function GET() {
  const results = await Promise.allSettled(
    transcripts.map(async (tx) => {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000"}/api/crm-update`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ transcriptId: tx.id }),
        }
      );
      return res.json();
    })
  );

  const settled = results.map((r, i) => ({
    transcriptId: transcripts[i].id,
    status: r.status,
    data: r.status === "fulfilled" ? r.value : String((r as PromiseRejectedResult).reason),
  }));

  return NextResponse.json({ processed: settled.length, results: settled });
}
