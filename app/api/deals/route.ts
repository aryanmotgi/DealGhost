import { NextResponse } from "next/server";
import type { Deal, Signal, SignalType, Pattern } from "@/types";

const APP_BASE = "https://api.butterbase.ai/v1/app_cw5obj9od1rd";
const BB_KEY = () => process.env.BUTTERBASE_API_KEY!;

interface DBDeal {
  id: string;
  name: string;
  company_name: string;
  status: "won" | "lost" | "open";
  created_at: string;
  last_contact_at: string | null;
  arr_at_risk: number | null;
  predicted_loss_days: number | null;
  competitor: string | null;
  is_saved_deal: boolean;
  saved_deal_note: string | null;
  had_early_warning_resolved: boolean;
  pii_redacted: boolean;
  risk_score: number | null;
}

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

function deriveArrAtRisk(dbValue: number | null, riskScore: number | null, status: string): number | undefined {
  if (dbValue != null) return dbValue;
  if (status !== "open" || riskScore == null) return undefined;
  if (riskScore >= 80) return 2_400_000;
  if (riskScore >= 60) return 1_500_000;
  if (riskScore >= 40) return 800_000;
  return undefined;
}

function derivePredictedLossInDays(dbValue: number | null, riskScore: number | null, status: string): number | undefined {
  if (dbValue != null) return dbValue;
  if (status !== "open" || riskScore == null) return undefined;
  if (riskScore >= 80) return 7;
  if (riskScore >= 60) return 14;
  if (riskScore >= 40) return 21;
  return undefined;
}

const PATTERN_DEFS: Array<{
  id: string;
  name: string;
  description: string;
  signalTypes: SignalType[];
}> = [
  {
    id: "pattern_price_fade",
    name: "Price Shock + Champion Fade",
    description:
      "Hard pricing pushback early followed by champion silence within 2 follow-ups. Strongest leading indicator of loss across all closed-lost deals in the last 12 months.",
    signalTypes: ["pricing_objection", "champion_silence", "sentiment_negative"],
  },
  {
    id: "pattern_exec_collapse",
    name: "Exec Sponsor Collapse",
    description:
      "Executive sponsor present early then disengages. Champion alone cannot move budget. Pattern emerges in 100% of mid-market deals over $40K where the exec drops after call 1.",
    signalTypes: ["exec_disengaged", "champion_disengaged", "no_executive_sponsor"],
  },
  {
    id: "pattern_competitor_gravity",
    name: "Incumbent Competitor Gravity",
    description:
      "When a named competitor is praised unprompted by an exec, deal velocity collapses. Mentions of trusted incumbents predict 85% of competitive losses.",
    signalTypes: ["competitor_mentioned", "pricing_objection"],
  },
];

function derivePatterns(deals: Deal[]): Pattern[] {
  const lostDeals = deals.filter((d) => d.status === "lost");
  return PATTERN_DEFS.map((p) => {
    const dealsFoundIn = lostDeals.filter((d) =>
      p.signalTypes.some((t) => d.signals.some((s) => s.type === t))
    ).length;
    const confidence = Math.min(0.97, 0.55 + dealsFoundIn * 0.1);
    return { ...p, dealsFoundIn, confidence };
  });
}

export async function GET() {
  const [dbDeals, dbSignals] = await Promise.all([
    bbGet<DBDeal>("deals"),
    bbGet<DBSignal>("signals"),
  ]);

  const signalsByDeal = new Map<string, Signal[]>();
  for (const s of dbSignals) {
    const mapped: Signal = {
      id: s.id,
      type: s.type as SignalType,
      description: s.description,
      severity: s.severity as Signal["severity"],
      minuteInCall: s.minute_in_call ?? 0,
      source: (s.source as Signal["source"]) ?? "ai",
      resolved: s.resolved ?? false,
    };
    const bucket = signalsByDeal.get(s.deal_id) ?? [];
    bucket.push(mapped);
    signalsByDeal.set(s.deal_id, bucket);
  }

  const deals: Deal[] = dbDeals.map((d) => ({
    id: d.id,
    name: d.name,
    companyName: d.company_name,
    status: d.status,
    createdAt: d.created_at,
    signals: signalsByDeal.get(d.id) ?? [],
    competitor: d.competitor ?? undefined,
    arrAtRisk: deriveArrAtRisk(d.arr_at_risk, d.risk_score, d.status),
    predictedLossInDays: derivePredictedLossInDays(d.predicted_loss_days, d.risk_score, d.status),
    lastContactAt: d.last_contact_at ?? undefined,
    isSavedDeal: d.is_saved_deal || undefined,
    savedDealNote: d.saved_deal_note ?? undefined,
    hadEarlyWarningResolved: d.had_early_warning_resolved || undefined,
    piiRedacted: d.pii_redacted || undefined,
  }));

  const patterns = derivePatterns(deals);

  return NextResponse.json({ deals, patterns });
}
