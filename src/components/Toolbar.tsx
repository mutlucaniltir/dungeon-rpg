import { useRef, useState } from "react";
import { useStore } from "../store";
import { useLang } from "../hooks/useLang";
import type { Tool } from "../types";

interface Btn {
  kind: "tool" | "action" | "sep";
  tool?: Tool;
  act?: string;
  icon?: string;
  tk?: string; // i18n key
  gmOnly?: boolean;
}

const BUTTONS: Btn[] = [
  { kind: "tool", tool: "select", icon: "⬚", tk: "tool.select" },
  { kind: "tool", tool: "pan", icon: "✋", tk: "tool.pan" },
  { kind: "tool", tool: "ruler", icon: "📏", tk: "tool.ruler" },
  { kind: "tool", tool: "aoe", icon: "💥", tk: "tool.aoe" },
  { kind: "sep" },
  { kind: "action", act: "image", icon: "🖼️", tk: "tool.image", gmOnly: true },
  { kind: "tool", tool: "text", icon: "🅣", tk: "tool.text" },
  { kind: "tool", tool: "draw", icon: "✏️", tk: "tool.draw" },
  { kind: "tool", tool: "fog", icon: "🌫️", tk: "tool.fog", gmOnly: true },
  { kind: "tool", tool: "grid", icon: "▦", tk: "tool.grid", gmOnly: true },
  { kind: "tool", tool: "wall", icon: "🧱", tk: "tool.wall", gmOnly: true },
  { kind: "tool", tool: "region", icon: "⬡", tk: "tool.region", gmOnly: true },
  { kind: "tool", tool: "pin", icon: "📍", tk: "tool.pin", gmOnly: true },
  { kind: "tool", tool: "weather", icon: "🌦", tk: "tool.weather", gmOnly: true },
  { kind: "action", act: "shot", icon: "📷", tk: "tool.shot" },
  { kind: "sep" },
  { kind: "action", act: "undo", icon: "↶", tk: "tool.undo" },
  { kind: "action", act: "redo", icon: "↷", tk: "tool.redo" },
  { kind: "action", act: "zoomin", icon: "＋", tk: "tool.zoomin" },
  { kind: "action", act: "zoomout", icon: "－", tk: "tool.zoomout" },
];

const KEY = "onlyrpg.toolbar";
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export default function Toolbar({
  onAction,
  isGm,
}: {
  onAction: (act: string) => void;
  isGm: boolean;
}) {
  const tool = useStore((s) => s.tool);
  const setTool = useStore((s) => s.setTool);
  const gmLayer = useStore((s) => s.gmLayer);
  const toggleGmLayer = useStore((s) => s.toggleGmLayer);
  const spellEnforcement = useStore((s) => s.spellEnforcement);
  const setSpellEnforcement = useStore((s) => s.setSpellEnforcement);
  const t = useLang();

  const barRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(() => {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || "null");
      return v && typeof v.x === "number" ? v : null;
    } catch {
      return null;
    }
  });

  const onPointerDown = (e: React.PointerEvent) => {
    const el = barRef.current;
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    el.setPointerCapture(e.pointerId);
    drag.current = { sx: e.clientX, sy: e.clientY, ox: el.offsetLeft, oy: el.offsetTop };
    setPos({ x: el.offsetLeft, y: el.offsetTop });
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    const el = barRef.current;
    if (!d || !el) return;
    const parent = el.offsetParent as HTMLElement | null;
    const pw = parent?.clientWidth ?? window.innerWidth;
    const ph = parent?.clientHeight ?? window.innerHeight;
    setPos({
      x: clamp(d.ox + (e.clientX - d.sx), 0, pw - el.offsetWidth),
      y: clamp(d.oy + (e.clientY - d.sy), 0, ph - el.offsetHeight),
    });
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const el = barRef.current;
    if (!drag.current || !el) return;
    el.releasePointerCapture(e.pointerId);
    drag.current = null;
    try {
      localStorage.setItem(KEY, JSON.stringify({ x: el.offsetLeft, y: el.offsetTop }));
    } catch {
      /* ignore */
    }
  };
  const resetPos = () => {
    setPos(null);
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  };

  return (
    <div
      ref={barRef}
      className={
        "absolute flex items-center gap-1 bg-panel border border-borderc rounded-xl p-1.5 shadow-soft z-30 " +
        (pos ? "" : "left-1/2 bottom-4 -translate-x-1/2")
      }
      style={pos ? { left: pos.x, top: pos.y } : undefined}
    >
      <button
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={resetPos}
        title={t("tool.grip")}
        aria-label={t("tool.grip")}
        className="w-5 h-[38px] grid place-items-center text-muted hover:text-inksoft cursor-move touch-none mr-0.5"
      >
        ⠿
      </button>
      <span className="w-px h-6 bg-borderc mr-1" />

      {isGm && (
        <>
          <button
            title={gmLayer ? t("tool.gmLayerOn") : t("tool.gmLayerOff")}
            onClick={toggleGmLayer}
            className={
              "w-[38px] h-[38px] rounded-lg grid place-items-center text-[17px] " +
              (gmLayer ? "bg-[#efe9ff] text-[#3a2b8c] ring-1 ring-[#7a5cff]" : "text-inksoft hover:bg-panel2")
            }
          >
            {gmLayer ? "🔒" : "🕵️"}
          </button>
          <button
            title={spellEnforcement ? t("tool.spellCheckOn") : t("tool.spellCheckOff")}
            onClick={() => setSpellEnforcement(!spellEnforcement)}
            className={
              "w-[38px] h-[38px] rounded-lg grid place-items-center text-[17px] " +
              (spellEnforcement ? "bg-[#1a2e1a] text-[#86efac] ring-1 ring-[#22c55e]" : "text-inksoft hover:bg-panel2")
            }
          >
            📋
          </button>
          <span className="w-px h-6 bg-borderc mx-1" />
        </>
      )}
      {BUTTONS.map((b, i) => {
        if (b.gmOnly && !isGm) return null;
        if (b.kind === "sep") return <span key={i} className="w-px h-6 bg-borderc mx-1" />;
        const active = b.kind === "tool" && tool === b.tool;
        const label = b.tk ? t(b.tk as Parameters<typeof t>[0]) : "";
        return (
          <button
            key={i}
            title={label}
            onClick={() => (b.kind === "tool" ? setTool(b.tool!) : onAction(b.act!))}
            className={
              "w-[38px] h-[38px] rounded-lg grid place-items-center text-[17px] " +
              (active ? "bg-orangerow text-[#43240f]" : "text-inksoft hover:bg-panel2")
            }
          >
            {b.icon}
          </button>
        );
      })}
    </div>
  );
}
