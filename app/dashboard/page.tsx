import AutoRefresh from "@/components/AutoRefresh";
import DashboardClient from "./DashboardClient";
import { fetchDeals, fetchPatterns, fetchRiskAssessments } from "@/lib/dataSource";
import { butterbase } from "@/lib/butterbase";
import type { Deal } from "@/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Pull raw risk_assessment rows for the Voltaire deal so the timeline can show
// per-call scores ordered by created_at. Falls back silently if unavailable.
async function fetchVoltaireTimeline(): Promise<
  Array<{ id: string; risk_score: number; created_at: string; recommendation: string }>
> {
  if (butterbase.mode !== "live") return [];
  try {
    const base = process.env.BUTTERBASE_BASE_URL;
    const key = process.env.BUTTERBASE_API_KEY;
    if (!base || !key) return [];
    const res = await fetch(
      `${base}/risk_assessments?deal_id=eq.deal_open_voltaire&order=created_at.asc`,
      { headers: { Authorization: `Bearer ${key}` }, cache: "no-store" }
    );
    if (!res.ok) return [];
    return (await res.json()) as Array<{
      id: string;
      risk_score: number;
      created_at: string;
      recommendation: string;
    }>;
  } catch {
    return [];
  }
}

export default async function DashboardPage() {
  const [{ deals }, { patterns }, { assessments }, timeline] = await Promise.all([
    fetchDeals(),
    fetchPatterns(),
    fetchRiskAssessments(),
    fetchVoltaireTimeline(),
  ]);
  const voltaire: Deal | undefined = deals.find(
    (d) => d.id === "deal_open_voltaire"
  );
  const liveScore =
    assessments.find((a) => a.dealId === "deal_open_voltaire")?.riskScore ?? 0;
  return (
    <>
      <AutoRefresh intervalMs={3000} />
      <DashboardClient
        deals={deals}
        patterns={patterns}
        voltaireTimeline={timeline}
        voltaireLiveScore={liveScore}
      />
    </>
  );
}
