"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function ActionButtons({ actionId }: { actionId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function call(op: "approve" | "reject") {
    setBusy(op);
    setErr(null);
    try {
      const reason =
        op === "reject"
          ? window.prompt("Reason for rejection?") ?? "rejected via inbox"
          : undefined;
      const res = await fetch(`/api/substrate/${actionId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op, reason }),
      });
      if (!res.ok) {
        const t = await res.text();
        throw new Error(t);
      }
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex gap-2">
        <button
          onClick={() => call("approve")}
          disabled={busy !== null}
          className="rounded-md border border-[var(--neon-dim)]/60 bg-[rgba(52,255,138,0.08)] px-3 py-1 text-[11px] uppercase tracking-[0.16em] text-neon transition hover:bg-[rgba(52,255,138,0.16)] disabled:opacity-50"
        >
          {busy === "approve" ? "…" : "Approve"}
        </button>
        <button
          onClick={() => call("reject")}
          disabled={busy !== null}
          className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-1 text-[11px] uppercase tracking-[0.16em] text-red-300 transition hover:bg-red-500/20 disabled:opacity-50"
        >
          {busy === "reject" ? "…" : "Reject"}
        </button>
      </div>
      {err && <div className="text-[10px] text-red-400">{err}</div>}
    </div>
  );
}
