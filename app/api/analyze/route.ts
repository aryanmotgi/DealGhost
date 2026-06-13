import { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { processTranscript } from "@/lib/pipeline";
import type { Deal } from "@/types";

function bustCaches() {
  for (const p of ["/dashboard", "/graph", "/alerts", "/inbox"]) {
    try {
      revalidatePath(p);
    } catch {
      // ignore
    }
  }
}

export const runtime = "nodejs";
export const maxDuration = 60;

interface AnalyzeBody {
  transcript: string;
  dealName: string;
  companyName: string;
  status: Deal["status"];
  stream?: boolean;
}

export async function POST(req: NextRequest) {
  let body: AnalyzeBody;
  try {
    body = (await req.json()) as AnalyzeBody;
  } catch {
    return new Response(JSON.stringify({ error: "invalid_json" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { transcript, dealName, companyName, status, stream } = body;
  if (!transcript || !dealName || !companyName || !status) {
    return new Response(
      JSON.stringify({ error: "missing_fields", required: ["transcript", "dealName", "companyName", "status"] }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  if (stream) {
    const encoder = new TextEncoder();
    const readable = new ReadableStream({
      async start(controller) {
        const send = (obj: unknown) =>
          controller.enqueue(encoder.encode(JSON.stringify(obj) + "\n"));
        try {
          const result = await processTranscript(
            transcript,
            dealName,
            companyName,
            status,
            (ev) => send({ kind: "progress", event: ev })
          );
          bustCaches();
          send({ kind: "result", result });
        } catch (err) {
          send({ kind: "error", message: (err as Error).message });
        } finally {
          controller.close();
        }
      },
    });
    return new Response(readable, {
      headers: {
        "Content-Type": "application/x-ndjson",
        "Cache-Control": "no-store",
      },
    });
  }

  try {
    const result = await processTranscript(transcript, dealName, companyName, status);
    bustCaches();
    return new Response(JSON.stringify(result), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: "pipeline_failed", message: (err as Error).message }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
