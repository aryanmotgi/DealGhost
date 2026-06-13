import { NextRequest, NextResponse } from "next/server";

const BB_KEY = process.env.BUTTERBASE_SUBSTRATE_KEY ?? process.env.BUTTERBASE_API_KEY!;
const BASE = "https://api.butterbase.ai";

export async function POST(req: NextRequest) {
  const { action, action_id, reason } = await req.json();

  if (!action_id) return NextResponse.json({ error: "action_id required" }, { status: 400 });

  if (action === "approve") {
    const res = await fetch(`${BASE}/v1/me/substrate/actions/${action_id}/approve`, {
      method: "POST",
      headers: { Authorization: `Bearer ${BB_KEY}` },
    });
    return NextResponse.json(await res.json());
  }

  if (action === "reject") {
    const res = await fetch(`${BASE}/v1/me/substrate/actions/${action_id}/reject`, {
      method: "POST",
      headers: { Authorization: `Bearer ${BB_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ reason: reason ?? "Rejected via Action Inbox" }),
    });
    return NextResponse.json(await res.json());
  }

  return NextResponse.json({ error: "action must be approve or reject" }, { status: 400 });
}
