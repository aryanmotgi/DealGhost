"use client";

import { useEffect, useState } from "react";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";

interface Action {
  id: string;
  capability: string;
  status: string;
  verdict?: string;
  payload?: Record<string, unknown>;
  created_at: string;
  requires_approval?: boolean;
}

function capLabel(cap: string) {
  return cap.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function verdictChip(verdict: string, status: string) {
  const v = verdict ?? status;
  if (v?.includes("auto_approved") || status === "executed")
    return "border-[var(--neon-dim)]/40 bg-[rgba(52,255,138,0.06)] text-neon";
  if (v?.includes("pending") || status === "pending")
    return "border-yellow-400/40 bg-yellow-400/10 text-yellow-300";
  if (v?.includes("rejected") || status === "rejected")
    return "border-red-500/30 bg-red-500/10 text-red-300";
  return "border-soft bg-elev text-smoke-dim";
}

function timeAgo(iso: string) {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export default function ActionsPage() {
  const [actions, setActions] = useState<Action[]>([]);
  const [loading, setLoading] = useState(true);
  const [approving, setApproving] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/ledger");
    const data = await res.json();
    setActions(data.actions ?? []);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function approve(id: string) {
    setApproving(id);
    await fetch("/api/substrate/action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "approve", action_id: id }),
    });
    await load();
    setApproving(null);
  }

  async function reject(id: string) {
    setApproving(id);
    await fetch("/api/substrate/action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reject", action_id: id, reason: "Rejected via Action Inbox" }),
    });
    await load();
    setApproving(null);
  }

  const pending = actions.filter((a) => a.status === "pending" || a.verdict?.includes("requires"));
  const resolved = actions.filter((a) => a.status !== "pending" && !a.verdict?.includes("requires"));

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="absolute inset-0 grid-bg opacity-50" />
      <div className="relative z-10">
        <Nav />
        <main className="mx-auto max-w-[1400px] space-y-8 px-6 py-10 lg:px-10">
          <div>
            <div className="mb-2 flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.22em] text-smoke-faint">
              <span className="h-px w-5 bg-smoke-faint/50" />
              Agent · Action Inbox
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-smoke">Action Inbox</h1>
            <p className="mt-1 text-[13px] text-smoke-dim">
              Every action DealGhost proposed autonomously. Approve or reject pending actions.
            </p>
          </div>

          {loading && (
            <div className="flex items-center gap-3 text-[13px] text-smoke-dim">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-neon" />
              Loading actions…
            </div>
          )}

          {pending.length > 0 && (
            <section className="rounded-2xl border border-yellow-400/30 bg-yellow-400/5 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.9)] backdrop-blur-sm">
              <div className="flex items-center justify-between border-b border-yellow-400/20 px-6 py-4">
                <h2 className="text-[15px] font-semibold text-smoke">Pending Approval</h2>
                <span className="rounded-full border border-yellow-400/40 bg-yellow-400/10 px-2.5 py-1 font-mono text-[10px] text-yellow-300">
                  {pending.length} waiting
                </span>
              </div>
              <div className="divide-y divide-yellow-400/10">
                {pending.map((a) => (
                  <ActionRow
                    key={a.id}
                    action={a}
                    onApprove={() => approve(a.id)}
                    onReject={() => reject(a.id)}
                    loading={approving === a.id}
                    showButtons
                  />
                ))}
              </div>
            </section>
          )}

          {resolved.length > 0 && (
            <section className="rounded-2xl border border-soft bg-card/80 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.9)] backdrop-blur-sm">
              <div className="flex items-center justify-between border-b border-soft px-6 py-4">
                <h2 className="text-[15px] font-semibold text-smoke">Resolved Actions</h2>
                <span className="rounded-md border border-soft bg-elev px-2 py-1 font-mono text-[10px] text-smoke-faint">
                  {resolved.length} total
                </span>
              </div>
              <div className="divide-y divide-soft/60">
                {resolved.map((a) => (
                  <ActionRow key={a.id} action={a} showButtons={false} />
                ))}
              </div>
            </section>
          )}

          {!loading && actions.length === 0 && (
            <div className="rounded-xl border border-soft bg-card/80 p-10 text-center text-[13px] text-smoke-dim">
              No actions yet. Run a CRM update to seed the agent pipeline.
            </div>
          )}
        </main>
        <Footer />
      </div>
    </div>
  );
}

function ActionRow({
  action,
  onApprove,
  onReject,
  loading,
  showButtons,
}: {
  action: Action;
  onApprove?: () => void;
  onReject?: () => void;
  loading?: boolean;
  showButtons: boolean;
}) {
  const verdictStr = action.verdict ?? action.status ?? "unknown";
  const dealTag = (action.payload?.tags as string[] | undefined)?.find((t) => t.startsWith("deal:"));
  const title = (action.payload?.title as string) || capLabel(action.capability);

  return (
    <div className="grid grid-cols-1 gap-4 px-6 py-5 transition hover:bg-elev/30 lg:grid-cols-[1fr_auto]">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md border border-soft bg-[#0d0f10] px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-smoke-faint">
            {capLabel(action.capability)}
          </span>
          {dealTag && (
            <span className="rounded-md border border-soft bg-elev px-2 py-0.5 text-[10px] text-smoke-dim">
              {dealTag.replace("deal:", "")}
            </span>
          )}
          <span className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] ${verdictChip(verdictStr, action.status)}`}>
            {verdictStr.replace(/_/g, " ")}
          </span>
        </div>
        <p className="text-[14px] font-medium text-smoke">{title}</p>
        {(action.payload?.description || action.payload?.rationale) ? (
          <p className="text-[12px] text-smoke-faint">
            {String(action.payload.description ?? action.payload.rationale ?? "")}
          </p>
        ) : null}
        <p className="font-mono text-[10px] text-smoke-faint/40">{action.id} · {timeAgo(action.created_at)}</p>
      </div>

      {showButtons && (
        <div className="flex items-center gap-2">
          <button
            onClick={onApprove}
            disabled={loading}
            className="rounded-lg border border-[var(--neon-dim)]/50 bg-[rgba(52,255,138,0.08)] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-neon transition hover:bg-[rgba(52,255,138,0.15)] disabled:opacity-40"
          >
            {loading ? "…" : "Approve"}
          </button>
          <button
            onClick={onReject}
            disabled={loading}
            className="rounded-lg border border-red-500/30 bg-red-500/8 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-red-300 transition hover:bg-red-500/15 disabled:opacity-40"
          >
            {loading ? "…" : "Reject"}
          </button>
        </div>
      )}
    </div>
  );
}
