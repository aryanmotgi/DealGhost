import Link from "next/link";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";

interface Play {
  id: string;
  trigger: string;
  patternRef: string;
  steps: string[];
  outcome: string;
  evidence: string;
}

const PLAYS: Play[] = [
  {
    id: "play_1",
    trigger: "Pricing objection + champion silence (5+ days)",
    patternRef: "Price Shock + Champion Fade",
    steps: [
      "Stop sending pricing follow-ups. Switch to value-anchored outreach.",
      "Escalate to VP-level outreach within 24 hours — rep cannot save this alone.",
      "Restructure the offer with success-based pricing or a 90-day proof-of-value.",
      "Ask the champion one direct question: 'is there an internal blocker I can help you solve?'",
    ],
    outcome: "Re-engages champion in 41% of cases (n=12 historical losses).",
    evidence: "Coastal Harbor Systems · saved day 34",
  },
  {
    id: "play_2",
    trigger: "Champion present but no exec sponsor by call 2",
    patternRef: "Exec Sponsor Collapse",
    steps: [
      "Surface ROI translated into your champion's KPI (not yours).",
      "Offer to author a one-page exec brief the champion forwards internally.",
      "Propose a 20-minute exec-only call positioned as 'category brief,' not vendor pitch.",
      "If exec declines twice, mark deal as structurally blocked and de-prioritize.",
    ],
    outcome: "Brings exec to the table in 28% of cases (n=14 historical).",
    evidence: "Riverline Health · won when CRO joined call 1",
  },
  {
    id: "play_3",
    trigger: "Competitor named favorably by champion or exec",
    patternRef: "Incumbent Competitor Gravity",
    steps: [
      "Do NOT counter-pitch. Ask 'what specifically about [competitor] resonates?'",
      "Map their answer to your unique wedge — predictive, memory, behavior, not features.",
      "Send a one-pager comparing on the wedge axis only, not feature parity.",
      "If competitor is the incumbent, position as a complementary layer not a replacement.",
    ],
    outcome: "Reframes the eval in 33% of cases. Lost otherwise.",
    evidence: "Granite & Sons · lost on Gong incumbency",
  },
  {
    id: "play_4",
    trigger: "Sentiment shift cold mid-cycle without obvious cause",
    patternRef: "Cross-pattern signal",
    steps: [
      "Treat as silent disqualification. Ask the champion directly: 'what changed?'",
      "Check for organizational events (budget freeze, layoffs, leadership change).",
      "Offer a graceful pause with a clear re-engagement trigger ('when X happens, call me').",
      "Do not push for next steps when the answer is structural, not vendor-related.",
    ],
    outcome: "Preserves relationship for re-open in the next half.",
    evidence: "Northwind Telemetry · pause now → re-open Q3",
  },
];

export default function PlaybookPage() {
  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="absolute inset-0 grid-bg opacity-50" />

      <div className="relative z-10">
        <Nav />

        <main className="mx-auto max-w-[1100px] space-y-8 px-6 py-10 lg:px-10">
          <div>
            <div className="mb-2 flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.22em] text-smoke-faint">
              <span className="h-px w-5 bg-smoke-faint/50" />
              Action Layer
            </div>
            <h1 className="text-3xl font-semibold tracking-tight text-smoke">
              The Playbook
            </h1>
            <p className="mt-2 max-w-2xl text-[14px] text-smoke-dim">
              When DealGhost fires a signal, this is what the rep does next. Each play is
              tuned against a specific historical pattern in your revenue memory.
            </p>
          </div>

          <ul className="space-y-5">
            {PLAYS.map((p, i) => (
              <li
                key={p.id}
                className="rounded-2xl border border-soft bg-card/80 p-6 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.9)] backdrop-blur-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="mb-1 flex items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-smoke-faint">
                      <span className="font-mono">Play {String(i + 1).padStart(2, "0")}</span>
                      <span>·</span>
                      <span>Trigger</span>
                    </div>
                    <h2 className="text-[18px] font-semibold tracking-tight text-smoke">
                      {p.trigger}
                    </h2>
                    <div className="mt-1 text-[11px] text-smoke-faint">
                      Pattern reference:{" "}
                      <span className="text-neon">{p.patternRef}</span>
                    </div>
                  </div>
                  <Link
                    href="/dashboard"
                    className="rounded-lg border border-soft bg-elev px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-smoke-dim transition hover:border-[var(--neon-dim)]/50 hover:text-smoke"
                  >
                    See matched deals
                  </Link>
                </div>

                <ol className="mt-5 space-y-2">
                  {p.steps.map((s, idx) => (
                    <li key={idx} className="flex gap-3 text-[14px] text-smoke">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[var(--neon-dim)]/40 bg-[rgba(52,255,138,0.06)] font-mono text-[10px] text-neon">
                        {idx + 1}
                      </span>
                      <span className="text-smoke-dim">{s}</span>
                    </li>
                  ))}
                </ol>

                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-[var(--neon-dim)]/30 bg-[rgba(52,255,138,0.04)] p-3">
                    <div className="text-[10px] uppercase tracking-[0.18em] text-neon">
                      Outcome
                    </div>
                    <div className="mt-1 text-[13px] text-smoke">{p.outcome}</div>
                  </div>
                  <div className="rounded-xl border border-soft bg-elev p-3">
                    <div className="text-[10px] uppercase tracking-[0.18em] text-smoke-faint">
                      Evidence
                    </div>
                    <div className="mt-1 text-[13px] text-smoke">{p.evidence}</div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </main>

        <Footer />
      </div>
    </div>
  );
}
