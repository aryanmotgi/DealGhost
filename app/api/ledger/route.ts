import { NextRequest, NextResponse } from "next/server";
import { substrate } from "@/lib/substrate";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const status = req.nextUrl.searchParams.get("status") ?? undefined;
  const limit = Number(req.nextUrl.searchParams.get("limit") ?? "100");
  try {
    const actions = await substrate.listActions({ limit, status });
    return NextResponse.json({ actions });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message, actions: [] },
      { status: 200 }
    );
  }
}
