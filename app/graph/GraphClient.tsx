"use client";

import dynamic from "next/dynamic";
import { createContext, useContext, useMemo, useRef, useState } from "react";
import Nav from "@/components/Nav";
import { memoryDepth } from "@/lib/mockData";
import type { Deal, Pattern, Signal, SignalType } from "@/types";

interface GraphData {
  allDeals: Deal[];
  patterns: Pattern[];
}
const GraphDataCtx = createContext<GraphData>({ allDeals: [], patterns: [] });
const useGraphData = () => useContext(GraphDataCtx);
import type { GraphLink, GraphNode } from "@/components/MemoryGraph";

interface QueryAnswer {
  query: string;
  patternName: string;
  summary: string;
  evidence: { dealId: string; companyName: string; status: Deal["status"]; reason: string }[];
  highlightNodeIds: string[];
}

const EXAMPLE_QUERIES = [
  "Why do we lose deals?",
  "What do our wins have in common?",
  "Which deals are most at risk?",
  "What happened with Relay?",
  "Show me champion disengagement patterns",
];

const MemoryGraph = dynamic(() => import("@/components/MemoryGraph"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center text-[12px] uppercase tracking-[0.22em] text-smoke-faint">
      Loading graph…
    </div>
  ),
});

const SIGNAL_LABEL: Record<SignalType, string> = {
  pricing_objection: "Pricing Objection",
  champion_disengaged: "Champion Disengaged",
  champion_silence: "Champion Silence",
  competitor_mentioned: "Competitor Mentioned",
  no_executive_sponsor: "No Exec Sponsor",
  sentiment_negative: "Negative Sentiment",
  follow_up_missed: "Follow-Up Missed",
  category_fit: "Category Fit",
  build_internal: "Build vs Buy",
  exec_disengaged: "Exec Disengaged",
};

const DEAL_COLOR: Record<Deal["status"], string> = {
  lost: "#ef4444",
  open: "#facc15",
  won: "#34ff8a",
};

const SIGNAL_COLOR = "#34ff8a";
const PATTERN_COLOR = "#a855f7";

const SEVERITY_WEIGHT: Record<Signal["severity"], number> = {
  high: 30,
  medium: 15,
  low: 5,
};

function riskScore(deal: Deal): number {
  return Math.min(
    100,
    deal.signals
      .filter((s) => !s.resolved)
      .reduce((s, sig) => s + SEVERITY_WEIGHT[sig.severity], 0)
  );
}

function signalNodeId(type: SignalType) {
  return `signal:${type}`;
}

export default function GraphPage({
  allDeals,
  patterns,
}: {
  allDeals: Deal[];
  patterns: Pattern[];
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [queryText, setQueryText] = useState("");
  const [answer, setAnswer] = useState<QueryAnswer | null>(null);
  const [querying, setQuerying] = useState(false);
  const [queryError, setQueryError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const runQuery = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    setQuerying(true);
    setQueryError(null);
    try {
      const res = await fetch("/api/memory/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: trimmed }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as QueryAnswer;
      setAnswer(json);
      setSelectedId(null);
    } catch (err) {
      setQueryError((err as Error).message);
    } finally {
      setQuerying(false);
    }
  };

  const clearQuery = () => {
    setAnswer(null);
    setQueryText("");
    setQueryError(null);
    inputRef.current?.focus();
  };

  const highlightIds = useMemo(
    () => (answer ? new Set(answer.highlightNodeIds) : null),
    [answer]
  );

  const { nodes, links } = useMemo(() => {
    const nodes: GraphNode[] = [];
    const links: GraphLink[] = [];
    const signalTypesSeen = new Set<SignalType>();

    allDeals.forEach((d) =>
      d.signals.forEach((s) => signalTypesSeen.add(s.type))
    );
    patterns.forEach((p) =>
      p.signalTypes.forEach((t) => signalTypesSeen.add(t))
    );

    signalTypesSeen.forEach((t) => {
      nodes.push({
        id: signalNodeId(t),
        label: SIGNAL_LABEL[t],
        kind: "signal",
        color: SIGNAL_COLOR,
        size: 5,
      });
    });

    allDeals.forEach((d) => {
      nodes.push({
        id: d.id,
        label: d.companyName,
        kind: "deal",
        color: DEAL_COLOR[d.status],
        size: 10,
      });
      const seen = new Set<SignalType>();
      d.signals.forEach((s) => {
        if (seen.has(s.type)) return;
        seen.add(s.type);
        links.push({ source: d.id, target: signalNodeId(s.type) });
      });
    });

    patterns.forEach((p) => {
      nodes.push({
        id: p.id,
        label: p.name,
        kind: "pattern",
        color: PATTERN_COLOR,
        size: 8,
      });
      p.signalTypes.forEach((t) => {
        links.push({ source: p.id, target: signalNodeId(t) });
      });
    });

    return { nodes, links };
  }, []);

  const selectedNode = nodes.find((n) => n.id === selectedId) ?? null;

  return (
    <GraphDataCtx.Provider value={{ allDeals, patterns }}>
    <div className="relative h-screen overflow-hidden">
      <div className="absolute inset-0 grid-bg opacity-40" />

      <div className="relative z-10 flex h-full flex-col">
        <Nav />

        <main className="relative flex flex-1 overflow-hidden">
          <div className="absolute left-6 top-6 z-10 max-w-xs space-y-2 rounded-2xl border border-soft bg-card/80 p-4 backdrop-blur-sm">
            <div className="mb-1 text-[10px] font-medium uppercase tracking-[0.22em] text-smoke-faint">
              Memory Graph
            </div>
            <h1 className="text-base font-semibold tracking-tight text-smoke">
              Revenue Memory Topology
            </h1>
            <p className="text-[12px] leading-relaxed text-smoke-dim">
              Deals, signals, and patterns connected by shared structure. Click
              a node to inspect.
            </p>
            <div className="mt-3 space-y-1.5 text-[11px]">
              <LegendDot color={DEAL_COLOR.lost} label="Lost deal" />
              <LegendDot color={DEAL_COLOR.open} label="Open deal" />
              <LegendDot color={DEAL_COLOR.won} label="Won deal" />
              <LegendDot color={SIGNAL_COLOR} label="Signal type" />
              <LegendDot color={PATTERN_COLOR} label="Pattern" />
            </div>
          </div>

          <MemoryDepthPanel />

          <SearchBar
            inputRef={inputRef}
            value={queryText}
            onChange={setQueryText}
            onSubmit={() => runQuery(queryText)}
            onExample={(q) => {
              setQueryText(q);
              runQuery(q);
            }}
            onClear={clearQuery}
            querying={querying}
            hasAnswer={Boolean(answer)}
          />

          <div className="flex-1">
            <MemoryGraph
              nodes={nodes}
              links={links}
              selectedId={selectedId}
              highlightIds={highlightIds ?? undefined}
              onSelect={setSelectedId}
            />
          </div>

          <aside className="w-[360px] shrink-0 overflow-y-auto border-l border-soft bg-card/80 backdrop-blur-sm">
            {answer ? (
              <AnswerPanel
                answer={answer}
                error={queryError}
                onClose={clearQuery}
              />
            ) : selectedNode ? (
              <DetailPanel
                node={selectedNode}
                onClose={() => setSelectedId(null)}
              />
            ) : (
              <EmptyPanel />
            )}
          </aside>
        </main>
      </div>
    </div>
    </GraphDataCtx.Provider>
  );
}

function MemoryDepthPanel() {
  const latest = memoryDepth[memoryDepth.length - 1];
  return (
    <div className="absolute bottom-6 left-6 z-10 w-[300px] rounded-2xl border border-soft bg-card/80 p-4 backdrop-blur-sm">
      <div className="mb-1 flex items-center justify-between">
        <div className="text-[10px] font-medium uppercase tracking-[0.22em] text-smoke-faint">
          Memory Depth
        </div>
        <span className="rounded-md border border-[var(--neon-dim)]/40 bg-[rgba(52,255,138,0.06)] px-1.5 py-0.5 font-mono text-[10px] text-neon">
          {latest.deals} deals
        </span>
      </div>
      <div className="text-base font-semibold tracking-tight text-smoke">
        Pattern confidence: {Math.round(latest.confidence * 100)}%
      </div>
      <p className="mt-1 text-[11px] leading-relaxed text-smoke-dim">
        Each ingested deal sharpens memory. Graph denser. Match score climbs.
      </p>
      <div className="mt-3 flex h-16 items-end gap-1.5">
        {memoryDepth.map((p) => (
          <div key={p.deals} className="flex flex-1 flex-col items-center gap-1">
            <div className="flex w-full flex-1 items-end">
              <div
                className="w-full rounded-sm bg-gradient-to-t from-[#1fbf66] to-[#34ff8a] shadow-[0_0_8px_rgba(52,255,138,0.4)]"
                style={{ height: `${Math.round(p.confidence * 100)}%` }}
              />
            </div>
            <div className="font-mono text-[9px] text-smoke-faint">
              {p.deals}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-3 gap-1 text-[10px] text-smoke-dim">
        <div>5d · 61%</div>
        <div>8d · 78%</div>
        <div>9d · 94%</div>
      </div>
      <div className="mt-3 text-[10px] italic text-smoke-faint">
        useful at deal 8 · high-fidelity at 50 · irreplaceable at 500
      </div>
    </div>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-2 text-smoke-dim">
      <span
        className="h-2 w-2 rounded-full"
        style={{ background: color, boxShadow: `0 0 6px ${color}80` }}
      />
      <span>{label}</span>
    </div>
  );
}

function EmptyPanel() {
  const { allDeals, patterns } = useGraphData();
  return (
    <div className="flex h-full flex-col items-start gap-2 p-6">
      <div className="text-[10px] font-medium uppercase tracking-[0.22em] text-smoke-faint">
        Inspector
      </div>
      <h2 className="text-base font-semibold tracking-tight text-smoke">
        Select a node
      </h2>
      <p className="text-[12px] leading-relaxed text-smoke-dim">
        Click any deal, signal, or pattern in the graph to see its
        relationships.
      </p>
      <div className="mt-6 w-full rounded-xl border border-soft bg-elev p-4 text-[12px] text-smoke-dim">
        <div className="text-smoke-faint">Stats</div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Stat label="Deals" value={allDeals.length} />
          <Stat label="Patterns" value={patterns.length} />
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-soft bg-[#0a0c0d] p-3">
      <div className="text-[10px] uppercase tracking-[0.18em] text-smoke-faint">
        {label}
      </div>
      <div className="mt-1 font-mono text-lg text-neon">{value}</div>
    </div>
  );
}

function DetailPanel({
  node,
  onClose,
}: {
  node: GraphNode;
  onClose: () => void;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-3 border-b border-soft p-5">
        <div>
          <div className="text-[10px] font-medium uppercase tracking-[0.22em] text-smoke-faint">
            {node.kind === "deal" && "Deal"}
            {node.kind === "signal" && "Signal Type"}
            {node.kind === "pattern" && "Pattern"}
          </div>
          <h2 className="mt-1 text-[17px] font-semibold tracking-tight text-smoke">
            {node.label}
          </h2>
        </div>
        <button
          onClick={onClose}
          className="rounded-md border border-soft px-2 py-1 text-[10px] uppercase tracking-[0.18em] text-smoke-faint transition hover:text-smoke"
        >
          Close
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-5">
        {node.kind === "deal" && <DealDetail id={node.id} />}
        {node.kind === "signal" && (
          <SignalDetail type={node.id.replace("signal:", "") as SignalType} />
        )}
        {node.kind === "pattern" && <PatternDetail id={node.id} />}
      </div>
    </div>
  );
}

function DealDetail({ id }: { id: string }) {
  const { allDeals } = useGraphData();
  const deal = allDeals.find((d) => d.id === id);
  if (!deal) return null;
  const score = riskScore(deal);
  const tone =
    score >= 70 ? "text-red-400" : score >= 40 ? "text-yellow-300" : "text-neon";
  const barTone =
    score >= 70 ? "bg-red-500" : score >= 40 ? "bg-yellow-400" : "bg-neon";
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3">
        <InfoCell label="Company" value={deal.companyName} />
        <InfoCell label="Status" value={deal.status.toUpperCase()} />
      </div>
      {deal.arrAtRisk && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3">
          <div className="text-[10px] uppercase tracking-[0.18em] text-red-300">
            ARR at risk
          </div>
          <div className="mt-1 text-xl font-semibold text-red-400">
            ${(deal.arrAtRisk / 1_000_000).toFixed(1)}M
          </div>
          {deal.predictedLossInDays && (
            <div className="text-[11px] text-red-300/80">
              predicted lost in {deal.predictedLossInDays} days
            </div>
          )}
        </div>
      )}
      <div>
        <div className="text-[10px] uppercase tracking-[0.2em] text-smoke-faint">
          Risk Score
        </div>
        <div className="mt-1 flex items-center gap-3">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#101213]">
            <div className={`h-full ${barTone}`} style={{ width: `${score}%` }} />
          </div>
          <span className={`font-mono text-sm ${tone}`}>{score}</span>
        </div>
      </div>
      <div>
        <div className="mb-2 text-[10px] uppercase tracking-[0.2em] text-smoke-faint">
          Signals ({deal.signals.length})
        </div>
        <ul className="space-y-2">
          {deal.signals.map((s) => (
            <li
              key={s.id}
              className="rounded-lg border border-soft bg-elev p-3 text-[12px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-smoke">
                  {SIGNAL_LABEL[s.type]}
                </span>
                <div className="flex items-center gap-1">
                  {s.source === "auto" && (
                    <span className="rounded-md border border-[var(--neon-dim)]/40 bg-[rgba(52,255,138,0.06)] px-1 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-neon">
                      auto
                    </span>
                  )}
                  <span
                    className={
                      "rounded-md border px-1.5 py-0.5 text-[9px] uppercase tracking-[0.16em] " +
                      (s.severity === "high"
                        ? "border-red-500/40 bg-red-500/10 text-red-300"
                        : s.severity === "medium"
                          ? "border-yellow-400/40 bg-yellow-400/10 text-yellow-200"
                          : "border-soft bg-[#0a0c0d] text-smoke-dim")
                    }
                  >
                    {s.severity}
                  </span>
                </div>
              </div>
              <p className="mt-1 text-smoke-dim">{s.description}</p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function SignalDetail({ type }: { type: SignalType }) {
  const { allDeals } = useGraphData();
  const matching = allDeals.filter((d) =>
    d.signals.some((s) => s.type === type)
  );
  return (
    <div className="space-y-5">
      <InfoCell label="Type" value={SIGNAL_LABEL[type]} />
      <div>
        <div className="mb-2 text-[10px] uppercase tracking-[0.2em] text-smoke-faint">
          Found in {matching.length} deals
        </div>
        <ul className="space-y-2">
          {matching.map((d) => (
            <li
              key={d.id}
              className="rounded-lg border border-soft bg-elev p-3 text-[12px]"
            >
              <div className="flex items-center justify-between">
                <span className="font-medium text-smoke">{d.companyName}</span>
                <span
                  className="rounded-md px-1.5 py-0.5 text-[9px] uppercase tracking-[0.16em]"
                  style={{ background: `${DEAL_COLOR[d.status]}22`, color: DEAL_COLOR[d.status] }}
                >
                  {d.status}
                </span>
              </div>
              <div className="mt-1 text-smoke-faint">{d.name}</div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function PatternDetail({ id }: { id: string }) {
  const { allDeals, patterns } = useGraphData();
  const pattern = patterns.find((p) => p.id === id);
  if (!pattern) return null;
  const matchingDeals = allDeals.filter((d) => {
    const dealTypes = new Set(d.signals.map((s) => s.type));
    const overlap = pattern.signalTypes.filter((t) => dealTypes.has(t)).length;
    return overlap >= Math.ceil(pattern.signalTypes.length * 0.66);
  });
  return (
    <div className="space-y-5">
      <p className="text-[13px] leading-relaxed text-smoke-dim">
        {pattern.description}
      </p>
      <div>
        <div className="text-[10px] uppercase tracking-[0.2em] text-smoke-faint">
          Confidence
        </div>
        <div className="mt-1 flex items-center gap-3">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#101213]">
            <div
              className="h-full bg-[#a855f7]"
              style={{ width: `${pattern.confidence * 100}%` }}
            />
          </div>
          <span className="font-mono text-sm text-[#c084fc]">
            {Math.round(pattern.confidence * 100)}%
          </span>
        </div>
      </div>
      <div>
        <div className="mb-2 text-[10px] uppercase tracking-[0.2em] text-smoke-faint">
          Signal Types
        </div>
        <div className="flex flex-wrap gap-1.5">
          {pattern.signalTypes.map((t) => (
            <span
              key={t}
              className="rounded-md border border-soft bg-[#0d0f10] px-2 py-1 text-[10px] uppercase tracking-[0.14em] text-smoke-dim"
            >
              {SIGNAL_LABEL[t]}
            </span>
          ))}
        </div>
      </div>
      <div>
        <div className="mb-2 text-[10px] uppercase tracking-[0.2em] text-smoke-faint">
          Matched Deals ({matchingDeals.length})
        </div>
        <ul className="space-y-2">
          {matchingDeals.map((d) => (
            <li
              key={d.id}
              className="flex items-center justify-between rounded-lg border border-soft bg-elev p-3 text-[12px]"
            >
              <span className="font-medium text-smoke">{d.companyName}</span>
              <span
                className="rounded-md px-1.5 py-0.5 text-[9px] uppercase tracking-[0.16em]"
                style={{ background: `${DEAL_COLOR[d.status]}22`, color: DEAL_COLOR[d.status] }}
              >
                {d.status}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function InfoCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-soft bg-elev p-3">
      <div className="text-[10px] uppercase tracking-[0.18em] text-smoke-faint">
        {label}
      </div>
      <div className="mt-1 text-[13px] font-medium text-smoke">{value}</div>
    </div>
  );
}

function SearchBar({
  inputRef,
  value,
  onChange,
  onSubmit,
  onExample,
  onClear,
  querying,
  hasAnswer,
}: {
  inputRef: React.MutableRefObject<HTMLInputElement | null>;
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  onExample: (q: string) => void;
  onClear: () => void;
  querying: boolean;
  hasAnswer: boolean;
}) {
  return (
    <div className="pointer-events-none absolute left-1/2 top-6 z-20 w-[min(720px,calc(100%-340px-3rem))] -translate-x-1/2">
      <form
        className="pointer-events-auto"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
      >
        <div className="flex items-center gap-2 rounded-2xl border border-soft bg-card/90 px-3 py-2 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.9)] backdrop-blur-md">
          <span className="text-neon" aria-hidden>
            ⌕
          </span>
          <input
            ref={inputRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Ask the memory graph anything — e.g. 'why do we lose deals'"
            className="flex-1 bg-transparent text-[14px] text-smoke placeholder-smoke-faint/60 outline-none"
          />
          {hasAnswer && (
            <button
              type="button"
              onClick={onClear}
              className="rounded-md border border-soft px-2 py-1 text-[10px] uppercase tracking-[0.18em] text-smoke-faint transition hover:text-smoke"
            >
              Clear
            </button>
          )}
          <button
            type="submit"
            disabled={querying || !value.trim()}
            className="rounded-lg border border-[var(--neon-dim)]/50 bg-neon/90 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-black transition disabled:opacity-40"
          >
            {querying ? "Thinking…" : "Ask"}
          </button>
        </div>
      </form>
      {!hasAnswer && (
        <div className="pointer-events-auto mt-2 flex flex-wrap justify-center gap-1.5">
          {EXAMPLE_QUERIES.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => onExample(q)}
              className="rounded-full border border-soft bg-card/70 px-3 py-1 text-[11px] text-smoke-dim backdrop-blur transition hover:border-[var(--neon-dim)]/50 hover:text-smoke"
            >
              {q}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function AnswerPanel({
  answer,
  error,
  onClose,
}: {
  answer: QueryAnswer;
  error: string | null;
  onClose: () => void;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-3 border-b border-soft p-5">
        <div>
          <div className="text-[10px] font-medium uppercase tracking-[0.22em] text-neon">
            Memory Answer
          </div>
          <h2 className="mt-1 text-[15px] font-semibold tracking-tight text-smoke">
            {answer.query}
          </h2>
        </div>
        <button
          onClick={onClose}
          className="rounded-md border border-soft px-2 py-1 text-[10px] uppercase tracking-[0.18em] text-smoke-faint transition hover:text-smoke"
        >
          Close
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-5">
        {error && (
          <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-[12px] text-red-300">
            Query error: {error}
          </div>
        )}

        <div className="mb-4 rounded-xl border border-[var(--neon-dim)]/30 bg-[rgba(52,255,138,0.05)] p-4">
          <div className="text-[10px] uppercase tracking-[0.22em] text-neon">
            Pattern
          </div>
          <div className="mt-1 text-[15px] font-semibold text-smoke">
            {answer.patternName}
          </div>
        </div>

        <p className="text-[14px] leading-relaxed text-smoke">
          {answer.summary}
        </p>

        <div className="mt-5">
          <div className="mb-2 text-[10px] uppercase tracking-[0.2em] text-smoke-faint">
            Evidence ({answer.evidence.length})
          </div>
          <ul className="space-y-2">
            {answer.evidence.map((e) => (
              <li
                key={e.dealId}
                className="rounded-xl border border-soft bg-elev p-3 text-[12px]"
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium text-smoke">{e.companyName}</span>
                  <span
                    className="rounded-md px-1.5 py-0.5 text-[9px] uppercase tracking-[0.16em]"
                    style={{
                      background: `${DEAL_COLOR[e.status]}22`,
                      color: DEAL_COLOR[e.status],
                    }}
                  >
                    {e.status}
                  </span>
                </div>
                <p className="mt-1 text-smoke-dim">{e.reason}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
