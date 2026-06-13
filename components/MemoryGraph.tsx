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
  onSelect: (id: string | null) => void;
}

export default function MemoryGraph({
  nodes,
  links,
  selectedId,
  onSelect,
}: Props) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const fgRef = useRef<any>(undefined);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 800, h: 600 });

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

  const drawNode = useCallback(
    (node: NodeObject, ctx: CanvasRenderingContext2D, scale: number) => {
      const r = node.size;
      const isSelected = node.id === selectedId;
      const isNeighbor =
        selectedId !== null &&
        links.some(
          (l) =>
            (l.source === selectedId && l.target === node.id) ||
            (l.target === selectedId && l.source === node.id) ||
            ((l as unknown as { source: { id: string } }).source?.id ===
              selectedId &&
              (l as unknown as { target: { id: string } }).target?.id ===
                node.id) ||
            ((l as unknown as { target: { id: string } }).target?.id ===
              selectedId &&
              (l as unknown as { source: { id: string } }).source?.id ===
                node.id)
        );

      const dim = selectedId !== null && !isSelected && !isNeighbor;

      ctx.beginPath();
      ctx.arc(node.x ?? 0, node.y ?? 0, r, 0, 2 * Math.PI);

      if (isSelected) {
        ctx.shadowColor = node.color;
        ctx.shadowBlur = 18;
      } else {
        ctx.shadowBlur = 0;
      }

      ctx.fillStyle = dim ? withAlpha(node.color, 0.18) : node.color;
      ctx.fill();
      ctx.shadowBlur = 0;

      if (isSelected) {
        ctx.beginPath();
        ctx.arc(node.x ?? 0, node.y ?? 0, r + 3, 0, 2 * Math.PI);
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.4 / scale;
        ctx.stroke();
      }

      const fontSize = Math.max(10 / scale, 3.2);
      ctx.font = `${fontSize}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillStyle = dim
        ? "rgba(231,229,224,0.25)"
        : "rgba(231,229,224,0.92)";
      ctx.fillText(node.label, node.x ?? 0, (node.y ?? 0) + r + 3);
    },
    [selectedId, links]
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
        linkColor={() => "rgba(52,255,138,0.18)"}
        linkWidth={1}
        linkDirectionalParticles={0}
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
