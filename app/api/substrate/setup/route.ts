import { NextResponse } from "next/server";

// Call GET /api/substrate/setup once after substrate is provisioned.
// Creates the daily attention rule that monitors open deals for champion silence.
export async function GET() {
  const key = process.env.BUTTERBASE_SUBSTRATE_KEY ?? process.env.BUTTERBASE_API_KEY ?? "";

  const rule = {
    name: "DealGhost — Daily Champion Silence Monitor",
    trigger_cron: "0 9 * * *",
    condition_mode: "snapshot_predicate",
    condition: { ">": [{ var: "entity_count" }, 0] },
    action_capability: "record_commitment",
    action_payload_template: {
      title: "Review open deals for champion silence — run DealGhost pattern match",
      rationale: "Daily autonomous scan triggered by DealGhost attention rule",
      tags: ["dealghost", "daily-scan"],
    },
  };

  const res = await fetch("https://api.butterbase.ai/v1/me/substrate/attention-rules", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(rule),
  });

  const json = await res.json();

  if (!res.ok) {
    return NextResponse.json({ error: json }, { status: res.status });
  }

  return NextResponse.json({ ok: true, rule: json });
}
