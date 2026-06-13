import { NextRequest } from "next/server";
import { kuzuGraph, queryMemoryFallback } from "@/lib/kuzu";

export const runtime = "nodejs";
export const maxDuration = 30;

// Pre-warm: GET hits this to seed Kuzu before the stage demo so the first
// real query doesn't pay init+seed latency.
export async function GET() {
  try {
    await kuzuGraph.seedFromMockData();
    return new Response(JSON.stringify({ ok: true, warmed: true }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: (err as Error).message }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}

export async function POST(req: NextRequest) {
  let body: { query?: string; useKuzu?: boolean };
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "invalid_json" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
  const query = (body.query ?? "").trim();
  if (!query) {
    return new Response(JSON.stringify({ error: "missing_query" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    let answer;
    if (body.useKuzu === false) {
      answer = await queryMemoryFallback(query);
    } else {
      try {
        await kuzuGraph.seedFromMockData();
        answer = await kuzuGraph.queryMemory(query);
      } catch {
        answer = await queryMemoryFallback(query);
      }
    }
    return new Response(JSON.stringify(answer), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: "query_failed", message: (err as Error).message }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
