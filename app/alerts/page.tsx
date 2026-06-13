import Link from "next/link";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";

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

const ALERTS: Alert[] = [
  {
    id: "alert_voltaire_live",
    firedAt: "2026-06-12 09:14",
    dealId: "deal_open_voltaire",
    dealName: "Series B Sales Enablement",
    company: "Voltaire Robotics",
    channel: "iMessage",
    trigger: "Champion silence 9d + pricing objection + no exec sponsor",
    outcome: "pending",
    outcomeNote: "Awaiting rep action · $2.4M ARR exposed",
  },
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
  {
    id: "alert_marlowe_late",
    firedAt: "2026-03-04 14:01",
    dealId: "deal_lost_marlowe",
    dealName: "Q4 Platform Standardization",
    company: "Marlowe Industrial",
    channel: "Email",
    trigger: "champion_disengaged + exec_disengaged",
    outcome: "lost",
    outcomeNote: "Alert acknowledged but no action plan filed. Lost.",
  },
];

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

export default function AlertsPage() {
  const fired = ALERTS.length;
  const saved = ALERTS.filter((a) => a.outcome === "saved").length;
  const pending = ALERTS.filter((a) => a.outcome === "pending").length;
  const lost = ALERTS.filter((a) => a.outcome === "lost").length;

  return (
    <div className="relative min-h-screen overflow-hidden">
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
                          <span className="rounded-md border border-soft bg-elev px-1.5 py-0.5 font-mono text-[10px] text-smoke-dim">
                            {a.channel}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-smoke-faint">
                          {a.dealName}
                        </div>
                      </div>
                      <div className="text-right font-mono text-[11px] text-smoke-faint">
                        {a.firedAt}
                      </div>
                    </div>

                    <div className="mt-3 rounded-lg border border-soft bg-elev p-3 text-[12px]">
                      <div className="text-[10px] uppercase tracking-[0.18em] text-smoke-faint">
                        Trigger
                      </div>
                      <div className="mt-1 text-smoke">{a.trigger}</div>
                    </div>

                    <p className="mt-3 text-[13px] leading-relaxed text-smoke-dim">
                      {a.outcomeNote}
                    </p>

                    <div className="mt-3 flex gap-2">
                      <Link
                        href={`/deals/${a.dealId}`}
                        className="rounded-lg border border-soft bg-elev px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-smoke-dim transition hover:border-[var(--neon-dim)]/50 hover:text-smoke"
                      >
                        Open deal
                      </Link>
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
  const accent =
    tone === "success"
      ? "text-neon"
      : tone === "danger"
        ? "text-red-400"
        : tone === "muted"
          ? "text-smoke-faint"
          : "text-smoke";
  return (
    <div className="rounded-xl border border-soft bg-card/80 p-4 backdrop-blur-sm">
      <div className="text-[10px] uppercase tracking-[0.18em] text-smoke-faint">
        {label}
      </div>
      <div className={`mt-1 text-3xl font-semibold ${accent}`}>{value}</div>
    </div>
  );
}
