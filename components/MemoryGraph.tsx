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
    fgRef.current.d3Force("charge")?.strength(-160);
    fgRef.current.d3Force("link")?.distance(70);
  }, []);

  useEffect(() => {
    if (!fgRef.current || !hasHighlight) return;
    // Re-center when a highlight set changes so the focus lands in view.
    const t = setTimeout(() => fgRef.current?.zoomToFit?.(800, 80), 100);
    return () => clearTimeout(t);
  }, [hasHighlight, highlightIds]);

  const drawNode = useCallback(
    (node: NodeObject, ctx: CanvasRenderingContext2D, scale: number) => {
      const r = node.size;
      const isSelected = node.id === selectedId;
      const isHighlighted = hasHighlight && highlightIds!.has(node.id);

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

      const fontSize = Math.max(10 / scale, 3.2);
      ctx.font = `${isHighlighted ? "bold " : ""}${fontSize}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillStyle = dim
        ? "rgba(231,229,224,0.18)"
        : isHighlighted
          ? "rgba(255,255,255,1)"
          : "rgba(231,229,224,0.92)";
      ctx.fillText(node.label, node.x ?? 0, (node.y ?? 0) + r + 3);
    },
    [selectedId, hasHighlight, highlightIds, links]
  );

  const linkColor = useCallback(
    (link: unknown) => {
      if (!hasHighlight) return "rgba(52,255,138,0.18)";
      const l = link as { source: NodeObject | string; target: NodeObject | string };
      const sId = typeof l.source === "string" ? l.source : l.source?.id;
      const tId = typeof l.target === "string" ? l.target : l.target?.id;
      const bothLit = highlightIds!.has(sId!) && highlightIds!.has(tId!);
      return bothLit ? "rgba(255,255,255,0.55)" : "rgba(52,255,138,0.05)";
    },
    [hasHighlight, highlightIds]
  );

  return (
    <div ref={containerRef} className="h-full w-full">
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
          if (!hasHighlight) return 1;
          const l = link as { source: NodeObject | string; target: NodeObject | string };
          const sId = typeof l.source === "string" ? l.source : l.source?.id;
          const tId = typeof l.target === "string" ? l.target : l.target?.id;
          return highlightIds!.has(sId!) && highlightIds!.has(tId!) ? 1.8 : 0.5;
        }}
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
