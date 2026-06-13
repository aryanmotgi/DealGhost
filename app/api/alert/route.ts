import { NextRequest, NextResponse } from "next/server";
import { proposeReEngagement } from "@/lib/butterbase";

export async function POST(req: NextRequest) {
  const { dealName, repName, reason } = await req.json();

  if (!dealName || !reason) {
    return NextResponse.json({ error: "dealName and reason are required" }, { status: 400 });
  }

  const result = await proposeReEngagement(dealName, repName ?? "sales rep", reason);
  return NextResponse.json(result);
}
