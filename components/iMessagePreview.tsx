"use client";

import { useEffect, useState } from "react";

interface Props {
  companyName: string;
  arrFormatted: string;
  silenceDays: number;
  patternName: string;
}

export default function IMessagePreview({
  companyName,
  arrFormatted,
  silenceDays,
  patternName,
}: Props) {
  const [sent, setSent] = useState(false);
  const [typing, setTyping] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => {
      setTyping(false);
      setSent(true);
    }, 1400);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="relative w-full max-w-[300px] overflow-hidden rounded-[28px] border border-soft bg-[#0a0a0a] p-3 shadow-[0_30px_60px_-15px_rgba(0,0,0,0.9)]">
      <div className="rounded-[20px] bg-gradient-to-b from-[#101113] to-[#050505] p-4">
        <div className="mb-3 flex items-center justify-between text-[10px] text-smoke-faint">
          <span className="font-mono">9:41</span>
          <span className="flex items-center gap-1">
            <span className="h-1 w-1 rounded-full bg-neon" />
            <span className="font-mono">DealGhost</span>
          </span>
        </div>

        <div className="mb-2 flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-neon/15 text-[12px] font-bold text-neon">
            DG
          </div>
          <div className="text-[11px]">
            <div className="font-medium text-smoke">DealGhost Alert</div>
            <div className="text-smoke-faint">Revenue Intelligence</div>
          </div>
        </div>

        <div className="space-y-1.5">
          {typing && (
            <div className="flex w-fit items-center gap-1 rounded-2xl rounded-bl-md bg-[#1a1c1e] px-3 py-2">
              <span
                className="h-1.5 w-1.5 animate-pulse rounded-full bg-smoke-faint"
                style={{ animationDelay: "0ms" }}
              />
              <span
                className="h-1.5 w-1.5 animate-pulse rounded-full bg-smoke-faint"
                style={{ animationDelay: "150ms" }}
              />
              <span
                className="h-1.5 w-1.5 animate-pulse rounded-full bg-smoke-faint"
                style={{ animationDelay: "300ms" }}
              />
            </div>
          )}

          {sent && (
            <>
              <div
                className="ml-auto max-w-[88%] rounded-2xl rounded-br-md bg-[#1a8cff] px-3 py-2 text-[12px] leading-snug text-white"
                style={{ animation: "fadeIn 220ms ease-out both" }}
              >
                🚨 {companyName} matches{" "}
                <span className="font-semibold">{patternName}</span>.
                <br />
                {arrFormatted} ARR · champion silent {silenceDays}d.
                <br />
                <span className="opacity-80">
                  Recommended: re-engage with exec sponsor today.
                </span>
              </div>
              <div className="ml-auto pr-1 text-right text-[9px] text-smoke-faint">
                Delivered · just now
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
