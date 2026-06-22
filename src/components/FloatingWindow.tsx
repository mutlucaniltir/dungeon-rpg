import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

// Shared z-order counter so the last-touched window comes to the front.
let zTop = 20;

type DragMode = "move" | "e" | "s" | "se";

/**
 * A draggable, resizable floating panel. Position/size persist per `id` in
 * localStorage. Drag by the title bar; resize from the right/bottom edges or
 * the bottom-right corner. The header always stays reachable on screen.
 */
export default function FloatingWindow({
  id,
  title,
  defaultRect,
  minW = 220,
  minH = 140,
  headerRight,
  children,
}: {
  id: string;
  title: string;
  defaultRect: Rect;
  minW?: number;
  minH?: number;
  headerRight?: ReactNode;
  children: ReactNode;
}) {
  const key = "onlyrpg.win." + id;
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ mode: DragMode; sx: number; sy: number; orig: Rect } | null>(null);

  const [rect, setRect] = useState<Rect>(() => {
    try {
      const v = JSON.parse(localStorage.getItem(key) || "null");
      if (v && typeof v.x === "number" && typeof v.w === "number") return v as Rect;
    } catch {
      /* ignore bad stored value */
    }
    return defaultRect;
  });
  const [z, setZ] = useState(() => ++zTop);

  const persist = useCallback((r: Rect) => localStorage.setItem(key, JSON.stringify(r)), [key]);

  const parentSize = () => {
    const p = ref.current?.offsetParent as HTMLElement | null;
    return { w: p?.clientWidth ?? window.innerWidth, h: p?.clientHeight ?? window.innerHeight };
  };

  // Keep the window inside the stage if the viewport shrinks.
  useEffect(() => {
    const onResize = () => {
      const ps = parentSize();
      setRect((r) => {
        const w = Math.min(r.w, ps.w - 8);
        const h = Math.min(r.h, ps.h - 8);
        const x = clamp(r.x, 0, Math.max(0, ps.w - 60));
        const y = clamp(r.y, 0, Math.max(0, ps.h - 34));
        return { x, y, w, h };
      });
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const startDrag = (mode: DragMode) => (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { mode, sx: e.clientX, sy: e.clientY, orig: { ...rect } };
    setZ(++zTop);
  };

  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.sx;
    const dy = e.clientY - d.sy;
    const ps = parentSize();
    let { x, y, w, h } = d.orig;
    if (d.mode === "move") {
      // keep at least a corner of the header on screen so it's always grabbable
      x = clamp(d.orig.x + dx, 0, Math.max(0, ps.w - 60));
      y = clamp(d.orig.y + dy, 0, Math.max(0, ps.h - 34));
    } else {
      if (d.mode.includes("e")) w = clamp(d.orig.w + dx, minW, ps.w - x);
      if (d.mode.includes("s")) h = clamp(d.orig.h + dy, minH, ps.h - y);
    }
    setRect({ x, y, w, h });
  };

  const endDrag = (e: React.PointerEvent) => {
    if (!drag.current) return;
    (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    drag.current = null;
    persist(rect);
  };

  const handleProps = {
    onPointerMove: onMove,
    onPointerUp: endDrag,
    onPointerCancel: endDrag,
  };

  return (
    <div
      ref={ref}
      className="absolute bg-panel border border-borderc rounded-xl shadow-soft flex flex-col overflow-hidden"
      style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h, zIndex: z }}
      onPointerDown={() => setZ(++zTop)}
    >
      <div
        onPointerDown={startDrag("move")}
        {...handleProps}
        className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-panel2 border-b border-borderc cursor-move select-none flex-shrink-0 touch-none"
      >
        <span className="font-cinzel text-[11.5px] text-inksoft tracking-widest truncate">{title}</span>
        {headerRight}
      </div>

      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">{children}</div>

      {/* resize handles */}
      <div
        onPointerDown={startDrag("e")}
        {...handleProps}
        className="absolute top-7 right-0 w-1.5 bottom-2 cursor-ew-resize touch-none"
      />
      <div
        onPointerDown={startDrag("s")}
        {...handleProps}
        className="absolute bottom-0 left-2 right-2 h-1.5 cursor-ns-resize touch-none"
      />
      <div
        onPointerDown={startDrag("se")}
        {...handleProps}
        className="absolute bottom-0 right-0 w-3.5 h-3.5 cursor-nwse-resize touch-none"
      />
    </div>
  );
}
