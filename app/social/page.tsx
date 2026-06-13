"use client";

import { useState } from "react";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";

const POSTS = [
  {
    id: 1,
    platform: "twitter",
    handle: "@sarahmckinley_ops",
    avatar: "SM",
    time: "2m ago",
    text: "Anyone else feel like their CRM is basically a graveyard of deals that died without warning? Just lost another $300K deal I had no idea was at risk 😩 #salestech #CRM",
    sentiment: "negative",
    signals: ["churn_risk", "competitor_gap"],
    likes: 47,
    replies: 12,
  },
  {
    id: 2,
    platform: "twitter",
    handle: "@revenue_nerd",
    avatar: "RN",
    time: "8m ago",
    text: "Hot take: most sales teams are flying blind on deal risk. Your champion going quiet for 2 weeks is a 5-alarm fire, not a 'slow week.' Who's building tools that actually catch this?",
    sentiment: "negative",
    signals: ["champion_silence"],
    likes: 203,
    replies: 31,
  },
  {
    id: 3,
    platform: "instagram",
    handle: "@techsaleslife",
    avatar: "TL",
    time: "14m ago",
    text: "POV: You find out your $500K deal had 4 pricing objections in the last call and nobody flagged it. Revenue intelligence isn't optional anymore. 📉",
    sentiment: "negative",
    signals: ["pricing_objection"],
    likes: 891,
    replies: 44,
  },
  {
    id: 4,
    platform: "twitter",
    handle: "@vpsales_marcus",
    avatar: "VM",
    time: "22m ago",
    text: "Just ran our Q2 post-mortem. 67% of our lost deals had 3+ warning signs visible in the call transcripts. We just weren't looking. That changes now.",
    sentiment: "neutral",
    signals: ["churn_signals", "signal_extraction"],
    likes: 156,
    replies: 28,
  },
  {
    id: 5,
    platform: "instagram",
    handle: "@startupfounder_real",
    avatar: "SF",
    time: "35m ago",
    text: "The best sales tools don't just record what happened — they tell you what's going to happen. Pattern matching from past losses to current deals is where the real alpha is. 🎯",
    sentiment: "positive",
    signals: ["pattern_match"],
    likes: 1204,
    replies: 67,
  },
  {
    id: 6,
    platform: "twitter",
    handle: "@dealdesk_pro",
    avatar: "DD",
    time: "41m ago",
    text: "Competitor mentioned in 3 calls this week. We have zero visibility into what our reps are saying back. This is a solvable problem and someone needs to solve it yesterday.",
    sentiment: "negative",
    signals: ["competitor_mentioned"],
    likes: 88,
    replies: 19,
  },
  {
    id: 7,
    platform: "twitter",
    handle: "@revenueops_kelly",
    avatar: "RK",
    time: "58m ago",
    text: "Just saw a demo of DealGhost. The autonomous re-engagement trigger is wild — it detected champion silence at minute 18 and fired an alert before the rep even noticed the deal was stalling. 👀",
    sentiment: "positive",
    signals: ["dealghost_mention"],
    likes: 334,
    replies: 52,
  },
];

const SIGNAL_LABEL: Record<string, string> = {
  churn_risk: "Churn Risk",
  champion_silence: "Champion Silence",
  pricing_objection: "Pricing Objection",
  competitor_mentioned: "Competitor Intel",
  churn_signals: "Signal Pattern",
  signal_extraction: "Signal Extraction",
  pattern_match: "Pattern Match",
  dealghost_mention: "DealGhost Mention",
  competitor_gap: "Competitor Gap",
};

const SENTIMENT_STYLE: Record<string, string> = {
  positive: "text-neon border-[var(--neon-dim)]/40 bg-[rgba(52,255,138,0.06)]",
  neutral: "text-yellow-300 border-yellow-400/40 bg-yellow-400/10",
  negative: "text-red-300 border-red-500/30 bg-red-500/10",
};

export default function SocialPage() {
  const [filter, setFilter] = useState<"all" | "positive" | "negative" | "neutral">("all");
  const [platform, setPlatform] = useState<"all" | "twitter" | "instagram">("all");

  const filtered = POSTS.filter(
    (p) =>
      (filter === "all" || p.sentiment === filter) &&
      (platform === "all" || p.platform === platform)
  );

  const negCount = POSTS.filter((p) => p.sentiment === "negative").length;
  const posCount = POSTS.filter((p) => p.sentiment === "positive").length;
  const mentionCount = POSTS.filter((p) => p.signals.includes("dealghost_mention")).length;

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="absolute inset-0 grid-bg opacity-50" />
      <div className="relative z-10">
        <Nav />
        <main className="mx-auto max-w-[1400px] space-y-8 px-6 py-10 lg:px-10">
          <div>
            <div className="mb-2 flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.22em] text-smoke-faint">
              <span className="h-px w-5 bg-smoke-faint/50" />
              Social · Sentiment Feed
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-smoke">Social Signal Feed</h1>
            <p className="mt-1 text-[13px] text-smoke-dim">
              Real-time social mentions analyzed for sales risk signals. Powered by DealGhost sentiment AI.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4">
            {[
              { label: "Pain Signals", value: negCount, tone: "danger" },
              { label: "Positive Signals", value: posCount, tone: "success" },
              { label: "DealGhost Mentions", value: mentionCount, tone: "neutral" },
            ].map((m) => (
              <div key={m.label} className="rounded-2xl border border-soft bg-card/80 p-5 backdrop-blur-sm">
                <div className="text-[10px] font-medium uppercase tracking-[0.2em] text-smoke-faint">{m.label}</div>
                <div className={`mt-3 text-4xl font-semibold ${m.tone === "danger" ? "text-red-400" : m.tone === "success" ? "text-neon" : "text-smoke"}`}>
                  {m.value}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {(["all", "negative", "positive", "neutral"] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`rounded-lg border px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.14em] transition ${filter === f ? "border-[var(--neon-dim)] bg-[rgba(52,255,138,0.1)] text-neon" : "border-soft bg-elev text-smoke-dim hover:text-smoke"}`}
              >
                {f}
              </button>
            ))}
            <div className="mx-2 w-px bg-soft" />
            {(["all", "twitter", "instagram"] as const).map((p) => (
              <button
                key={p}
                onClick={() => setPlatform(p)}
                className={`rounded-lg border px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.14em] transition ${platform === p ? "border-[var(--neon-dim)] bg-[rgba(52,255,138,0.1)] text-neon" : "border-soft bg-elev text-smoke-dim hover:text-smoke"}`}
              >
                {p}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {filtered.map((post) => (
              <article key={post.id} className="rounded-2xl border border-soft bg-card/80 p-5 backdrop-blur-sm transition hover:border-soft/80">
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full border border-soft bg-elev text-[11px] font-semibold text-smoke">
                      {post.avatar}
                    </div>
                    <div>
                      <div className="text-[13px] font-semibold text-smoke">{post.handle}</div>
                      <div className="flex items-center gap-2 text-[10px] text-smoke-faint">
                        <span className="capitalize">{post.platform}</span>
                        <span>·</span>
                        <span>{post.time}</span>
                      </div>
                    </div>
                  </div>
                  <span className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] ${SENTIMENT_STYLE[post.sentiment]}`}>
                    {post.sentiment}
                  </span>
                </div>

                <p className="text-[13px] leading-relaxed text-smoke-dim">{post.text}</p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {post.signals.map((s) => (
                    <span key={s} className="rounded-md border border-soft bg-elev px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] text-smoke-faint">
                      {SIGNAL_LABEL[s] ?? s}
                    </span>
                  ))}
                </div>

                <div className="mt-3 flex items-center gap-4 text-[11px] text-smoke-faint">
                  <span>♥ {post.likes}</span>
                  <span>💬 {post.replies}</span>
                </div>
              </article>
            ))}
          </div>
        </main>
        <Footer />
      </div>
    </div>
  );
}
