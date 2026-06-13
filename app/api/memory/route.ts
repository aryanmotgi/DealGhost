import { NextRequest, NextResponse } from "next/server";
import { searchDealMemory } from "@/lib/everos";

// GET /api/memory?company=Voltaire+Robotics
// GET /api/memory?q=pricing+objection  (cross-company search)
export async function GET(req: NextRequest) {
  const company = req.nextUrl.searchParams.get("company") ?? undefined;
  const q = req.nextUrl.searchParams.get("q") ?? undefined;

  if (!company && !q) {
    return NextResponse.json({ error: "company or q param required" }, { status: 400 });
  }

  const query = q ?? `sales call history for ${company}`;
  const memory = await searchDealMemory(query, company);

  return NextResponse.json({
    company: company ?? null,
    query,
    episodeCount: memory.episodes.length,
    episodes: memory.episodes.map((e) => ({
      summary: e.summary,
      timestamp: e.timestamp,
    })),
    profile: memory.profiles[0]?.profile_data ?? null,
  });
}
