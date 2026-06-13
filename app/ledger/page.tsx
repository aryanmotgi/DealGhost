"use client";

import { useEffect, useState } from "react";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";

interface LedgerAction {
  action_id: string;
  capability: string;
  status: string;
  verdict?: { result: string; reason?: string };
  requires_approval: boolean;
  payload?: Record<string, unknown>;
  created_at: string;
  source_app_id?: string;
}

function capabilityLabel(cap: string) {
  return cap.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function verdictStyle(verdict: string) {
  if (verdict?.includes("auto_approved")) return "text-neon border-[var(--neon-dim)]/40 bg-[rgba(52,255,138,0.06)]";
  if (verdict?.includes("approved")) return "text-neon border-[var(--neon-dim)]/40 bg-[rgba(52,255,138,0.06)]";
  if (verdict?.includes("pending") || verdict?.includes("requires")) return "text-yellow-300 border-yellow-400/40 bg-yellow-400/10";
  if (verdict?.includes("rejected")) return "text-red-300 border-red-500/30 bg-red-500/10";
  return "text-smoke-dim border-soft bg-elev";
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export default function LedgerPage() {
  const [actions, setActions] = useState<LedgerAction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/ledger")
      .then((r) => r.json())
      .then((data) => {
        setActions(data.actions ?? []);
        setLoading(false);
      })
      .catch((e) => {
        setError(e.message);
        setLoading(false);
      });
  }, []);

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="absolute inset-0 grid-bg opacity-50" />
      <div className="relative z-10">
        <Nav />
        <main className="mx-auto max-w-[1400px] space-y-8 px-6 py-10 lg:px-10">
          <div>
            <div className="mb-2 flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.22em] text-smoke-faint">
              <span className="h-px w-5 bg-smoke-faint/50" />
              Substrate · Action Ledger
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-smoke">
              Agent Action Ledger
            </h1>
            <p className="mt-1 text-[13px] text-smoke-dim">
              Every action DealGhost proposed autonomously — without being asked.
            </p>
          </div>

          {loading && (
            <div className="flex items-center gap-3 text-[13px] text-smoke-dim">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-neon" />
              Loading ledger…
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-5 text-[13px] text-red-300">
              <span className="font-semibold">Substrate not connected:</span> {error}
              <p className="mt-2 text-smoke-faint">
                Provision substrate at butterbase.ai then call{" "}
                <code className="rounded bg-black/40 px-1 py-0.5 font-mono text-[11px]">
                  GET /api/substrate/setup
                </code>{" "}
                once to register the attention rule.
              </p>
            </div>
          )}

          {!loading && !error && actions.length === 0 && (
            <div className="rounded-xl border border-soft bg-card/80 p-10 text-center text-[13px] text-smoke-dim">
              No actions in the ledger yet.
              <br />
              Run a transcript extraction to seed the agent pipeline.
            </div>
          )}

          {actions.length > 0 && (
            <section className="rounded-2xl border border-soft bg-card/80 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.9)] backdrop-blur-sm">
              <div className="flex items-center justify-between border-b border-soft px-6 py-4">
                <div>
                  <h2 className="text-[15px] font-semibold tracking-tight text-smoke">
                    All Proposed Actions
                  </h2>
                  <p className="mt-0.5 text-[12px] text-smoke-faint">
                    Ordered newest first · {actions.length} total
                  </p>
                </div>
                <span className="rounded-md border border-soft bg-elev px-2 py-1 font-mono text-[10px] text-smoke-faint">
                  {actions.filter((a) => a.status === "approved" || a.verdict?.result?.includes("auto_approved")).length} auto-approved
                </span>
              </div>

              <div className="divide-y divide-soft/60">
                {actions.map((action) => {
                  const verdictStr = action.verdict?.result ?? action.status ?? "unknown";
                  const dealTag = (action.payload?.tags as string[] | undefined)?.find((t) =>
                    t.startsWith("deal:")
                  );
                  const title =
                    (action.payload?.title as string) ||
                    (action.payload?.content as string)?.slice(0, 80) ||
                    capabilityLabel(action.capability);

                  return (
                    <div
                      key={action.action_id}
                      className="grid grid-cols-1 gap-3 px-6 py-5 transition hover:bg-elev/40 lg:grid-cols-[1fr_auto]"
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md border border-soft bg-[#0d0f10] px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-smoke-faint">
                            {capabilityLabel(action.capability)}
                          </span>
                          {dealTag && (
                            <span className="rounded-md border border-soft bg-elev px-2 py-0.5 text-[10px] text-smoke-dim">
                              {dealTag.replace("deal:", "")}
                            </span>
                          )}
                        </div>
                        <p className="text-[14px] font-medium text-smoke">{title}</p>
                        {action.payload?.rationale && (
                          <p className="text-[12px] text-smoke-faint">
                            {action.payload.rationale as string}
                          </p>
                        )}
                        <p className="font-mono text-[10px] text-smoke-faint/50">
                          {action.action_id}
                        </p>
                      </div>

                      <div className="flex flex-col items-start gap-2 lg:items-end">
                        <span
                          className={`rounded-md border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] ${verdictStyle(verdictStr)}`}
                        >
                          {verdictStr.replace(/_/g, " ")}
                        </span>
                        <span className="text-[11px] text-smoke-faint">
                          {timeAgo(action.created_at)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </main>
        <Footer />
      </div>
    </div>
  );
}
