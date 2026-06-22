import { useEffect, useReducer } from "react";
import { Layer, Circle } from "react-konva";
import { useStore } from "../store";

// Renders transient "look here" pings as expanding, fading rings in board space
// (so they follow pan/zoom). Self-animates via rAF only while pings exist.
const DUR = 1600;

export default function PingLayer() {
  const pings = useStore((s) => s.pings);
  const [, tick] = useReducer((n) => n + 1, 0);

  useEffect(() => {
    if (!pings.length) return;
    let id = 0;
    const loop = () => {
      tick();
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [pings.length]);

  if (!pings.length) return null;
  const now = Date.now();
  return (
    <Layer listening={false}>
      {pings.map((p) => {
        const t = Math.min(1, (now - p.at) / DUR);
        const r = 10 + t * 46;
        const op = 1 - t;
        return (
          <Circle key={p.id} x={p.x} y={p.y} radius={r} stroke={p.color} strokeWidth={3} opacity={op} />
        );
      })}
      {pings.map((p) => {
        const t = Math.min(1, (now - p.at) / DUR);
        return <Circle key={p.id + "c"} x={p.x} y={p.y} radius={4} fill={p.color} opacity={1 - t} />;
      })}
    </Layer>
  );
}
