"use client";

import Link from "next/link";
import { notFound } from "next/navigation";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";
import { allDeals, patterns } from "@/lib/mockData";
import type { Deal, Signal, SignalType } from "@/types";

const SEVERITY_WEIGHT: Record<Signal["severity"], number> = {
  high: 30,
  medium: 15,
  low: 5,
};

const SIGNAL_LABEL: Record<SignalType, string> = {
  pricing_objection: "Pricing Objection",
  champion_disengaged: "Champion Disengaged",
  champion_silence: "Champion Silence",
  competitor_mentioned: "Competitor Mentioned",
  no_executive_sponsor: "No Exec Sponsor",
  sentiment_negative: "Negative Sentiment",
  follow_up_missed: "Follow-Up Missed",
  category_fit: "Category Fit",
  build_internal: "Build vs Buy",
  exec_disengaged: "Exec Disengaged",
};

function riskScore(deal: Deal): number {
  return Math.min(
    100,
    deal.signals
      .filter((s) => !s.resolved)
      .reduce((s, sig) => s + SEVERITY_WEIGHT[sig.severity], 0)
  );
}

function matchedPatterns(deal: Deal) {
  const dealTypes = new Set(deal.signals.filter((s) => !s.resolved).map((s) => s.type));
  return patterns
    .map((p) => {
      const overlap = p.signalTypes.filter((t) => dealTypes.has(t));
      const matchPct = overlap.length / p.signalTypes.length;
      return { pattern: p, overlap, matchPct };
    })
    .filter((m) => m.matchPct >= 0.5)
    .sort((a, b) => b.matchPct - a.matchPct);
}

function recommendation(deal: Deal): string {
  if (deal.status === "lost") {
    return "Deal closed-lost. Post-mortem complete. Signal patterns added to memory for future prediction.";
  }
  if (deal.status === "won") {
    if (deal.isSavedDeal)
      return "Deal closed-won after a DealGhost alert. Replay this rep behavior in the playbook.";
    return "Closed-won. Used as a positive baseline for future signal weighting.";
  }
  const score = riskScore(deal);
  if (score >= 70) {
    return `URGENT: ${deal.companyName} is on a confirmed loss trajectory. Re-engage an executive sponsor today. Reframe pricing around success-based criteria. Direct outreach from a VP+, not the rep.`;
  }
  if (score >= 40) {
    return `Caution: ${deal.companyName} shows early-stage loss signals. Increase follow-up cadence. Surface mutual action plan.`;
  }
  return `Healthy: ${deal.companyName} shows no critical signals. Maintain cadence.`;
}

export default function DealPage({ params }: { params: { id: string } }) {
  const deal = allDeals.find((d) => d.id === params.id);
  if (!deal) notFound();

  const score = riskScore(deal);
  const matches = matchedPatterns(deal);

  const tone =
    score >= 70 ? "text-red-400" : score >= 40 ? "text-yellow-300" : "text-neon";
  const bar =
    score >= 70 ? "bg-red-500" : score >= 40 ? "bg-yellow-400" : "bg-neon";

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="absolute inset-0 grid-bg opacity-50" />

      <div className="relative z-10">
        <Nav />

        <main className="mx-auto max-w-[1100px] space-y-8 px-6 py-10 lg:px-10">
          <div>
            <Link
              href="/dashboard"
              className="text-[11px] uppercase tracking-[0.18em] text-smoke-faint transition hover:text-smoke"
            >
              ← Back to pipeline
            </Link>
            <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="mb-1 text-[10px] font-medium uppercase tracking-[0.22em] text-smoke-faint">
                  {deal.status === "open"
                    ? "Open Deal"
                    : deal.status === "won"
                      ? "Closed · Won"
                      : "Closed · Lost"}
                </div>
                <h1 className="text-3xl font-semibold tracking-tight text-smoke">
                  {deal.companyName}
                </h1>
                <p className="mt-1 text-[14px] text-smoke-dim">{deal.name}</p>
              </div>
              {deal.status === "open" && (
                <div className="text-right">
                  <div className={`text-4xl font-semibold ${tone}`}>{score}</div>
                  <div className="text-[10px] uppercase tracking-[0.18em] text-smoke-faint">
                    Risk Score
                  </div>
                </div>
              )}
            </div>
          </div>

          {deal.status === "open" && (
            <div className="rounded-2xl border border-soft bg-card/80 p-6">
              <div className="mb-2 text-[10px] uppercase tracking-[0.18em] text-smoke-faint">
                Risk Trajectory
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#101213]">
                <div className={`h-full ${bar}`} style={{ width: `${score}%` }} />
              </div>
              {deal.arrAtRisk && (
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Info label="ARR at Risk" value={`$${(deal.arrAtRisk / 1_000_000).toFixed(1)}M`} accent="red" />
                  <Info
                    label="Predicted Loss"
                    value={`${deal.predictedLossInDays} days`}
                    accent="red"
                  />
                  <Info label="Competitor" value={deal.competitor ?? "—"} accent="default" />
                </div>
              )}
            </div>
          )}

          <section className="rounded-2xl border border-soft bg-card/80 p-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-[17px] font-semibold tracking-tight text-smoke">
                  Signals ({deal.signals.length})
                </h2>
                <p className="mt-0.5 text-[12px] text-smoke-dim">
                  AI-extracted from transcript plus deterministic behavioral signals.
                </p>
              </div>
              <div className="flex gap-2 text-[10px] text-smoke-faint">
                <Legend color="bg-red-500" label="high" />
                <Legend color="bg-yellow-400" label="medium" />
                <Legend color="bg-neon" label="low" />
              </div>
            </div>

            <ul className="space-y-2">
              {deal.signals.map((s) => (
                <li
                  key={s.id}
                  className={
                    "rounded-xl border p-4 " +
                    (s.resolved
                      ? "border-[var(--neon-dim)]/30 bg-[rgba(52,255,138,0.04)]"
                      : "border-soft bg-elev")
                  }
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-smoke">
                        {SIGNAL_LABEL[s.type]}
                      </span>
                      {s.source === "auto" && (
                        <span className="rounded-md border border-[var(--neon-dim)]/40 bg-[rgba(52,255,138,0.06)] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-neon">
                          auto
                        </span>
                      )}
                      {s.resolved && (
                        <span className="rounded-md border border-[var(--neon-dim)]/40 bg-[rgba(52,255,138,0.06)] px-1.5 py-0.5 text-[9px] uppercase tracking-[0.16em] text-neon">
                          resolved
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-[10px]">
                      <span className="text-smoke-faint">@ minute {s.minuteInCall}</span>
                      <span
                        className={
                          "rounded-md border px-1.5 py-0.5 uppercase tracking-[0.16em] " +
                          (s.severity === "high"
                            ? "border-red-500/40 bg-red-500/10 text-red-300"
                            : s.severity === "medium"
                              ? "border-yellow-400/40 bg-yellow-400/10 text-yellow-200"
                              : "border-soft bg-[#0a0c0d] text-smoke-dim")
                        }
                      >
                        {s.severity}
                      </span>
                    </div>
                  </div>
                  <p className="mt-2 text-[13px] text-smoke-dim">{s.description}</p>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl border border-soft bg-card/80 p-6">
            <div className="mb-4">
              <h2 className="text-[17px] font-semibold tracking-tight text-smoke">
                Matched Patterns ({matches.length})
              </h2>
              <p className="mt-0.5 text-[12px] text-smoke-dim">
                Loss patterns from your revenue memory whose signal shape overlaps
                this deal.
              </p>
            </div>
            {matches.length === 0 ? (
              <p className="rounded-xl border border-soft bg-elev p-4 text-[13px] text-smoke-dim">
                No loss patterns match this deal.
              </p>
            ) : (
              <ul className="space-y-3">
                {matches.map(({ pattern, overlap, matchPct }) => (
                  <li key={pattern.id} className="rounded-xl border border-soft bg-elev p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="font-medium text-smoke">{pattern.name}</div>
                        <p className="mt-1 text-[12px] text-smoke-dim">{pattern.description}</p>
                      </div>
                      <span className="shrink-0 rounded-md border border-[var(--neon-dim)]/40 bg-[rgba(52,255,138,0.06)] px-2 py-1 font-mono text-[11px] text-neon">
                        {Math.round(matchPct * 100)}% match
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {overlap.map((t) => (
                        <span
                          key={t}
                          className="rounded-md border border-soft bg-[#0d0f10] px-2 py-1 text-[10px] uppercase tracking-[0.12em] text-smoke-dim"
                        >
                          {SIGNAL_LABEL[t]}
                        </span>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-[var(--neon-dim)]/30 bg-[rgba(52,255,138,0.04)] p-6">
            <div className="mb-2 text-[10px] uppercase tracking-[0.22em] text-neon">
              Recommendation
            </div>
            <p className="text-[15px] leading-relaxed text-smoke">{recommendation(deal)}</p>
            {deal.status === "open" && (
              <div className="mt-4 flex flex-wrap gap-3">
                <Link
                  href="/playbook"
                  className="rounded-lg border border-[var(--neon-dim)]/50 bg-[rgba(52,255,138,0.08)] px-4 py-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-neon transition hover:bg-[rgba(52,255,138,0.12)]"
                >
                  Open Playbook
                </Link>
                <Link
                  href="/alerts"
                  className="rounded-lg border border-soft bg-elev px-4 py-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-smoke transition hover:border-[var(--neon-dim)]/50"
                >
                  View Alert History
                </Link>
              </div>
            )}
          </section>
        </main>

        <Footer />
      </div>
    </div>
  );
}

function Info({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent: "red" | "default";
}) {
  return (
    <div className="rounded-xl border border-soft bg-elev p-3">
      <div className="text-[10px] uppercase tracking-[0.18em] text-smoke-faint">
        {label}
      </div>
      <div
        className={
          "mt-1 text-lg font-semibold " + (accent === "red" ? "text-red-400" : "text-smoke")
        }
      >
        {value}
      </div>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1">
      <span className={`h-1.5 w-1.5 rounded-full ${color}`} />
      {label}
    </span>
  );
}
