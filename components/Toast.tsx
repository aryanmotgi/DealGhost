"use client";

import { useEffect } from "react";

interface Props {
  open: boolean;
  title: string;
  message: string;
  onClose: () => void;
  variant?: "success" | "danger";
  autoCloseMs?: number;
}

export default function Toast({
  open,
  title,
  message,
  onClose,
  variant = "success",
  autoCloseMs = 4000,
}: Props) {
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(onClose, autoCloseMs);
    return () => clearTimeout(t);
  }, [open, autoCloseMs, onClose]);

  if (!open) return null;

  const accent =
    variant === "danger"
      ? "border-red-500/40 bg-[rgba(239,68,68,0.08)]"
      : "border-[var(--neon-dim)]/50 bg-[rgba(52,255,138,0.08)]";
  const dot = variant === "danger" ? "bg-red-500" : "bg-neon";

  return (
    <div
      className="fixed bottom-6 right-6 z-50 w-[360px] max-w-[90vw]"
      style={{ animation: "toastIn 220ms ease-out both" }}
    >
      <div
        className={`flex items-start gap-3 rounded-2xl border ${accent} p-4 backdrop-blur-sm shadow-[0_30px_60px_-15px_rgba(0,0,0,0.9)]`}
      >
        <span className="relative mt-1 flex h-2 w-2 shrink-0">
          <span
            className={`absolute inline-flex h-full w-full animate-ping rounded-full ${dot} opacity-75`}
          />
          <span
            className={`relative inline-flex h-2 w-2 rounded-full ${dot}`}
          />
        </span>
        <div className="flex-1">
          <div className="text-[12px] font-semibold uppercase tracking-[0.18em] text-smoke">
            {title}
          </div>
          <p className="mt-1 text-[13px] leading-relaxed text-smoke-dim">
            {message}
          </p>
        </div>
        <button
          onClick={onClose}
          className="rounded-md px-1.5 py-0.5 text-[11px] text-smoke-faint transition hover:text-smoke"
          aria-label="Close"
        >
          ✕
        </button>
      </div>
      <style>{`
        @keyframes toastIn {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
