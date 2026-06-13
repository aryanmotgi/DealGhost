import Link from "next/link";
import AutoRefresh from "@/components/AutoRefresh";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";
import { fetchDeals, fetchRiskAssessments } from "@/lib/dataSource";
import type { Deal, RiskAssessment } from "@/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface Alert {
  id: string;
  firedAt: string;
  dealId: string;
  dealName: string;
  company: string;
  channel: "iMessage" | "Slack" | "Email";
  trigger: string;
  outcome: "saved" | "lost" | "pending" | "resolved";
  outcomeNote: string;
}

const STATIC_ALERTS: Alert[] = [
  {
    id: "alert_coastal_save",
    firedAt: "2026-05-02 16:08",
    dealId: "deal_won_coastal",
    dealName: "Enterprise Expansion (DealGhost-Saved)",
    company: "Coastal Harbor Systems",
    channel: "iMessage",
    trigger: "champion_silence (6d) + no_executive_sponsor",
    outcome: "saved",
    outcomeNote: "Rep introduced exec sponsor day 10. Closed-won day 34.",
  },
  {
    id: "alert_marigold_resolved",
    firedAt: "2026-03-22 11:30",
    dealId: "deal_won_marigold",
    dealName: "Q2 Coaching Pilot",
    company: "Marigold Therapeutics",
    channel: "Slack",
    trigger: "pricing_objection (low severity, call 2)",
    outcome: "resolved",
    outcomeNote: "Rep restructured to phased pricing. Auto-de-escalated. Closed-won.",
  },
  {
    id: "alert_granite_late",
    firedAt: "2026-04-09 08:42",
    dealId: "deal_lost_granite",
    dealName: "Series C Sales Stack Upgrade",
    company: "Granite & Sons",
    channel: "iMessage",
    trigger: "competitor_mentioned (Gong) + exec_disengaged",
    outcome: "lost",
    outcomeNote: "Rep did not act on alert. Deal closed-lost 9 days later.",
  },
];

function liveRiskToAlert(
  ra: RiskAssessment,
  dealById: Map<string, Deal>
): Alert | null {
  const deal = dealById.get(ra.dealId);
  if (!deal) return null;
  const outcome: Alert["outcome"] =
    deal.status === "lost"
      ? "lost"
      : deal.status === "won"
        ? deal.hadEarlyWarningResolved
          ? "saved"
          : "resolved"
        : "pending";
  const trigger =
    ra.matchedPatterns.length > 0
      ? ra.matchedPatterns.map((p) => p.name).join(" + ")
      : ra.topSignals.map((s) => s.type).join(" + ");
  return {
    id: `risk_${ra.dealId}`,
    firedAt: new Date().toISOString().replace("T", " ").slice(0, 16),
    dealId: ra.dealId,
    dealName: deal.name,
    company: deal.companyName,
    channel: "iMessage",
    trigger,
    outcome,
    outcomeNote: ra.recommendation || `Risk score ${ra.riskScore}/100`,
  };
}

const OUTCOME_STYLE: Record<Alert["outcome"], string> = {
  saved: "border-[var(--neon-dim)]/40 bg-[rgba(52,255,138,0.08)] text-neon",
  resolved: "border-yellow-400/40 bg-yellow-400/10 text-yellow-200",
  pending: "border-red-500/40 bg-red-500/10 text-red-300",
  lost: "border-soft bg-[#0a0c0d] text-smoke-faint",
};

const OUTCOME_LABEL: Record<Alert["outcome"], string> = {
  saved: "Saved",
  resolved: "Resolved",
  pending: "Pending",
  lost: "Lost (no action)",
};

const CHANNEL_DOT: Record<Alert["channel"], string> = {
  iMessage: "bg-[#1a8cff]",
  Slack: "bg-[#4a154b]",
  Email: "bg-smoke-faint",
};

export default async function AlertsPage() {
  const [{ deals }, { assessments }] = await Promise.all([
    fetchDeals(),
    fetchRiskAssessments(),
  ]);

  const dealById = new Map(deals.map((d) => [d.id, d]));
  const liveAlerts = assessments
    .map((ra) => liveRiskToAlert(ra, dealById))
    .filter((a): a is Alert => a !== null);

  const ALERTS = [...liveAlerts, ...STATIC_ALERTS];

  const fired = ALERTS.length;
  const saved = ALERTS.filter((a) => a.outcome === "saved").length;
  const pending = ALERTS.filter((a) => a.outcome === "pending").length;
  const lost = ALERTS.filter((a) => a.outcome === "lost").length;

  return (
    <div className="relative min-h-screen overflow-hidden">
      <AutoRefresh intervalMs={5000} />
      <div className="absolute inset-0 grid-bg opacity-50" />

      <div className="relative z-10">
        <Nav />

        <main className="mx-auto max-w-[1100px] space-y-8 px-6 py-10 lg:px-10">
          <div>
            <div className="mb-2 flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.22em] text-smoke-faint">
              <span className="h-px w-5 bg-smoke-faint/50" />
              Notification Layer
            </div>
            <h1 className="text-3xl font-semibold tracking-tight text-smoke">
              Alert History
            </h1>
            <p className="mt-2 max-w-2xl text-[14px] text-smoke-dim">
              Every alert DealGhost has fired — the trigger, the channel, what the rep did
              next, and how the deal closed.
            </p>
            {liveAlerts.length > 0 && (
              <p className="mt-2 text-[12px] text-neon">
                {liveAlerts.length} live alert{liveAlerts.length === 1 ? "" : "s"} from Butterbase ·{" "}
                {STATIC_ALERTS.length} archived
              </p>
            )}
          </div>

          <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Stat label="Fired" value={fired} tone="neutral" />
            <Stat label="Saved" value={saved} tone="success" />
            <Stat label="Pending" value={pending} tone="danger" />
            <Stat label="No Action → Lost" value={lost} tone="muted" />
          </section>

          <section className="relative">
            <div className="absolute left-[15px] top-0 bottom-0 w-px bg-soft" />
            <ul className="space-y-5">
              {ALERTS.map((a) => (
                <li key={a.id} className="relative pl-10">
                  <span className="absolute left-0 top-2 flex h-8 w-8 items-center justify-center rounded-full border border-soft bg-elev">
                    <span className={`h-2 w-2 rounded-full ${CHANNEL_DOT[a.channel]}`} />
                  </span>
                  <div className="rounded-xl border border-soft bg-card/80 p-5 backdrop-blur-sm">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-smoke">{a.company}</span>
                          <span
                            className={
                              "rounded-md border px-2 py-0.5 text-[10px] uppercase tracking-[0.16em] " +
                              OUTCOME_STYLE[a.outcome]
                            }
                          >
                            {OUTCOME_LABEL[a.outcome]}
                          </span>
                        </div>
                        <Link
                          href={`/deals/${a.dealId}`}
                          className="mt-1 inline-block text-[13px] text-smoke-dim hover:text-smoke"
                        >
                          {a.dealName} →
                        </Link>
                      </div>
                      <div className="text-right text-[11px] text-smoke-faint">
                        <div>{a.firedAt}</div>
                        <div className="mt-0.5">via {a.channel}</div>
                      </div>
                    </div>
                    <div className="mt-4 grid gap-3 text-[12px] sm:grid-cols-[140px_1fr]">
                      <div className="text-smoke-faint">Trigger</div>
                      <div className="font-mono text-smoke-dim">{a.trigger}</div>
                      <div className="text-smoke-faint">Outcome</div>
                      <div className="text-smoke-dim">{a.outcomeNote}</div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </main>

        <Footer />
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "neutral" | "success" | "danger" | "muted";
}) {
  const styles = {
    neutral: "border-soft bg-elev text-smoke",
    success: "border-[var(--neon-dim)]/40 bg-[rgba(52,255,138,0.05)] text-neon",
    danger: "border-red-500/40 bg-red-500/5 text-red-300",
    muted: "border-soft bg-elev text-smoke-faint",
  };
  return (
    <div className={`rounded-xl border px-4 py-3 ${styles[tone]}`}>
      <div className="text-[10px] uppercase tracking-[0.22em] opacity-70">
        {label}
      </div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
    </div>
  );
}
