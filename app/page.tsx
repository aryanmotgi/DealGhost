"use client";

import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";
import type { DealStatus } from "@/types";
import { transcripts } from "@/lib/transcripts";

const VOLTAIRE_BODY =
  transcripts.find((t) => t.id === "tx_open_voltaire")?.body ?? "";

const LOG_LINES = [
  "→ Transcript received · 4,217 tokens",
  "→ PII redaction pass complete · 12 entities scrubbed",
  "→ Sending to Nebius (Llama-3.1-70B) for signal extraction...",
  "→ Extracting signals in parallel · 6 workers",
  "→ 5 AI signals identified · severity scored",
  "→ Computing behavioral signals (silence, follow-up gap)...",
  "→ +1 auto signal: champion_silence (9d)",
  "→ Encoding memory fingerprint via Nebius embeddings...",
  "→ Storing 6 signal vectors to Butterbase RAG...",
  "→ Running cosine match against 9-deal memory...",
  "→ 2 patterns matched: Price Shock + Champion Fade (94%)",
  "→ Risk score: 100/100 · $2.4M ARR at risk",
  "→ Risk threshold exceeded — 100/100...",
  "→ Pattern matched: Price Shock + Champion Fade...",
  "→ Twilio: placing urgent call to sales manager...",
  "→ Call connected. Alert delivered.",
  "→ Photon Spectrum → iMessage dispatched to rep.",
];

const LINE_DELAY_MS = 600;

export default function HomeWrapper() {
  return (
    <Suspense fallback={null}>
      <Home />
    </Suspense>
  );
}

function Home() {
  const [transcript, setTranscript] = useState(VOLTAIRE_BODY);
  const [dealName, setDealName] = useState("Q3 Enterprise Expansion");
  const [companyName, setCompanyName] = useState("Voltaire Robotics");
  const [status, setStatus] = useState<DealStatus>("open");
  const [submitted, setSubmitted] = useState(false);
  const [shownLines, setShownLines] = useState<string[]>([]);
  const [liveResult, setLiveResult] = useState<{
    risk: number;
    arrAtRisk?: number;
    company: string;
    nebius: string;
    butterbase: string;
    kuzu: string;
  } | null>(null);
  const logEndRef = useRef<HTMLDivElement | null>(null);

  // mock animated log — runs in both modes; real log lines append in live mode
  useEffect(() => {
    if (!submitted) return;
    if (shownLines.length >= LOG_LINES.length) return;
    const t = setTimeout(() => {
      setShownLines((prev) => [...prev, LOG_LINES[prev.length]]);
    }, LINE_DELAY_MS);
    return () => clearTimeout(t);
  }, [submitted, shownLines]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [shownLines]);

  const appendLog = (line: string) =>
    setShownLines((prev) => [...prev, line]);

  const runLivePipeline = async () => {
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript,
          dealName,
          companyName,
          status,
          stream: true,
        }),
      });
      if (!res.body) throw new Error("no body");
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const msg = JSON.parse(line);
            if (msg.kind === "progress") {
              appendLog(`▸ ${msg.event.step}${msg.event.detail ? " · " + msg.event.detail : ""}`);
            } else if (msg.kind === "result") {
              const r = msg.result;
              setLiveResult({
                risk: r.riskAssessment.riskScore,
                arrAtRisk: r.deal.arrAtRisk,
                company: r.deal.companyName,
                nebius: r.source.nebius,
                butterbase: r.source.butterbase,
                kuzu: r.source.kuzu,
              });
              // Stash CALL PLACED timestamp so dashboard shows real call time
              if (typeof window !== "undefined" && r.twilioCallSid) {
                try {
                  window.sessionStorage.setItem(
                    `dealghost:lastCallAt:${(r.deal.companyName ?? "").toLowerCase()}`,
                    String(Date.now())
                  );
                } catch {
                  // ignore storage failures
                }
              }
              appendLog(`✓ pipeline complete · risk ${r.riskAssessment.riskScore}/100`);
            } else if (msg.kind === "error") {
              appendLog(`⚠ pipeline error · ${msg.message} · falling back to mock`);
            }
          } catch {
            // ignore parse errors mid-buffer
          }
        }
      }
    } catch (err) {
      appendLog(`⚠ live pipeline unavailable · ${(err as Error).message}`);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    console.log("Transcript submission:", { dealName, companyName, status, transcript });
    setShownLines([]);
    setLiveResult(null);
    setSubmitted(true);
    runLivePipeline();
  };

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="absolute inset-0 grid-bg opacity-50" />

      <div className="relative z-10">
        <Nav />

        <main className="mx-auto grid max-w-[1400px] grid-cols-1 gap-6 px-6 py-8 lg:grid-cols-[1.05fr_1fr] lg:px-10 lg:py-10">
          <section className="rounded-2xl border border-soft bg-card/80 p-7 shadow-[0_0_0_1px_rgba(231,229,224,0.02),0_30px_60px_-30px_rgba(0,0,0,0.9)] backdrop-blur-sm">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <div className="mb-2 flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.22em] text-smoke-faint">
                  <span className="h-px w-5 bg-smoke-faint/50" />
                  Step 01 · Ingest
                </div>
                <h3 className="text-[17px] font-semibold tracking-tight text-smoke">
                  Upload Transcript
                </h3>
                <p className="mt-1 text-[13px] text-smoke-dim">
                  Paste a raw call transcript. DealGhost handles the rest.
                </p>
              </div>
              <span className="shrink-0 rounded-md border border-soft bg-elev px-2 py-1 font-mono text-[10px] text-smoke-faint">
                .txt · .vtt
              </span>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="mb-2 block text-[10px] font-medium uppercase tracking-[0.2em] text-smoke-faint">
                  Transcript
                </label>
                <textarea
                  value={transcript}
                  onChange={(e) => setTranscript(e.target.value)}
                  rows={14}
                  required
                  placeholder="[00:00] Rep: Thanks for hopping on, Sarah.&#10;[00:14] Sarah: Sure, but I'll be honest — the price came in higher than we modeled..."
                  className="w-full resize-none rounded-xl border border-soft bg-elev px-4 py-3 font-mono text-[13px] leading-relaxed text-smoke placeholder-smoke-faint/60 outline-none transition focus:border-[var(--neon-dim)] focus:shadow-[0_0_0_3px_rgba(52,255,138,0.12)]"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-[10px] font-medium uppercase tracking-[0.2em] text-smoke-faint">
                    Deal Name
                  </label>
                  <input
                    value={dealName}
                    onChange={(e) => setDealName(e.target.value)}
                    required
                    placeholder="Q3 Enterprise Expansion"
                    className="w-full rounded-xl border border-soft bg-elev px-4 py-2.5 text-sm text-smoke placeholder-smoke-faint/60 outline-none transition focus:border-[var(--neon-dim)] focus:shadow-[0_0_0_3px_rgba(52,255,138,0.12)]"
                  />
                </div>
                <div>
                  <label className="mb-2 block text-[10px] font-medium uppercase tracking-[0.2em] text-smoke-faint">
                    Company
                  </label>
                  <input
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    required
                    placeholder="Voltaire Robotics"
                    className="w-full rounded-xl border border-soft bg-elev px-4 py-2.5 text-sm text-smoke placeholder-smoke-faint/60 outline-none transition focus:border-[var(--neon-dim)] focus:shadow-[0_0_0_3px_rgba(52,255,138,0.12)]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-[10px] font-medium uppercase tracking-[0.2em] text-smoke-faint">
                  Status
                </label>
                <div className="grid grid-cols-3 gap-2 rounded-xl border border-soft bg-elev p-1">
                  {(["open", "won", "lost"] as DealStatus[]).map((opt) => {
                    const active = status === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setStatus(opt)}
                        className={
                          "rounded-lg px-3 py-2 text-xs font-medium uppercase tracking-[0.18em] transition " +
                          (active
                            ? "bg-neon text-black shadow-[0_0_24px_-6px_rgba(52,255,138,0.7)]"
                            : "text-smoke-dim hover:text-smoke")
                        }
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                className="group relative w-full overflow-hidden rounded-xl border border-[var(--neon-dim)] bg-neon px-4 py-3 text-sm font-semibold tracking-wide text-black transition hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-[var(--neon)]/40"
              >
                <span className="relative z-10 flex items-center justify-center gap-2">
                  Analyze Transcript
                  <span aria-hidden>→</span>
                </span>
              </button>

              <Link
                href="/dashboard"
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-soft bg-transparent px-4 py-3 text-sm font-medium tracking-wide text-smoke-dim transition hover:border-[var(--neon-dim)]/60 hover:text-smoke focus:outline-none focus:ring-2 focus:ring-[var(--neon)]/30"
              >
                View Dashboard
                <span aria-hidden>→</span>
              </Link>

              {submitted && (
                <div className="flex items-center gap-3 rounded-xl border border-[var(--neon-dim)]/50 bg-[rgba(52,255,138,0.06)] px-4 py-3 text-sm text-smoke">
                  <span className="block h-2 w-2 rounded-full bg-neon pulse-neon" />
                  <span>
                    Transcript received —{" "}
                    <span className="text-neon">analyzing signals...</span>
                  </span>
                </div>
              )}
            </form>
          </section>

          <section className="overflow-hidden rounded-2xl border border-soft bg-[#020303] shadow-[0_0_0_1px_rgba(52,255,138,0.04),0_30px_60px_-30px_rgba(0,0,0,0.9)]">
            <div className="flex items-center justify-between border-b border-soft px-4 py-3">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#3a3a3a]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#3a3a3a]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#3a3a3a]" />
              </div>
              <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-smoke-faint">
                dealghost.engine ~ backend log
              </span>
              <span className="flex items-center gap-1.5 font-mono text-[10px] text-neon">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-neon" />
                LIVE
              </span>
            </div>

            <div className="h-[640px] overflow-y-auto px-5 py-5 font-mono text-[13px] leading-[1.7]">
              {!submitted && (
                <div className="text-smoke-faint">
                  <span className="text-neon">$</span>{" "}
                  <span className="text-smoke-dim">
                    awaiting transcript ingest
                  </span>
                  <span className="caret" />
                  <div className="mt-6 space-y-1 text-[11px] text-smoke-faint/70">
                    <div>{"// pipeline ready"}</div>
                    <div>{"// 9 historical deals · 3 patterns loaded"}</div>
                    <div>{"// nebius · butterbase · photon → connected"}</div>
                  </div>
                </div>
              )}

              {shownLines.map((line, i) => (
                <div
                  key={i}
                  className="flex gap-3"
                  style={{ animation: "fadeIn 220ms ease-out both" }}
                >
                  <span className="shrink-0 text-smoke-faint/60">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="text-neon">{line}</span>
                </div>
              ))}

              {submitted && shownLines.length < LOG_LINES.length && (
                <div className="mt-1 flex gap-3 text-neon">
                  <span className="shrink-0 text-smoke-faint/60">
                    {String(shownLines.length + 1).padStart(2, "0")}
                  </span>
                  <span className="caret" />
                </div>
              )}

              {submitted && shownLines.length === LOG_LINES.length && (
                <div className="mt-5 border-t border-soft pt-4">
                  <div className="flex items-center gap-2 text-neon">
                    <span>✓</span>
                    <span className="tracking-wide">pipeline complete</span>
                  </div>
                  {liveResult && (
                    <div className="mt-3 rounded-lg border border-[var(--neon-dim)]/30 bg-[rgba(52,255,138,0.05)] p-3 text-[12px] text-smoke">
                      <div className="text-neon">
                        risk {liveResult.risk}/100 · {liveResult.company}
                      </div>
                      <div className="mt-1 text-smoke-faint">
                        nebius:{liveResult.nebius} · butterbase:{liveResult.butterbase} · kuzu:{liveResult.kuzu}
                      </div>
                      {liveResult.arrAtRisk && (
                        <div className="text-red-300/90">
                          ${(liveResult.arrAtRisk / 1_000_000).toFixed(1)}M ARR at risk
                        </div>
                      )}
                    </div>
                  )}
                  <div className="mt-2 text-[11px] text-smoke-faint">
                    awaiting next transcript
                    <span className="caret" />
                  </div>
                </div>
              )}

              <div ref={logEndRef} />
            </div>
          </section>
        </main>

        <div className="fixed bottom-4 right-4 z-30 rounded-full border border-[var(--neon-dim)]/50 bg-[rgba(52,255,138,0.1)] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-neon backdrop-blur">
          ● Live Pipeline
        </div>

        <Footer />
      </div>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(2px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
