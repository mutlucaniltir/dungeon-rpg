import { useEffect, useState } from "react";
import { useStore } from "../store";

// Dependency-free dice "throw": tumbling, die-shaped chips that pop in, settle on
// the rolled faces, then fade. Driven by store.lastDice (set wherever dice roll).
const SHAPE: Record<number, string> = {
  4: "polygon(50% 0,100% 100%,0 100%)",
  8: "polygon(50% 0,100% 50%,50% 100%,0 50%)",
  10: "polygon(50% 0,95% 38%,78% 95%,22% 95%,5% 38%)",
  12: "polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)",
  20: "polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)",
  100: "polygon(50% 0,95% 38%,78% 95%,22% 95%,5% 38%)",
};
const COLOR: Record<number, string> = {
  4: "#b3593a", 6: "#9a6b2f", 8: "#3a6ea5", 10: "#5a8f4a", 12: "#7a4fa0", 20: "#8a2f29", 100: "#5a8f4a",
};

const KEYFRAMES = `
@keyframes dice-pop{0%{transform:translateY(44px) scale(.5) rotate(-120deg);opacity:0}15%{opacity:1}
55%{transform:translateY(-8px) scale(1.14) rotate(220deg)}74%{transform:translateY(0) scale(1) rotate(352deg)}
100%{transform:translateY(0) scale(1) rotate(360deg);opacity:1}}
@keyframes dice-tray{0%,68%{opacity:1}100%{opacity:0}}`;

export default function Dice3D() {
  const lastDice = useStore((s) => s.lastDice);
  const [cur, setCur] = useState(lastDice);

  useEffect(() => {
    if (!lastDice) return;
    setCur(lastDice);
    const t = setTimeout(() => setCur((c) => (c?.id === lastDice.id ? null : c)), 1800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastDice?.id]);

  if (!cur) return null;
  const clip = SHAPE[cur.sides];
  const color = COLOR[cur.sides] ?? "#8a2f29";
  const faces = cur.faces.slice(0, 12);
  const crit = cur.sides === 20 && faces.includes(20);
  const fumble = cur.sides === 20 && faces.includes(1);

  return (
    <div
      key={cur.id}
      className="fixed left-1/2 bottom-24 -translate-x-1/2 z-[250] flex items-end gap-2 pointer-events-none"
      style={{ animation: "dice-tray 1.8s forwards" }}
    >
      <style>{KEYFRAMES}</style>
      {faces.map((f, i) => {
        const hot = cur.sides === 20 && f === 20;
        const cold = cur.sides === 20 && f === 1;
        const bg = hot ? "#2f8f4a" : cold ? "#b03a2e" : color;
        return (
          <div
            key={i}
            className="grid place-items-center font-cinzel font-bold text-white"
            style={{
              width: 52,
              height: 52,
              background: `radial-gradient(circle at 35% 28%, rgba(255,255,255,.4), ${bg})`,
              clipPath: clip,
              borderRadius: clip ? undefined : 12,
              boxShadow: "0 6px 16px rgba(0,0,0,.4)",
              fontSize: 19,
              animation: `dice-pop .7s cubic-bezier(.2,.85,.3,1) ${i * 0.06}s both`,
            }}
          >
            <span style={{ marginTop: cur.sides === 4 ? 11 : 0 }}>{f}</span>
          </div>
        );
      })}
      {(crit || fumble) && (
        <span
          className={"font-cinzel text-sm self-center px-2 " + (crit ? "text-good" : "text-bad")}
          style={{ animation: "dice-pop .7s ease .5s both" }}
        >
          {crit ? "NAT 20!" : "NAT 1"}
        </span>
      )}
    </div>
  );
}
