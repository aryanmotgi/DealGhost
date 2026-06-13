import { NextRequest, NextResponse } from "next/server";
import { substrate } from "@/lib/substrate";

export async function GET(req: NextRequest) {
  const status = req.nextUrl.searchParams.get("status") ?? undefined;
  const limit = Number(req.nextUrl.searchParams.get("limit") ?? "25");
  const actions = await substrate.listActions({ limit, status });
  return NextResponse.json(actions);
}
