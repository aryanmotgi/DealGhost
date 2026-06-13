import AutoRefresh from "@/components/AutoRefresh";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";
import { substrate, type SubstrateAction } from "@/lib/substrate";
import ActionButtons from "./ActionButtons";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const STATUS_STYLE: Record<string, string> = {
  proposed: "border-yellow-400/40 bg-yellow-400/10 text-yellow-200",
  approved: "border-[var(--neon-dim)]/40 bg-[rgba(52,255,138,0.08)] text-neon",
  executed: "border-[var(--neon-dim)]/40 bg-[rgba(52,255,138,0.05)] text-neon",
  rejected: "border-red-500/40 bg-red-500/10 text-red-300",
  reverted: "border-soft bg-elev text-smoke-faint",
};

function shortPayload(p: Record<string, unknown>): string {
  const s = JSON.stringify(p);
  return s.length > 220 ? s.slice(0, 220) + "…" : s;
}

export default async function InboxPage() {
  let actions: SubstrateAction[] = [];
  let error: string | null = null;
  try {
    actions = await substrate.listActions({ limit: 50 });
  } catch (err) {
    error = (err as Error).message;
  }

  const pending = actions.filter((a) => a.status === "proposed");
  const executed = actions.filter((a) => a.status === "executed");
  const other = actions.filter(
    (a) => a.status !== "proposed" && a.status !== "executed"
  );

  return (
    <div className="relative min-h-screen overflow-hidden">
      <AutoRefresh intervalMs={4000} />
      <div className="absolute inset-0 grid-bg opacity-50" />
      <div className="relative z-10">
        <Nav />
        <main className="mx-auto max-w-[1100px] space-y-8 px-6 py-10 lg:px-10">
          <div>
            <div className="mb-2 flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.22em] text-smoke-faint">
              <span className="h-px w-5 bg-smoke-faint/50" />
              Substrate · Action Ledger
            </div>
            <h1 className="text-3xl font-semibold tracking-tight text-smoke">
              Action Inbox
            </h1>
            <p className="mt-2 max-w-2xl text-[14px] text-smoke-dim">
              Every action proposed by the agent — what it wants to do, the policy
              verdict, and the result. Approve, reject, or audit.
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-[13px] text-red-300">
              Substrate unavailable: {error}
            </div>
          )}

          <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Stat label="Total" value={actions.length} tone="neutral" />
            <Stat label="Pending" value={pending.length} tone="danger" />
            <Stat label="Executed" value={executed.length} tone="success" />
            <Stat label="Other" value={other.length} tone="muted" />
          </section>

          <section className="space-y-4">
            <h2 className="text-[11px] uppercase tracking-[0.22em] text-smoke-faint">
              Pending approval ({pending.length})
            </h2>
            {pending.length === 0 && (
              <div className="rounded-xl border border-dashed border-soft bg-elev/40 p-6 text-[13px] text-smoke-faint">
                Nothing awaiting approval.
              </div>
            )}
            {pending.map((a) => (
              <ActionCard key={a.id} action={a} interactive />
            ))}
          </section>

          <section className="space-y-4">
            <h2 className="text-[11px] uppercase tracking-[0.22em] text-smoke-faint">
              Executed ({executed.length})
            </h2>
            {executed.slice(0, 20).map((a) => (
              <ActionCard key={a.id} action={a} />
            ))}
          </section>
        </main>
        <Footer />
      </div>
    </div>
  );
}

function ActionCard({
  action,
  interactive = false,
}: {
  action: SubstrateAction;
  interactive?: boolean;
}) {
  const style =
    STATUS_STYLE[action.status] ?? "border-soft bg-elev text-smoke-dim";
  return (
    <article className="rounded-xl border border-soft bg-card/80 p-5 backdrop-blur-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[12px] text-smoke">
              {action.capability}
            </span>
            <span
              className={
                "rounded-md border px-2 py-0.5 text-[10px] uppercase tracking-[0.16em] " +
                style
              }
            >
              {action.status}
            </span>
            {action.proposed_by_kind && (
              <span className="text-[10px] uppercase tracking-[0.16em] text-smoke-faint">
                by {action.proposed_by_kind}
              </span>
            )}
          </div>
          <div className="mt-1 text-[11px] text-smoke-faint">
            {new Date(action.proposed_at).toLocaleString()} · {action.id}
          </div>
        </div>
        {interactive && <ActionButtons actionId={action.id} />}
      </div>
      <pre className="mt-3 max-h-32 overflow-auto rounded-md border border-soft bg-elev/60 p-3 text-[11px] text-smoke-dim">
        {shortPayload(action.payload)}
      </pre>
      {action.result && (
        <div className="mt-2 text-[11px] text-smoke-faint">
          → {JSON.stringify(action.result)}
        </div>
      )}
    </article>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "neutral" | "success" | "danger" | "muted";
}) {
  const styles = {
    neutral: "border-soft bg-elev text-smoke",
    success: "border-[var(--neon-dim)]/40 bg-[rgba(52,255,138,0.05)] text-neon",
    danger: "border-red-500/40 bg-red-500/5 text-red-300",
    muted: "border-soft bg-elev text-smoke-faint",
  };
  return (
    <div className={`rounded-xl border px-4 py-3 ${styles[tone]}`}>
      <div className="text-[10px] uppercase tracking-[0.22em] opacity-70">
        {label}
      </div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
    </div>
  );
}
