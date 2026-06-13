import { NextRequest, NextResponse } from "next/server";
import { transcripts } from "@/lib/transcripts";
import { runAllSkills } from "@/lib/skills";
import { runPostExtractionPipeline } from "@/lib/pipeline";
import { saveSaleMemory } from "@/lib/butterbase";
import { saveDealMemory, saveAgentActions } from "@/lib/everos";

const APP_BASE = "https://api.butterbase.ai/v1/app_cw5obj9od1rd";
const BB_KEY = process.env.BUTTERBASE_API_KEY!;

async function bbInsert(table: string, row: object) {
  const res = await fetch(`${APP_BASE}/rest/${table}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${BB_KEY}`,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates",
    },
    body: JSON.stringify(row),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(`BB insert ${table}: ${JSON.stringify(err)}`);
  }
  return res.json();
}

async function bbUpsert(table: string, row: object) {
  const res = await fetch(`${APP_BASE}/rest/${table}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${BB_KEY}`,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=representation",
    },
    body: JSON.stringify(row),
  });
  return res.json();
}

// POST /api/crm-update — run all skills on a transcript and write everything to Butterbase DB
export async function POST(req: NextRequest) {
  const { transcriptId } = await req.json();
  const tx = transcriptId
    ? transcripts.find((t) => t.id === transcriptId)
    : transcripts[0];

  if (!tx) return NextResponse.json({ error: "Transcript not found" }, { status: 404 });

  const dealId = `deal_${tx.id}`;

  // 1. Run all 6 skills in parallel
  const skillResults = await runAllSkills(tx.body, tx.id, tx.company, tx.outcome);

  // 2. Extract churn signals + risk score from skill output
  const churnSkill = skillResults.find((s) => s.skill === "churn_signals");
  const churnOutput = churnSkill?.output as {
    signals?: Array<{ type: string; description: string; severity: string; minute: number }>;
    risk_score?: number;
    predicted_outcome?: string;
  } ?? {};
  const riskScore = churnOutput.risk_score ?? 0;
  const signals = churnOutput.signals ?? [];

  const sentimentSkill = skillResults.find((s) => s.skill === "sentiment");
  const competitorSkill = skillResults.find((s) => s.skill === "competitor");
  const competitorOutput = competitorSkill?.output as { competitors?: Array<{ name: string }> } ?? {};
  const topCompetitor = competitorOutput.competitors?.[0]?.name;

  const useCaseSkill = skillResults.find((s) => s.skill === "use_case");
  const useCaseOutput = useCaseSkill?.output as { use_case?: string } ?? {};

  const objectionsSkill = skillResults.find((s) => s.skill === "objections");
  const objectionsOutput = objectionsSkill?.output as { unresolved_count?: number } ?? {};

  const recommendation = `Risk ${riskScore}/100. ${objectionsOutput.unresolved_count ?? 0} unresolved objections. Use case: ${useCaseOutput.use_case ?? "unknown"}. Re-engage champion immediately.`;

  // 3. Upsert deal to Butterbase DB
  await bbUpsert("deals", {
    id: dealId,
    name: `${tx.company} — ${tx.callType}`,
    company_name: tx.company,
    status: tx.outcome.toLowerCase() === "won" ? "won" : tx.outcome.toLowerCase() === "lost" ? "lost" : "open",
    created_at: new Date(tx.date).toISOString(),
    competitor: topCompetitor ?? null,
    risk_score: riskScore,
    recommendation,
    idempotency_key: dealId,
  });

  // 4. Upsert signals to Butterbase DB
  await Promise.allSettled(
    signals.map((s, i) =>
      bbUpsert("signals", {
        id: `${tx.id}_${s.type}_${i}`,
        deal_id: dealId,
        type: s.type,
        description: s.description,
        severity: s.severity,
        minute_in_call: s.minute ?? 0,
        source: "ai",
        idempotency_key: `${tx.id}_${s.type}_${i}`,
      })
    )
  );

  // 5. Upsert skill_extractions to Butterbase DB
  await Promise.allSettled(
    skillResults.map((sr) =>
      bbUpsert("skill_extractions", {
        id: `${tx.id}_${sr.skill}`,
        transcript_id: tx.id,
        deal_id: dealId,
        skill: sr.skill,
        output: sr.output,
      })
    )
  );

  // 6. Build skill output map for substrate memory
  const skillOutputMap: Record<string, object> = {};
  for (const sr of skillResults) skillOutputMap[sr.skill] = sr.output;

  // 7. Save full sale memory to substrate (artifact + entities + decision + per-skill learnings)
  const memoryActionIds = await saveSaleMemory({
    transcriptId: tx.id,
    transcriptBody: tx.body,
    company: tx.company,
    rep: tx.rep,
    contact: tx.contact,
    contactTitle: tx.contactTitle,
    outcome: tx.outcome as "WON" | "LOST" | "OPEN",
    riskScore,
    skillOutputs: skillOutputMap,
    topSignals: signals.map((s) => `${s.type} (${s.severity})`),
    recommendation,
  });

  // 8. Fire EverOS memory saves (non-blocking — don't delay the response)
  Promise.allSettled([
    saveDealMemory({
      transcriptId: tx.id,
      transcriptBody: tx.body,
      company: tx.company,
      rep: tx.rep,
      contact: tx.contact,
      contactTitle: tx.contactTitle,
      outcome: tx.outcome,
      riskScore,
      date: tx.date,
    }),
    saveAgentActions({
      transcriptId: tx.id,
      company: tx.company,
      skillResults,
    }),
  ]).catch(() => {}); // fire-and-forget

  // 10. Run substrate pipeline (re-engagement if risk > 70)
  const pipelineResults = await runPostExtractionPipeline({
    transcriptId: tx.id,
    company: tx.company,
    outcome: tx.outcome,
    transcript: tx.body,
    rep: tx.rep,
    signals: signals.map((s, i) => ({
      id: `${tx.id}_${s.type}_${i}`,
      type: s.type as never,
      description: s.description,
      severity: s.severity as "low" | "medium" | "high",
      minuteInCall: s.minute ?? 0,
      source: "ai" as const,
    })),
    riskScore,
  });

  return NextResponse.json({
    dealId,
    company: tx.company,
    riskScore,
    signalCount: signals.length,
    skillsRun: skillResults.map((s) => s.skill),
    pipelineSteps: pipelineResults.length,
    memoryActionIds,
    skillOutputs: skillResults,
  });
}

// GET /api/crm-update — run all transcripts (batch CRM update)
export async function GET() {
  const results = await Promise.allSettled(
    transcripts.map(async (tx) => {
      const res = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000"}/api/crm-update`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcriptId: tx.id }),
      });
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
