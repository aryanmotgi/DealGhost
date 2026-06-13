import { NextResponse } from "next/server";
import { butterbase } from "@/lib/butterbase";
import { processTranscript } from "@/lib/pipeline";
import { transcripts } from "@/lib/transcripts";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

const VOLTAIRE_HISTORY_IDS = [
  "tx_voltaire_call_1",
  "tx_voltaire_call_2",
  "tx_voltaire_call_3",
];

export async function POST() {
  const results: Array<{ id: string; ok: boolean; detail: string }> = [];

  for (const id of VOLTAIRE_HISTORY_IDS) {
    const tx = transcripts.find((t) => t.id === id);
    if (!tx) {
      results.push({ id, ok: false, detail: "transcript not found in lib/transcripts.ts" });
      continue;
    }
    try {
      await butterbase.saveTranscript(tx, { idempotencyKey: tx.id });
      const dealName = `${tx.callType} — ${tx.company}`;
      const result = await processTranscript(
        tx.body,
        dealName,
        tx.company,
        "open"
      );
      results.push({
        id,
        ok: true,
        detail: `deal ${result.deal.id} · ${result.signals.length} signals · risk ${result.riskAssessment.riskScore}`,
      });
    } catch (err) {
      results.push({ id, ok: false, detail: (err as Error).message });
    }
  }

  return NextResponse.json({ results });
}
