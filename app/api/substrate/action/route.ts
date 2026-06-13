import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { substrate } from "@/lib/substrate";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as {
    action?: "approve" | "reject";
    action_id?: string;
    reason?: string;
  };
  if (!body.action_id) {
    return NextResponse.json({ error: "action_id required" }, { status: 400 });
  }
  try {
    if (body.action === "approve") {
      await substrate.approve(body.action_id);
    } else if (body.action === "reject") {
      await substrate.reject(
        body.action_id,
        body.reason ?? "Rejected via Action Inbox"
      );
    } else {
      return NextResponse.json(
        { error: "action must be approve or reject" },
        { status: 400 }
      );
    }
    revalidatePath("/inbox");
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message },
      { status: 500 }
    );
  }
}
