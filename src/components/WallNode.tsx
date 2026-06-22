import { Group, Rect, Line, Circle, Arc } from "react-konva";
import type { Wall } from "../types";

// GM-only rendering of a wall (brick band) or door (wood slab, swung when open).
// Drawn in board coordinates; the segment is laid along the group's local x-axis.
export default function WallNode({ w, dim }: { w: Wall; dim: boolean }) {
  const dx = w.x2 - w.x1;
  const dy = w.y2 - w.y1;
  const len = Math.hypot(dx, dy) || 1;
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const opacity = dim ? 0.5 : 1;

  if (w.kind === "door") {
    // Hinge at the start point; jambs mark the opening at both ends.
    return (
      <Group x={w.x1} y={w.y1} rotation={angle} opacity={opacity}>
        <Rect x={-2} y={-6} width={4} height={12} fill="#6f5d49" cornerRadius={1} />
        <Rect x={len - 2} y={-6} width={4} height={12} fill="#6f5d49" cornerRadius={1} />
        {w.open ? (
          <>
            <Arc
              x={0}
              y={0}
              innerRadius={len}
              outerRadius={len}
              angle={72}
              stroke="#3fae6a"
              strokeWidth={1}
              dash={[4, 4]}
            />
            <Group rotation={72}>
              <Rect x={0} y={-3.5} width={len} height={7} fill="#8a5a2b" stroke="#4d3015" strokeWidth={1} cornerRadius={1.5} />
            </Group>
          </>
        ) : (
          <>
            <Rect x={2} y={-3.5} width={len - 4} height={7} fill="#8a5a2b" stroke="#4d3015" strokeWidth={1} cornerRadius={1.5} />
            <Line points={[len / 2, -3.5, len / 2, 3.5]} stroke="#4d3015" strokeWidth={1} />
            <Circle x={len - 8} y={0} radius={1.7} fill="#e8d28a" />
          </>
        )}
      </Group>
    );
  }

  // Brick wall: a stone-mortar band with staggered courses.
  const step = 14;
  const ticks: number[] = [];
  for (let x = step; x < len; x += step) ticks.push(x);
  return (
    <Group x={(w.x1 + w.x2) / 2} y={(w.y1 + w.y2) / 2} rotation={angle} opacity={opacity}>
      <Rect x={-len / 2} y={-5} width={len} height={10} fill="#9b4a3a" stroke="#5e2b22" strokeWidth={1.5} cornerRadius={1} />
      {/* mortar: one horizontal course line + staggered vertical joints */}
      <Line points={[-len / 2, 0, len / 2, 0]} stroke="#d8b59c" strokeWidth={1} />
      {ticks.map((x, i) => (
        <Line
          key={i}
          points={[-len / 2 + x, i % 2 ? 0 : -5, -len / 2 + x, i % 2 ? 5 : 0]}
          stroke="#d8b59c"
          strokeWidth={1}
        />
      ))}
    </Group>
  );
}
