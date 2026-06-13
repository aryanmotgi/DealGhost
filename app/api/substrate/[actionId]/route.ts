import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { substrate } from "@/lib/substrate";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: { actionId: string } }
) {
  const body = (await req.json().catch(() => ({}))) as {
    op?: "approve" | "reject";
    reason?: string;
  };
  if (body.op === "approve") {
    await substrate.approve(params.actionId);
  } else if (body.op === "reject") {
    await substrate.reject(params.actionId, body.reason ?? "rejected via inbox");
  } else {
    return NextResponse.json({ error: "missing op" }, { status: 400 });
  }
  revalidatePath("/inbox");
  return NextResponse.json({ ok: true });
}
