"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Footer from "@/components/Footer";
import IMessagePreview from "@/components/iMessagePreview";
import Nav from "@/components/Nav";
import Toast from "@/components/Toast";
import type { Deal, Pattern, Signal, SignalType } from "@/types";

const SEVERITY_WEIGHT: Record<Signal["severity"], number> = {
  high: 30,
  medium: 15,
  low: 5,
};

function riskScore(deal: Deal): number {
  const raw = deal.signals
    .filter((s) => !s.resolved)
    .reduce((sum, s) => sum + SEVERITY_WEIGHT[s.severity], 0);
  return Math.min(100, raw);
}

function riskColor(score: number) {
  if (score >= 70) return { bar: "bg-red-500", text: "text-red-400" };
  if (score >= 40) return { bar: "bg-yellow-400", text: "text-yellow-300" };
  return { bar: "bg-neon", text: "text-neon" };
}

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

const STATUS_STYLE: Record<Deal["status"], string> = {
  open: "bg-[rgba(52,255,138,0.08)] text-neon border-[var(--neon-dim)]/40",
  won: "bg-[rgba(52,255,138,0.04)] text-smoke-dim border-soft",
  lost: "bg-[rgba(239,68,68,0.08)] text-red-300 border-red-500/30",
};

const STATUS_ORDER: Record<Deal["status"], number> = {
  open: 0,
  won: 1,
  lost: 2,
};

function formatARR(n: number): string {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${Math.round(n / 1000)}K`;
  return `$${n}`;
}

interface VoltaireTimelineRow {
  id: string;
  risk_score: number;
  created_at: string;
  recommendation: string;
}

export default function Dashboard({
  deals,
  patterns,
  voltaireTimeline = [],
  voltaireLiveScore,
}: {
  deals: Deal[];
  patterns: Pattern[];
  voltaireTimeline?: VoltaireTimelineRow[];
  voltaireLiveScore?: number;
}) {
  const dealsWithScore = deals.map((d) => ({ ...d, score: riskScore(d) }));

  const dealsAtRisk = dealsWithScore.filter(
    (d) => d.status === "open" && d.score > 70
  ).length;

  const totalARRAtRisk = dealsWithScore
    .filter((d) => d.status === "open" && d.arrAtRisk)
    .reduce((s, d) => s + (d.arrAtRisk ?? 0), 0);

  const savedCount = dealsWithScore.filter((d) => d.isSavedDeal).length;

  const voltaire = dealsWithScore.find((d) => d.id === "deal_open_voltaire");

  const sortedDeals = [...dealsWithScore].sort((a, b) => {
    const so = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
    if (so !== 0) return so;
    if (a.status === "open") return b.score - a.score;
    return a.companyName.localeCompare(b.companyName);
  });

  const [alertSent, setAlertSent] = useState(false);
  const [query, setQuery] = useState("");
  const [queryResult, setQueryResult] = useState<string | null>(null);
  const [querying, setQuerying] = useState(false);
  const [alertActionId, setAlertActionId] = useState<string | null>(null);
  const [alertVerdict, setAlertVerdict] = useState<string | null>(null);

  async function handleQuery(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setQuerying(true);
    setQueryResult(null);
    try {
      const res = await fetch("/api/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
      });
      const data = await res.json();
      setQueryResult(
        data.recommendation
          ? `Risk ${data.riskScore}/100 — ${data.recommendation}`
          : JSON.stringify(data, null, 2)
      );
    } catch {
      setQueryResult("Query failed. Make sure transcripts are ingested first.");
    }
    setQuerying(false);
  }

  async function handleSendAlert() {
    if (!voltaire) return;
    try {
      const res = await fetch("/api/alert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dealName: voltaire.companyName,
          repName: "Marcus Chen",
          reason: `Risk score ${voltaire.score}/100 — Price Shock + Champion Fade pattern matched. Champion silent. ${formatARR(voltaire.arrAtRisk ?? 0)} ARR at risk.`,
        }),
      });
      const data = await res.json();
      setAlertActionId(data.action_id ?? null);
      setAlertVerdict(data.verdict?.result ?? "proposed");
    } catch {
      setAlertVerdict("error");
    }
    setAlertSent(true);
  }

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="absolute inset-0 grid-bg opacity-50" />

      <div className="relative z-10">
        <Nav />

        <main className="mx-auto max-w-[1400px] space-y-8 px-6 py-10 lg:px-10">
          <div>
            <div className="mb-2 flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.22em] text-smoke-faint">
              <span className="h-px w-5 bg-smoke-faint/50" />
              Pipeline · Live
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-smoke">
              Revenue Memory Dashboard
            </h1>
          </div>

          {voltaire && (
            <VoltaireSpotlight
              deal={voltaire}
              score={voltaireLiveScore ?? voltaire.score}
              onSendAlert={handleSendAlert}
            />
          )}

          {voltaire && voltaireTimeline.length > 0 && (
            <RiskEscalationTimeline
              rows={voltaireTimeline}
              liveScore={voltaireLiveScore ?? voltaire.score}
              companyName={voltaire.companyName}
            />
          )}

          <section className="rounded-2xl border border-soft bg-card/80 p-6 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.9)] backdrop-blur-sm">
            <div className="mb-1 text-[10px] font-medium uppercase tracking-[0.22em] text-smoke-faint">
              Ask the Memory
            </div>
            <form onSubmit={handleQuery} className="flex gap-2">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Why do deals with pricing objections churn? Which companies match this pattern?"
                className="flex-1 rounded-xl border border-soft bg-elev px-4 py-2.5 text-[13px] text-smoke placeholder-smoke-faint/50 outline-none transition focus:border-[var(--neon-dim)] focus:shadow-[0_0_0_3px_rgba(52,255,138,0.1)]"
              />
              <button
                type="submit"
                disabled={querying}
                className="rounded-xl border border-[var(--neon-dim)] bg-neon px-5 py-2.5 text-[12px] font-semibold text-black transition hover:brightness-110 disabled:opacity-50"
              >
                {querying ? "…" : "Ask"}
              </button>
            </form>
            {queryResult && (
              <div className="mt-3 rounded-xl border border-[var(--neon-dim)]/30 bg-[rgba(52,255,138,0.04)] p-4 text-[13px] leading-relaxed text-smoke-dim">
                {queryResult}
              </div>
            )}
            {alertVerdict && (
              <div className="mt-3 text-[11px] text-smoke-faint">
                Last alert verdict: <span className="text-neon">{alertVerdict}</span>
                {alertActionId && <> · action <code>{alertActionId}</code></>}
              </div>
            )}
          </section>

          <section className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            <MetricCard
              label="ARR at Risk"
              value={formatARR(totalARRAtRisk)}
              sub={`${dealsAtRisk} open deal${dealsAtRisk === 1 ? "" : "s"} scoring above 70`}
              tone="danger"
            />
            <MetricCard
              label="Patterns Detected"
              value={String(patterns.length)}
              sub="Loss patterns mined from memory"
              tone="neutral"
            />
            <MetricCard
              label="Deals Saved"
              value={String(savedCount)}
              sub="Closed-won after a DealGhost alert"
              tone="success"
            />
          </section>

          <section className="rounded-2xl border border-soft bg-card/80 p-6 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.9)] backdrop-blur-sm">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <div className="mb-1 text-[10px] font-medium uppercase tracking-[0.22em] text-smoke-faint">
                  Memory Layer
                </div>
                <h2 className="text-[17px] font-semibold tracking-tight text-smoke">
                  Patterns Detected
                </h2>
                <p className="mt-1 text-[13px] text-smoke-dim">
                  Recurring signal clusters mined from your closed-lost deals.
                </p>
              </div>
              <span className="rounded-md border border-soft bg-elev px-2 py-1 font-mono text-[10px] text-smoke-faint">
                {patterns.length} active
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {patterns.map((p) => (
                <article
                  key={p.id}
                  className="rounded-xl border border-soft bg-elev p-5 transition hover:border-[var(--neon-dim)]/40"
                >
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <h3 className="text-[15px] font-semibold tracking-tight text-smoke">
                      {p.name}
                    </h3>
                    <span className="shrink-0 rounded-md border border-[var(--neon-dim)]/40 bg-[rgba(52,255,138,0.06)] px-2 py-1 font-mono text-[11px] font-medium text-neon">
                      {Math.round(p.confidence * 100)}%
                    </span>
                  </div>
                  <p className="text-[13px] leading-relaxed text-smoke-dim">
                    {p.description}
                  </p>
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#101213]">
                    <div
                      className="h-full bg-neon shadow-[0_0_8px_rgba(52,255,138,0.5)]"
                      style={{ width: `${Math.round(p.confidence * 100)}%` }}
                    />
                  </div>
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {p.signalTypes.map((s) => (
                      <span
                        key={s}
                        className="rounded-md border border-soft bg-[#0d0f10] px-2 py-1 text-[10px] uppercase tracking-[0.12em] text-smoke-dim"
                      >
                        {SIGNAL_LABEL[s]}
                      </span>
                    ))}
                  </div>
                  <div className="mt-4 flex items-center justify-between text-[11px] text-smoke-faint">
                    <span>Found in {p.dealsFoundIn} deals</span>
                    <span className="font-mono">{p.id.replace("pattern_", "")}</span>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-soft bg-card/80 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.9)] backdrop-blur-sm">
            <div className="flex items-start justify-between gap-4 border-b border-soft p-6">
              <div>
                <div className="mb-1 text-[10px] font-medium uppercase tracking-[0.22em] text-smoke-faint">
                  All Deals
                </div>
                <h2 className="text-[17px] font-semibold tracking-tight text-smoke">
                  Pipeline
                </h2>
                <p className="mt-1 text-[13px] text-smoke-dim">
                  Open deals first, then won, then lost. Only live risk shown.
                </p>
              </div>
              <span className="rounded-md border border-soft bg-elev px-2 py-1 font-mono text-[10px] text-smoke-faint">
                {sortedDeals.length} deals
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-soft text-[10px] uppercase tracking-[0.18em] text-smoke-faint">
                    <th className="px-6 py-3 font-medium">Company</th>
                    <th className="px-6 py-3 font-medium">Status</th>
                    <th className="px-6 py-3 font-medium">Signals</th>
                    <th className="px-6 py-3 font-medium">Risk / Outcome</th>
                    <th className="px-6 py-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedDeals.map((d) => {
                    const isVoltaire = d.id === "deal_open_voltaire";
                    const showRiskBar = d.status === "open";
                    const color = riskColor(d.score);
                    const atRisk = d.status === "open" && d.score > 70;
                    return (
                      <tr
                        key={d.id}
                        className="border-b border-soft/60 transition hover:bg-elev/60"
                      >
                        <td className="px-6 py-4">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-medium text-smoke">
                                {d.companyName}
                              </span>
                              {atRisk && (
                                <span className="flex items-center gap-1.5 rounded-full border border-red-500/40 bg-red-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-red-300">
                                  <span className="relative flex h-1.5 w-1.5">
                                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
                                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-500" />
                                  </span>
                                  At Risk
                                </span>
                              )}
                              {d.isSavedDeal && (
                                <span className="rounded-full border border-[var(--neon-dim)]/50 bg-[rgba(52,255,138,0.1)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-neon">
                                  ✓ Saved by DealGhost
                                </span>
                              )}
                              {d.hadEarlyWarningResolved && (
                                <span className="rounded-full border border-yellow-400/40 bg-yellow-400/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-yellow-200">
                                  ⚡ Early Warning → Resolved
                                </span>
                              )}
                              {d.piiRedacted && (
                                <span
                                  title="Transcript redacted before Nebius inference"
                                  className="rounded-md border border-soft bg-[#0a0c0d] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-smoke-faint"
                                >
                                  PII Redacted
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 text-[11px] text-smoke-faint">
                              {d.name}
                            </div>
                            {d.savedDealNote && (
                              <div className="mt-1 max-w-md text-[11px] italic text-neon/80">
                                {d.savedDealNote}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={
                              "inline-flex rounded-md border px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.16em] " +
                              STATUS_STYLE[d.status]
                            }
                          >
                            {d.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 font-mono text-smoke-dim">
                          {d.signals.length}
                        </td>
                        <td className="px-6 py-4">
                          {showRiskBar && isVoltaire ? (
                            <div className="flex items-center gap-3">
                              <div className="h-1.5 w-32 overflow-hidden rounded-full bg-[#101213]">
                                <div
                                  className={`h-full ${color.bar}`}
                                  style={{ width: `${d.score}%` }}
                                />
                              </div>
                              <span className={`font-mono text-xs ${color.text}`}>
                                {d.score}
                              </span>
                            </div>
                          ) : d.status === "lost" ? (
                            <span className="inline-flex rounded-md border border-soft bg-[#0a0c0d] px-2 py-1 text-[10px] font-medium uppercase tracking-[0.16em] text-smoke-faint">
                              Closed · Lost
                            </span>
                          ) : d.status === "won" ? (
                            <span className="inline-flex rounded-md border border-[var(--neon-dim)]/40 bg-[rgba(52,255,138,0.06)] px-2 py-1 text-[10px] font-medium uppercase tracking-[0.16em] text-neon">
                              Closed · Won
                            </span>
                          ) : (
                            <span className="font-mono text-xs text-smoke-faint">
                              —
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <Link
                            href={`/deals/${d.id}`}
                            className="inline-block rounded-lg border border-soft bg-elev px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-smoke-dim transition hover:border-[var(--neon-dim)]/50 hover:text-smoke"
                          >
                            View Signals
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </main>

        <Footer />
      </div>

      <Toast
        open={alertSent}
        title="iMessage Alert Sent"
        message="Alert sent to Marcus Chen via iMessage — champion re-engagement recommended."
        variant="success"
        onClose={() => setAlertSent(false)}
      />
    </div>
  );
}

function useCountdown(initialDays: number) {
  const [secs, setSecs] = useState(initialDays * 86400);
  useEffect(() => {
    const i = setInterval(() => setSecs((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(i);
  }, []);
  const d = Math.floor(secs / 86400);
  const h = Math.floor((secs % 86400) / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  return { d, h, m, s };
}

function VoltaireSpotlight({
  deal,
  score,
  onSendAlert,
}: {
  deal: Deal;
  score: number;
  onSendAlert: () => void;
}) {
  const arr = deal.arrAtRisk ?? 0;
  const days = deal.predictedLossInDays ?? 0;
  const silenceSig = deal.signals.find((s) => s.type === "champion_silence");
  const silenceDays = silenceSig
    ? parseInt(silenceSig.description.match(/\d+/)?.[0] ?? "9")
    : 9;
  const { d, h, m, s } = useCountdown(days);

  // Read sessionStorage timestamp from upload page so the badge shows the real
  // moment Twilio fired, not when this component happened to mount.
  const [callPlacedAt, setCallPlacedAt] = useState<Date | null>(null);
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const key = `dealghost:lastCallAt:${deal.companyName.toLowerCase()}`;
      const raw = window.sessionStorage.getItem(key);
      if (raw) {
        const ts = Number(raw);
        if (Number.isFinite(ts)) setCallPlacedAt(new Date(ts));
      }
    } catch {
      // ignore
    }
  }, [deal.companyName]);

  return (
    <section
      className={`relative overflow-hidden rounded-2xl border bg-gradient-to-br from-[rgba(239,68,68,0.08)] via-[rgba(20,12,12,0.6)] to-[rgba(0,0,0,0.6)] p-7 shadow-[0_0_0_1px_rgba(239,68,68,0.18),0_40px_80px_-30px_rgba(239,68,68,0.25)] backdrop-blur-sm ${
        score >= 100
          ? "border-red-500/80 animate-[pulse_1.5s_ease-in-out_infinite] shadow-[0_0_0_2px_rgba(239,68,68,0.45),0_0_40px_-5px_rgba(239,68,68,0.45)]"
          : "border-red-500/30"
      }`}
    >
      <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-red-500/10 blur-3xl" />
      <div className="absolute -left-20 -bottom-20 h-56 w-56 rounded-full bg-red-500/5 blur-3xl" />

      <div className="relative grid grid-cols-1 gap-8 lg:grid-cols-[1fr_auto]">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.24em] text-red-300">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
            </span>
            <span>Critical · At Risk</span>
            {score >= 100 && callPlacedAt && (
              <>
                <span className="inline-flex items-center gap-1 rounded-md border border-red-500/60 bg-red-500/15 px-2 py-0.5 font-mono text-[10px] text-red-200">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-400" />
                  </span>
                  Call Placed
                </span>
                <span className="font-mono text-[10px] text-red-300/80">
                  Alert call placed at{" "}
                  {callPlacedAt.toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </>
            )}
          </div>
          <h2 className="text-3xl font-semibold tracking-tight text-smoke">
            {deal.companyName}
          </h2>
          <p className="mt-1 text-[13px] text-smoke-dim">
            {deal.name} · Score {score}/100 · matches{" "}
            <span className="font-medium text-neon">Price Shock + Champion Fade</span>{" "}
            and <span className="font-medium text-neon">Exec Sponsor Collapse</span>
          </p>

          <div className="mt-5">
            <div className="text-4xl font-semibold tracking-tight text-red-400 sm:text-5xl">
              {formatARR(arr)} ARR at risk
            </div>
            <div className="mt-2 flex items-center gap-3 text-base">
              <span className="text-red-300/90">predicted lost in</span>
              <span
                className={`flex items-baseline gap-1 font-mono font-semibold text-red-400 ${
                  score >= 100 ? "animate-pulse text-red-500" : ""
                }`}
              >
                <Slot value={d} unit="d" />
                <span className="text-red-300/60">:</span>
                <Slot value={h} unit="h" />
                <span className="text-red-300/60">:</span>
                <Slot value={m} unit="m" />
                <span className="text-red-300/60">:</span>
                <Slot value={s} unit="s" />
              </span>
              {score >= 100 && (
                <span className="ml-2 inline-flex items-center gap-1 rounded-md border border-red-500/70 bg-red-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-red-100 animate-pulse">
                  ☎ ALERT CALL PLACED
                </span>
              )}
            </div>
          </div>

          {silenceSig && (
            <div className="mt-5 flex items-center gap-3 rounded-xl border border-soft bg-black/40 px-4 py-3 text-[12px]">
              <span className="rounded-md border border-[var(--neon-dim)]/40 bg-[rgba(52,255,138,0.06)] px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-neon">
                Auto · Deterministic
              </span>
              <span className="text-smoke">{silenceSig.description}</span>
            </div>
          )}

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <ImpactStat label="Signals fired" value={String(deal.signals.length)} />
            <ImpactStat
              label="AI signals"
              value={String(deal.signals.filter((s) => s.source === "ai").length)}
            />
            <ImpactStat
              label="Auto signals"
              value={String(deal.signals.filter((s) => s.source === "auto").length)}
            />
            <ImpactStat label="Competitor" value={deal.competitor ?? "—"} />
          </div>
        </div>

        <div className="flex justify-center lg:justify-end">
          <IMessagePreview
            companyName={deal.companyName}
            arrFormatted={formatARR(arr)}
            silenceDays={silenceDays}
            patternName="Price Shock + Champion Fade"
          />
        </div>
      </div>

      <div className="relative mt-6 flex flex-wrap gap-2">
        {deal.signals.map((s) => (
          <span
            key={s.id}
            className={
              "flex items-center gap-1.5 rounded-md border px-2 py-1 text-[10px] uppercase tracking-[0.14em] " +
              (s.severity === "high"
                ? "border-red-500/40 bg-red-500/10 text-red-200"
                : s.severity === "medium"
                  ? "border-yellow-400/40 bg-yellow-400/10 text-yellow-200"
                  : "border-soft bg-elev text-smoke-dim")
            }
          >
            {s.source === "auto" && <span className="text-neon">●</span>}
            {SIGNAL_LABEL[s.type]}
          </span>
        ))}
      </div>

      <div className="relative mt-6 flex flex-wrap gap-3">
        <button
          onClick={onSendAlert}
          className="rounded-lg border border-red-500/50 bg-red-500/10 px-4 py-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-red-200 transition hover:bg-red-500/15"
        >
          Send iMessage Alert
        </button>
        <Link
          href="/playbook"
          className="rounded-lg border border-soft bg-elev px-4 py-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-smoke transition hover:border-[var(--neon-dim)]/50"
        >
          Open Playbook
        </Link>
        <Link
          href={`/deals/${deal.id}`}
          className="rounded-lg border border-soft bg-elev px-4 py-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-smoke-dim transition hover:border-[var(--neon-dim)]/50 hover:text-smoke"
        >
          View Full Breakdown
        </Link>
      </div>
    </section>
  );
}

function Slot({ value, unit }: { value: number; unit: string }) {
  return (
    <span className="tabular-nums">
      {String(value).padStart(2, "0")}
      <span className="ml-0.5 text-[10px] text-red-300/60">{unit}</span>
    </span>
  );
}

function ImpactStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-soft bg-black/30 p-3">
      <div className="text-[10px] uppercase tracking-[0.18em] text-smoke-faint">
        {label}
      </div>
      <div className="mt-1 truncate font-mono text-lg text-smoke">{value}</div>
    </div>
  );
}

function MetricCard({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  tone: "danger" | "neutral" | "success";
}) {
  const accent =
    tone === "danger" ? "text-red-400" : tone === "success" ? "text-neon" : "text-smoke";
  const ring =
    tone === "danger"
      ? "shadow-[0_0_0_1px_rgba(239,68,68,0.12),0_30px_60px_-30px_rgba(0,0,0,0.9)]"
      : tone === "success"
        ? "shadow-[0_0_0_1px_rgba(52,255,138,0.1),0_30px_60px_-30px_rgba(0,0,0,0.9)]"
        : "shadow-[0_0_0_1px_rgba(231,229,224,0.04),0_30px_60px_-30px_rgba(0,0,0,0.9)]";
  return (
    <div
      className={`rounded-2xl border border-soft bg-card/80 p-6 backdrop-blur-sm ${ring}`}
    >
      <div className="flex items-center justify-between">
        <div className="text-[10px] font-medium uppercase tracking-[0.22em] text-smoke-faint">
          {label}
        </div>
        {tone === "danger" ? (
          <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-red-300">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
            </span>
            Alert
          </span>
        ) : tone === "success" ? (
          <span className="text-[10px] uppercase tracking-[0.18em] text-neon">
            Won
          </span>
        ) : (
          <span className="text-[10px] uppercase tracking-[0.18em] text-smoke-faint">
            Mined
          </span>
        )}
      </div>
      <div className={`mt-4 text-4xl font-semibold tracking-tight sm:text-5xl ${accent}`}>
        {value}
      </div>
      <div className="mt-2 text-[12px] text-smoke-dim">{sub}</div>
    </div>
  );
}

function RiskEscalationTimeline({
  rows,
  liveScore,
  companyName,
}: {
  rows: VoltaireTimelineRow[];
  liveScore: number;
  companyName: string;
}) {
  // Render only real DB rows. Mark a row as "live" if its id is not one of
  // the seeded historical calls — that means it was just written by the
  // pipeline and the demo is in its live escalation moment. Before the demo
  // fires there are 3 rows; after analyze there are 4; after auto-reset back
  // to 3. No synthetic pseudo-rows.
  const SEEDED = new Set([
    "risk_voltaire_call_1",
    "risk_voltaire_call_2",
    "risk_voltaire_call_3",
  ]);
  void liveScore;
  const allPoints = rows.map((r, i) => ({
    label: `Call ${i + 1}`,
    sub: SEEDED.has(r.id)
      ? new Date(r.created_at).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
        })
      : "Live",
    score: r.risk_score,
    live: !SEEDED.has(r.id),
  }));

  function toneFor(s: number) {
    if (s >= 90) return { bar: "bg-red-500", text: "text-red-400", ring: "ring-red-500/40" };
    if (s >= 70) return { bar: "bg-orange-400", text: "text-orange-300", ring: "ring-orange-400/30" };
    if (s >= 40) return { bar: "bg-yellow-400", text: "text-yellow-300", ring: "ring-yellow-400/30" };
    return { bar: "bg-neon", text: "text-neon", ring: "ring-neon/30" };
  }

  return (
    <section className="rounded-2xl border border-soft bg-card/80 p-6 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.9)] backdrop-blur-sm">
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <div className="text-[10px] font-medium uppercase tracking-[0.22em] text-smoke-faint">
            Risk Escalation · {companyName}
          </div>
          <h2 className="mt-1 text-[17px] font-semibold tracking-tight text-smoke">
            How this deal got to 100/100
          </h2>
          <p className="mt-1 text-[13px] text-smoke-dim">
            Pattern confidence climbed across {allPoints.length} calls. Live
            analysis at right.
          </p>
        </div>
        {liveScore >= 100 && (
          <span className="inline-flex items-center gap-1 rounded-md border border-red-500/60 bg-red-500/15 px-2 py-0.5 font-mono text-[10px] text-red-200 animate-pulse">
            ☎ ALERT CALL PLACED
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        {allPoints.map((p) => {
          const t = toneFor(p.score);
          return (
            <div
              key={p.label + p.sub}
              className={`relative rounded-xl border bg-elev p-4 transition ${
                p.live && p.score >= 100
                  ? "border-red-500/60 ring-2 ring-red-500/40 animate-pulse"
                  : "border-soft"
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="text-[10px] uppercase tracking-[0.22em] text-smoke-faint">
                  {p.label}
                </div>
                <div className="text-[10px] text-smoke-faint">{p.sub}</div>
              </div>
              <div className={`mt-3 text-3xl font-semibold tabular-nums ${t.text}`}>
                {p.score}
                <span className="text-base text-smoke-faint">/100</span>
              </div>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-black/40">
                <div
                  className={`h-full ${t.bar} transition-[width] duration-1000 ease-out`}
                  style={{ width: `${Math.max(2, p.score)}%` }}
                />
              </div>
              {p.live && (
                <div className="mt-2 text-[11px] font-mono text-smoke-dim">
                  ← Memory matched · pattern fire
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
