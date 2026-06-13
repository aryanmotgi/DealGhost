"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ForceGraph2D from "react-force-graph-2d";

export type GraphNode = {
  id: string;
  label: string;
  kind: "deal" | "signal" | "pattern";
  color: string;
  size: number;
  meta?: Record<string, unknown>;
};

export type GraphLink = {
  source: string;
  target: string;
};

type NodeObject = GraphNode & {
  x?: number;
  y?: number;
  vx?: number;
  vy?: number;
};

interface Props {
  nodes: GraphNode[];
  links: GraphLink[];
  selectedId: string | null;
  highlightIds?: Set<string>;
  onSelect: (id: string | null) => void;
}

export default function MemoryGraph({
  nodes,
  links,
  selectedId,
  highlightIds,
  onSelect,
}: Props) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const fgRef = useRef<any>(undefined);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 800, h: 600 });
  const hasHighlight = Boolean(highlightIds && highlightIds.size > 0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setSize({ w: el.clientWidth, h: el.clientHeight });
    });
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!fgRef.current) return;
    fgRef.current.d3Force("charge")?.strength(-260);
    fgRef.current.d3Force("link")?.distance(95);
  }, []);

  useEffect(() => {
    if (!fgRef.current || !hasHighlight) return;
    // Re-center when a highlight set changes so the focus lands in view.
    const t = setTimeout(() => fgRef.current?.zoomToFit?.(800, 80), 100);
    return () => clearTimeout(t);
  }, [hasHighlight, highlightIds]);

  // Auto-zoom to fit cluster on first render after layout settles.
  const [didAutoFit, setDidAutoFit] = useState(false);
  useEffect(() => {
    if (didAutoFit || !fgRef.current || nodes.length === 0) return;
    const t = setTimeout(() => {
      fgRef.current?.zoomToFit?.(1200, 100);
      setDidAutoFit(true);
    }, 1200);
    return () => clearTimeout(t);
  }, [didAutoFit, nodes.length]);

  // Pulse animation tick (used for the Voltaire halo)
  const [pulseT, setPulseT] = useState(0);
  useEffect(() => {
    let raf: number;
    const start = performance.now();
    const loop = (now: number) => {
      setPulseT((now - start) / 1000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const drawNode = useCallback(
    (node: NodeObject, ctx: CanvasRenderingContext2D, scale: number) => {
      // Larger base radius — graph reads denser and more "alive"
      const r = node.size * 1.7 + 1.5;
      const isSelected = node.id === selectedId;
      const isHighlighted = hasHighlight && highlightIds!.has(node.id);
      const isVoltaire = node.id === "deal_open_voltaire";

      let isNeighbor = false;
      if (!hasHighlight && selectedId !== null && !isSelected) {
        for (const l of links) {
          const sId =
            typeof l.source === "string"
              ? l.source
              : (l as unknown as { source: { id: string } }).source?.id;
          const tId =
            typeof l.target === "string"
              ? l.target
              : (l as unknown as { target: { id: string } }).target?.id;
          if (
            (sId === selectedId && tId === node.id) ||
            (tId === selectedId && sId === node.id)
          ) {
            isNeighbor = true;
            break;
          }
        }
      }

      const dim = hasHighlight
        ? !isHighlighted
        : selectedId !== null && !isSelected && !isNeighbor;

      // Voltaire — pulsing red halo
      if (isVoltaire) {
        const pulse = (Math.sin(pulseT * 3.2) + 1) / 2; // 0..1
        const haloR = r + 6 + pulse * 12;
        const grad = ctx.createRadialGradient(
          node.x ?? 0,
          node.y ?? 0,
          r,
          node.x ?? 0,
          node.y ?? 0,
          haloR
        );
        grad.addColorStop(0, `rgba(239,68,68,${0.55 - pulse * 0.3})`);
        grad.addColorStop(1, "rgba(239,68,68,0)");
        ctx.beginPath();
        ctx.arc(node.x ?? 0, node.y ?? 0, haloR, 0, 2 * Math.PI);
        ctx.fillStyle = grad;
        ctx.fill();
      }

      ctx.beginPath();
      ctx.arc(node.x ?? 0, node.y ?? 0, r, 0, 2 * Math.PI);

      if (isHighlighted) {
        ctx.shadowColor = "#ffffff";
        ctx.shadowBlur = 22;
      } else if (isSelected) {
        ctx.shadowColor = node.color;
        ctx.shadowBlur = 18;
      } else {
        ctx.shadowBlur = 0;
      }

      ctx.fillStyle = isHighlighted
        ? "#ffffff"
        : dim
          ? withAlpha(node.color, 0.1)
          : node.color;
      ctx.fill();
      ctx.shadowBlur = 0;

      if (isHighlighted) {
        ctx.beginPath();
        ctx.arc(node.x ?? 0, node.y ?? 0, r + 4, 0, 2 * Math.PI);
        ctx.strokeStyle = "#34ff8a";
        ctx.lineWidth = 2 / scale;
        ctx.stroke();
      } else if (isSelected) {
        ctx.beginPath();
        ctx.arc(node.x ?? 0, node.y ?? 0, r + 3, 0, 2 * Math.PI);
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.4 / scale;
        ctx.stroke();
      }

      // Labels — bigger + white pill behind text so they pop on dark canvas
      const fontSize = Math.max(12 / scale, 4.5);
      ctx.font = `${isHighlighted || isVoltaire ? "bold " : ""}${fontSize}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";

      const labelY = (node.y ?? 0) + r + 5;
      const padX = 4 / scale;
      const padY = 2 / scale;
      const textW = ctx.measureText(node.label).width;
      const boxW = textW + padX * 2;
      const boxH = fontSize + padY * 2;
      const boxX = (node.x ?? 0) - boxW / 2;
      const boxY = labelY - padY;

      ctx.fillStyle = dim
        ? "rgba(255,255,255,0.08)"
        : "rgba(255,255,255,0.92)";
      ctx.beginPath();
      const rad = 2 / scale;
      // rounded rect
      ctx.moveTo(boxX + rad, boxY);
      ctx.lineTo(boxX + boxW - rad, boxY);
      ctx.quadraticCurveTo(boxX + boxW, boxY, boxX + boxW, boxY + rad);
      ctx.lineTo(boxX + boxW, boxY + boxH - rad);
      ctx.quadraticCurveTo(
        boxX + boxW,
        boxY + boxH,
        boxX + boxW - rad,
        boxY + boxH
      );
      ctx.lineTo(boxX + rad, boxY + boxH);
      ctx.quadraticCurveTo(boxX, boxY + boxH, boxX, boxY + boxH - rad);
      ctx.lineTo(boxX, boxY + rad);
      ctx.quadraticCurveTo(boxX, boxY, boxX + rad, boxY);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = dim
        ? "rgba(10,10,10,0.55)"
        : "rgba(10,10,10,0.95)";
      ctx.fillText(node.label, node.x ?? 0, labelY);
    },
    [selectedId, hasHighlight, highlightIds, links, pulseT]
  );

  const linkColor = useCallback(
    (link: unknown) => {
      if (!hasHighlight) return "rgba(52,255,138,0.45)";
      const l = link as { source: NodeObject | string; target: NodeObject | string };
      const sId = typeof l.source === "string" ? l.source : l.source?.id;
      const tId = typeof l.target === "string" ? l.target : l.target?.id;
      const bothLit = highlightIds!.has(sId!) && highlightIds!.has(tId!);
      return bothLit ? "rgba(255,255,255,0.55)" : "rgba(52,255,138,0.05)";
    },
    [hasHighlight, highlightIds]
  );

  const dealCount = nodes.filter((n) => n.kind === "deal").length;
  const signalCount = nodes.filter((n) => n.kind === "signal").length;
  const patternCount = nodes.filter((n) => n.kind === "pattern").length;

  return (
    <div ref={containerRef} className="relative h-full w-full">
      <div className="pointer-events-none absolute left-4 top-4 z-10 flex flex-col gap-2 font-mono text-[11px]">
        <div className="rounded-lg border border-soft bg-black/70 px-3 py-2 text-smoke backdrop-blur">
          <div className="text-[9px] uppercase tracking-[0.22em] text-smoke-faint">
            Memory
          </div>
          <div className="mt-1 flex gap-4">
            <span>
              <span className="text-neon">{dealCount}</span>{" "}
              <span className="text-smoke-faint">deals</span>
            </span>
            <span>
              <span className="text-neon">{signalCount}</span>{" "}
              <span className="text-smoke-faint">signals</span>
            </span>
            <span>
              <span className="text-neon">{patternCount}</span>{" "}
              <span className="text-smoke-faint">patterns</span>
            </span>
          </div>
        </div>
      </div>
      <ForceGraph2D
        ref={fgRef}
        width={size.w}
        height={size.h}
        graphData={{ nodes, links }}
        backgroundColor="#000000"
        nodeRelSize={1}
        nodeCanvasObject={drawNode}
        nodePointerAreaPaint={(node, color, ctx) => {
          const n = node as NodeObject;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(n.x ?? 0, n.y ?? 0, n.size + 4, 0, 2 * Math.PI);
          ctx.fill();
        }}
        linkColor={linkColor}
        linkWidth={(link: unknown) => {
          if (!hasHighlight) return 2.4;
          const l = link as { source: NodeObject | string; target: NodeObject | string };
          const sId = typeof l.source === "string" ? l.source : l.source?.id;
          const tId = typeof l.target === "string" ? l.target : l.target?.id;
          return highlightIds!.has(sId!) && highlightIds!.has(tId!) ? 3.2 : 1.0;
        }}
        linkDirectionalParticles={hasHighlight ? 2 : 1}
        linkDirectionalParticleWidth={1.6}
        cooldownTicks={120}
        onNodeClick={(node) => {
          const n = node as NodeObject;
          onSelect(n.id);
        }}
        onBackgroundClick={() => onSelect(null)}
      />
    </div>
  );
}

function withAlpha(hex: string, a: number): string {
  if (hex.startsWith("rgb")) return hex;
  const h = hex.replace("#", "");
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}
