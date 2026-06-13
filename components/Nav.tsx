"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Transcripts" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/graph", label: "Graph" },
  { href: "/playbook", label: "Playbook" },
  { href: "/alerts", label: "Alerts" },
  { href: "/ledger", label: "Ledger" },
  { href: "/actions", label: "Actions" },
  { href: "/social", label: "Social" },
  { href: "/inbox", label: "Inbox" },
];

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <svg width="22" height="22" viewBox="0 0 32 32" fill="none" aria-hidden>
        <path
          d="M16 2.5C9 2.5 3.5 8 3.5 15v14l3.5-2.5L10.5 29 14 26.5 17.5 29 21 26.5 24.5 29 28.5 26.5V15c0-7-5.5-12.5-12.5-12.5Z"
          stroke="#34ff8a"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="14" r="1.6" fill="#34ff8a" />
        <circle cx="20" cy="14" r="1.6" fill="#34ff8a" />
      </svg>
      <span className="text-[15px] font-semibold tracking-tight text-smoke">
        DealGhost
      </span>
    </Link>
  );
}

export default function Nav() {
  const pathname = usePathname() || "/";
  return (
    <header className="border-b border-soft/60 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between px-6 py-4 lg:px-10">
        <Logo />
        <nav className="hidden items-center gap-7 text-[12px] font-medium text-smoke-dim sm:flex">
          {LINKS.map((l) => {
            const active =
              l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                className={
                  active
                    ? "text-smoke"
                    : "transition hover:text-smoke"
                }
              >
                {l.label}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-4">
          <span className="hidden items-center gap-2 rounded-full border border-soft px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.18em] text-smoke-dim sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-neon pulse-neon" />
            Engine online
          </span>
          <div className="flex h-8 w-8 items-center justify-center rounded-full border border-soft bg-elev text-[11px] font-semibold text-smoke">
            A
          </div>
        </div>
      </div>
    </header>
  );
}
