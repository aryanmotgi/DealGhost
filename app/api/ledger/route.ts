import { NextResponse } from "next/server";
import { substrate } from "@/lib/substrate";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const actions = await substrate.listActions({ limit: 100 });
    return NextResponse.json({ actions });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message, actions: [] },
      { status: 200 }
    );
  }
}
