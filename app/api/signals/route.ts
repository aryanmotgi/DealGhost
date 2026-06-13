import { NextRequest, NextResponse } from "next/server";
import type { Signal, SignalType } from "@/types";

const APP_BASE = "https://api.butterbase.ai/v1/app_cw5obj9od1rd";
const BB_KEY = () => process.env.BUTTERBASE_API_KEY!;

interface DBSignal {
  id: string;
  deal_id: string;
  type: string;
  description: string;
  severity: string;
  minute_in_call: number;
  source: string | null;
  resolved: boolean;
}

async function bbGet<T>(table: string, params = ""): Promise<T[]> {
  const url = `${APP_BASE}/${table}${params ? `?${params}` : ""}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${BB_KEY()}` },
    cache: "no-store",
  });
  if (!res.ok) {
    const err = await res.text().catch(() => String(res.status));
    throw new Error(`BB GET ${table}: ${res.status} ${err}`);
  }
  return res.json();
}

// GET /api/signals?dealId=deal_xxx  — signals for one deal
// GET /api/signals                  — all signals
export async function GET(req: NextRequest) {
  const dealId = req.nextUrl.searchParams.get("dealId");
  const params = dealId ? `deal_id=eq.${encodeURIComponent(dealId)}` : "";

  const rows = await bbGet<DBSignal>("signals", params);

  const signals: Signal[] = rows.map((s) => ({
    id: s.id,
    type: s.type as SignalType,
    description: s.description,
    severity: s.severity as Signal["severity"],
    minuteInCall: s.minute_in_call ?? 0,
    source: (s.source as Signal["source"]) ?? "ai",
    resolved: s.resolved ?? false,
  }));

  return NextResponse.json({ signals, total: signals.length });
}
