import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Stage,
  Layer,
  Line,
  Image as KonvaImage,
  Circle,
  Rect,
  Label,
  Tag,
  Text,
  Shape,
} from "react-konva";
import useImage from "use-image";
import type Konva from "konva";
import type { KonvaEventObject } from "konva/lib/Node";
import { useStore } from "../store";
import { DEFAULT_VISION, GRID } from "../types";
import type { AoeShape, MapPin, SceneRegion, WeatherType } from "../types";
import { blockingSegs, pointInPolygon, visibilityPolygon, type Pt as VPt } from "../utils/vision";
import { isAnimated, isVideo } from "../utils/animated";
import { uploadAsset } from "../lib/storage";
import { loadExplored, saveExplored } from "../lib/exploredFog";
import { fetchExploredFog, upsertExploredFog } from "../lib/db";
import { CANVAS } from "../lib/theme";
import TokenNode from "./TokenNode";
import TokenMenu from "./TokenMenu";
import TokenHud, { type DragAction } from "./TokenHud";
import Toolbar from "./Toolbar";
import WallNode from "./WallNode";
import PingLayer from "./PingLayer";
import { broadcastPing } from "../lib/realtime";

const COLS = 40;
const ROWS = 30;
const BOARD_W = COLS * GRID;
const BOARD_H = ROWS * GRID;
const DRAW_COLOR = "#b3473d";

// Best-effort max range (feet) for a dragged weapon/spell, for the live readout.
function actionRangeFeet(a: DragAction): number | null {
  const s = a.kind === "attack" ? a.atk.range ?? "" : a.spell.range;
  if (!s) return a.kind === "attack" ? 5 : null;
  if (/touch/i.test(s)) return 5;
  if (/self/i.test(s)) return 0;
  const m = s.match(/\d+/);
  return m ? Number(m[0]) : a.kind === "attack" ? 5 : null;
}

interface Pt {
  x: number;
  y: number;
}

const PIN_ICONS = ["📍", "⚠️", "🔑", "🚪", "💎", "🏺", "🗝️", "📜", "🧿", "⚔️", "🛡️", "🔥"];

function PinPopup({ pin, sx, sy, isGm, journal, onSave, onDelete, onClose }: {
  pin: MapPin;
  sx: number;
  sy: number;
  isGm: boolean;
  journal: import("../types").JournalEntry[];
  onSave: (p: MapPin) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const [editing, setEditing] = React.useState(isGm && pin.label === "New Pin");
  const [label, setLabel] = React.useState(pin.label);
  const [desc, setDesc] = React.useState(pin.description ?? "");
  const [icon, setIcon] = React.useState(pin.icon);
  const [visible, setVisible] = React.useState(pin.visible);
  const [journalId, setJournalId] = React.useState(pin.journalId ?? "");

  const linked = journal.find((j) => j.id === pin.journalId);

  function save() {
    onSave({ ...pin, label, description: desc || undefined, icon, visible, journalId: journalId || undefined });
    setEditing(false);
  }

  const LEFT_MARGIN = 200;
  const left = sx + LEFT_MARGIN > window.innerWidth ? sx - LEFT_MARGIN - 20 : sx + 20;

  return (
    <div
      className="absolute z-50 w-[200px] bg-panel border border-borderc rounded-xl shadow-soft text-[12px]"
      style={{ left, top: Math.min(sy, window.innerHeight - 320) }}
    >
      <div className="flex items-center gap-1.5 px-2.5 pt-2.5 pb-1.5 border-b border-borderc">
        <span className="text-[16px]">{editing ? icon : pin.icon}</span>
        <span className="flex-1 font-cinzel font-semibold text-[13px] truncate">{editing ? label || "Pin" : pin.label}</span>
        {isGm && !editing && (
          <button onClick={() => setEditing(true)} className="text-muted hover:text-ink text-[11px] px-1">✏️</button>
        )}
        <button onClick={onClose} className="text-muted hover:text-ink text-[11px] px-1">✕</button>
      </div>

      {editing ? (
        <div className="p-2.5 flex flex-col gap-2">
          <div>
            <label className="text-muted block mb-0.5">Label</label>
            <input
              autoFocus
              className="w-full bg-panel2 border border-borderc rounded px-1.5 py-0.5 text-ink"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </div>
          <div>
            <label className="text-muted block mb-0.5">Icon</label>
            <div className="flex flex-wrap gap-1">
              {PIN_ICONS.map((ic) => (
                <button
                  key={ic}
                  onClick={() => setIcon(ic)}
                  className={"w-7 h-7 rounded text-[14px] border " + (icon === ic ? "border-[#e0934a] bg-orangerow" : "border-borderc bg-panel2")}
                >{ic}</button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-muted block mb-0.5">Description</label>
            <textarea
              className="w-full bg-panel2 border border-borderc rounded px-1.5 py-0.5 text-ink resize-none"
              rows={3}
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="What players see here…"
            />
          </div>
          {journal.length > 0 && (
            <div>
              <label className="text-muted block mb-0.5">Link journal entry</label>
              <select
                className="w-full bg-panel2 border border-borderc rounded px-1.5 py-0.5 text-ink"
                value={journalId}
                onChange={(e) => setJournalId(e.target.value)}
              >
                <option value="">— none —</option>
                {journal.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
              </select>
            </div>
          )}
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} />
            <span className="text-inksoft">Visible to players</span>
          </label>
          <div className="flex gap-1.5 mt-1">
            <button onClick={save} className="flex-1 bg-maroon text-[#f7e9d5] rounded py-1 font-cinzel text-[11px]">Save</button>
            <button onClick={() => setEditing(false)} className="flex-1 bg-panel2 border border-borderc rounded py-1 text-[11px]">Cancel</button>
          </div>
          <button onClick={onDelete} className="w-full text-[10px] text-muted hover:text-red-400 text-center py-0.5">
            Delete pin
          </button>
        </div>
      ) : (
        <div className="p-2.5">
          {pin.description && (
            <p className="text-inksoft leading-relaxed mb-2 whitespace-pre-wrap">{pin.description}</p>
          )}
          {linked && (
            <div className="border border-borderc rounded p-1.5 bg-panel2 text-[11px]">
              <div className="font-cinzel text-ink mb-0.5">{linked.title}</div>
              <div className="text-muted line-clamp-3 whitespace-pre-wrap">{linked.body}</div>
            </div>
          )}
          {!pin.description && !linked && (
            <p className="text-muted italic">{isGm ? "Click ✏️ to add a description." : "No description."}</p>
          )}
          {isGm && (
            <button onClick={onDelete} className="mt-2 w-full text-[10px] text-muted hover:text-red-400 text-center">
              Delete pin
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function MapBoard({ mobile = false }: { mobile?: boolean } = {}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const pinchRef = useRef(0);
  const stageRef = useRef<Konva.Stage>(null);
  const mapFileInput = useRef<HTMLInputElement>(null);
  const fogLayerRef = useRef<Konva.Layer>(null);
  const weatherCanvasRef = useRef<HTMLCanvasElement>(null);
  type WPart = { x: number; y: number; vx: number; vy: number; size: number; alpha: number; phase: number };
  const weatherParts = useRef<WPart[]>([]);
  const [size, setSize] = useState({ w: 800, h: 600 });
  const [scale, setScale] = useState(1);
  // Stage pan offset, mirrored from Konva so the DOM token HUD can follow.
  const [view, setView] = useState({ x: 0, y: 0 });

  const tool = useStore((s) => s.tool);
  const setTool = useStore((s) => s.setTool);
  const isGm = useStore((s) => s.isGm);
  const canEdit = useStore((s) => s.canEdit);
  const showToast = useStore((s) => s.showToast);
  const mapTokens = useStore((s) => s.mapTokens);
  const combatants = useStore((s) => s.combatants);
  const activeId = useStore((s) => s.activeId);
  const select = useStore((s) => s.select);
  const selectedId = useStore((s) => s.selectedId);
  const hudEnabled = useStore((s) => s.hudEnabled);
  const performAttack = useStore((s) => s.performAttack);
  const castSpell = useStore((s) => s.castSpell);
  const moveToken = useStore((s) => s.moveToken);
  const setSceneMap = useStore((s) => s.setSceneMap);
  const mapImage = useStore((s) => s.mapImage);
  const gridVisible = useStore((s) => s.gridVisible);
  const fogEnabled = useStore((s) => s.fogEnabled);
  const fogRevealed = useStore((s) => s.fogRevealed);
  const applyFog = useStore((s) => s.applyFog);
  const grid = useStore((s) => s.grid);
  const setGrid = useStore((s) => s.setGrid);
  const walls = useStore((s) => s.walls);
  const losEnabled = useStore((s) => s.losEnabled);
  const addWall = useStore((s) => s.addWall);
  const removeWall = useStore((s) => s.removeWall);
  const toggleDoor = useStore((s) => s.toggleDoor);
  const clearAllWalls = useStore((s) => s.clearAllWalls);
  const setLos = useStore((s) => s.setLos);
  const lights = useStore((s) => s.lights);
  const dark = useStore((s) => s.dark);
  const addLight = useStore((s) => s.addLight);
  const removeLight = useStore((s) => s.removeLight);
  const clearAllLights = useStore((s) => s.clearAllLights);
  const setDark = useStore((s) => s.setDark);
  const weather = useStore((s) => s.weather);
  const setWeather = useStore((s) => s.setWeather);
  const rollAoeDamage = useStore((s) => s.rollAoeDamage);
  const regions = useStore((s) => s.regions);
  const addRegion = useStore((s) => s.addRegion);
  const pins = useStore((s) => s.pins);
  const addPin = useStore((s) => s.addPin);
  const savePin = useStore((s) => s.savePin);
  const removePin = useStore((s) => s.removePin);
  const journal = useStore((s) => s.journal);
  const showPing = useStore((s) => s.showPing);
  const myCharacter = useStore((s) => s.myCharacter);
  const userId = useStore((s) => s.userId);
  const sceneId = useStore((s) => s.sceneId);
  const theme = useStore((s) => s.theme);
  const gridColor = (CANVAS[theme] ?? CANVAS.obsidian).grid;
  const losLayerRef = useRef<Konva.Layer>(null);

  // Per-scene grid alignment. `cell` is px-per-square; `ox/oy` shift the grid
  // so it lines up with an uploaded map. The board's world size stays fixed.
  const cell = grid.size;
  const ox = grid.offsetX;
  const oy = grid.offsetY;

  // synced annotations (Phase 8)
  const annos = useStore((s) => s.annos);
  const addAnno = useStore((s) => s.addAnno);
  const undoAnno = useStore((s) => s.undoAnno);
  const redoAnno = useStore((s) => s.redoAnno);

  // Animated map background: use a video element for .webm/.mp4, useImage for others.
  const mapIsVideo = isVideo(mapImage ?? "");
  const [mapImg] = useImage(mapIsVideo ? "" : (mapImage || ""), "anonymous");
  const [videoMapEl, setVideoMapEl] = useState<HTMLVideoElement | null>(null);
  useEffect(() => {
    if (!mapIsVideo || !mapImage) { setVideoMapEl(null); return; }
    const v = document.createElement("video");
    v.src = mapImage;
    v.loop = true;
    v.muted = true;
    v.playsInline = true;
    v.crossOrigin = "anonymous";
    v.onloadedmetadata = () => setVideoMapEl(v);
    v.play().catch(() => {});
    return () => { v.pause(); v.src = ""; setVideoMapEl(null); };
  }, [mapImage, mapIsVideo]);

  const mapEl = mapIsVideo ? videoMapEl : mapImg;
  const mapW = BOARD_W;
  const mapH = mapEl
    ? mapIsVideo && videoMapEl
      ? BOARD_W * (videoMapEl.videoHeight / (videoMapEl.videoWidth || 1))
      : BOARD_W * ((mapImg?.height ?? 1) / (mapImg?.width ?? 1))
    : 0;

  // RAF loop to animate video/GIF map backgrounds and video tokens.
  const hasAnimatedContent = isAnimated(mapImage ?? "") || combatants.some((c) => isAnimated(c.img ?? ""));
  useEffect(() => {
    if (!hasAnimatedContent) return;
    let rafId: number;
    const tick = () => { stageRef.current?.batchDraw(); rafId = requestAnimationFrame(tick); };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [hasAnimatedContent]);

  // P5: Weather particle system — init particles when weather or canvas size changes.
  useEffect(() => {
    const w = size.w, h = size.h;
    if (!weather) { weatherParts.current = []; return; }
    const counts: Record<WeatherType, number> = { rain: 220, snow: 140, fog: 12, ash: 110, embers: 70 };
    const count = counts[weather];
    weatherParts.current = Array.from({ length: count }, () => {
      const p: WPart = { x: Math.random() * w, y: Math.random() * h, vx: 0, vy: 0, size: 1, alpha: 1, phase: Math.random() * Math.PI * 2 };
      if (weather === "rain") {
        p.vy = 8 + Math.random() * 6; p.vx = 2 + Math.random() * 2; p.size = 1 + Math.random();
      } else if (weather === "snow") {
        p.vy = 0.8 + Math.random() * 1.5; p.size = 2 + Math.random() * 2; p.alpha = 0.7 + Math.random() * 0.3;
      } else if (weather === "fog") {
        p.vy = 0.15 + Math.random() * 0.2; p.vx = 0.1 + Math.random() * 0.3; p.size = 90 + Math.random() * 110; p.alpha = 0.04 + Math.random() * 0.05;
      } else if (weather === "ash") {
        p.vy = 0.4 + Math.random() * 0.8; p.vx = -0.2 + Math.random() * 0.4; p.size = 1 + Math.random() * 1.5; p.alpha = 0.45 + Math.random() * 0.45;
      } else if (weather === "embers") {
        p.vy = -(0.4 + Math.random() * 1.2); p.vx = -0.3 + Math.random() * 0.6; p.size = 1.5 + Math.random() * 2; p.alpha = 0.6 + Math.random() * 0.4;
      }
      return p;
    });
  }, [weather, size.w, size.h]);

  // P5: RAF draw loop for weather canvas overlay.
  useEffect(() => {
    if (!weather) return;
    const canvas = weatherCanvasRef.current;
    if (!canvas) return;
    const w = size.w, h = size.h;
    let running = true;
    const draw = () => {
      if (!running) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) { requestAnimationFrame(draw); return; }
      ctx.clearRect(0, 0, w, h);
      for (const p of weatherParts.current) {
        p.phase += 0.02;
        if (weather === "rain") {
          p.x += p.vx; p.y += p.vy;
          if (p.y > h + 10) { p.y = -10 - Math.random() * 30; p.x = Math.random() * (w + 80) - 40; }
          ctx.save(); ctx.globalAlpha = 0.55; ctx.strokeStyle = "#aecde8"; ctx.lineWidth = p.size;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 2, p.y - p.vy * 2); ctx.stroke(); ctx.restore();
        } else if (weather === "snow") {
          p.x += Math.sin(p.phase) * 0.5; p.y += p.vy;
          if (p.y > h + 10) { p.y = -10; p.x = Math.random() * w; }
          ctx.save(); ctx.globalAlpha = p.alpha; ctx.fillStyle = "#ffffff";
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        } else if (weather === "fog") {
          p.x += p.vx; p.y += Math.sin(p.phase * 0.1) * 0.3;
          if (p.x > w + p.size) { p.x = -p.size; p.y = Math.random() * h; }
          const grd = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
          grd.addColorStop(0, `rgba(190,190,200,${p.alpha})`); grd.addColorStop(1, "rgba(190,190,200,0)");
          ctx.save(); ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        } else if (weather === "ash") {
          p.x += p.vx + Math.sin(p.phase) * 0.35; p.y += p.vy;
          if (p.y > h + 10) { p.y = -10; p.x = Math.random() * w; }
          ctx.save(); ctx.globalAlpha = p.alpha; ctx.fillStyle = "#b8a898";
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        } else if (weather === "embers") {
          p.x += p.vx + Math.sin(p.phase) * 0.8; p.y += p.vy;
          if (p.y < -10) { p.y = h + 10; p.x = Math.random() * w; }
          ctx.save();
          ctx.globalAlpha = p.alpha * (0.5 + 0.5 * Math.abs(Math.sin(p.phase * 2)));
          ctx.fillStyle = `hsl(${15 + (p.phase * 10) % 25},100%,60%)`;
          ctx.shadowBlur = 7; ctx.shadowColor = "#ff5500";
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        }
      }
      requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
    return () => { running = false; };
  }, [weather, size.w, size.h]);

  // Measure-on-movement: track the dragged token's start/current cell.
  const [dragInfo, setDragInfo] = useState<{
    id: string;
    startCx: number;
    startCy: number;
    curCx: number;
    curCy: number;
  } | null>(null);

  const [measStart, setMeasStart] = useState<Pt | null>(null);
  const [measEnd, setMeasEnd] = useState<Pt | null>(null);

  const [draft, setDraft] = useState<number[] | null>(null);

  const [fogMode, setFogMode] = useState<"reveal" | "hide">("reveal");
  const [painting, setPainting] = useState(false);

  // AoE template tool (transient/local, like the ruler)
  const [aoeShape, setAoeShape] = useState<AoeShape>("circle");
  const [aoeSize, setAoeSize] = useState(20); // feet
  const [aoeWidth, setAoeWidth] = useState(5); // feet (line)
  const [aoeOrigin, setAoeOrigin] = useState<Pt | null>(null);
  const [aoePointer, setAoePointer] = useState<Pt | null>(null);
  const [aoeDmgFormula, setAoeDmgFormula] = useState(""); // S6: damage formula for AoE roll

  // Wall / dynamic-lighting tool (GM)
  const [wallMode, setWallMode] = useState<"wall" | "door" | "light" | "erase">("wall");
  const [wallStart, setWallStart] = useState<Pt | null>(null);
  const [wallEnd, setWallEnd] = useState<Pt | null>(null);
  const [lightRadius, setLightRadius] = useState(20);     // bright-light radius (feet)
  const [lightDimRadius, setLightDimRadius] = useState(40); // dim-light radius (feet)
  const [lightColor, setLightColor] = useState("#f97316"); // default: torch orange
  const [lightFlicker, setLightFlicker] = useState(true);  // default: on (torch)

  // Flicker animation — updates ~15fps when any light has flicker enabled
  const [flickerTime, setFlickerTime] = useState(0);

  // Region drawing tool — accumulate vertices, double-click to close polygon
  const [regionDraft, setRegionDraft] = useState<Pt[]>([]);
  const [regionCursor, setRegionCursor] = useState<Pt | null>(null);

  // Pin popup — shown when a pin is clicked
  const [pinPopup, setPinPopup] = useState<{ pin: MapPin; sx: number; sy: number } | null>(null);

  // Explorer fog (D3): grid cells this client has seen on the current scene.
  const exploredRef = useRef<{ scene: string | null; cells: Set<string> }>({ scene: null, cells: new Set() });
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [exploredTick, setExploredTick] = useState(0);

  // right-click token menu (Phase 8)
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null);

  // in-canvas text entry (replaces the unreliable native prompt)
  const [textDraft, setTextDraft] = useState<{ sx: number; sy: number; bx: number; by: number } | null>(null);
  const [textVal, setTextVal] = useState("");

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setTool("select");
        setMeasStart(null);
        setMeasEnd(null);
        setDraft(null);
        setTextDraft(null);
        setMenu(null);
        setAoeOrigin(null);
        setAoePointer(null);
        setWallStart(null);
        setWallEnd(null);
        setRegionDraft([]);
        setRegionCursor(null);
        setPinPopup(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setTool]);

  // Konva does not always redraw a custom Shape when only its sceneFunc closure
  // changes, so force the fog layer to repaint whenever fog state changes.
  useEffect(() => {
    fogLayerRef.current?.batchDraw();
  }, [fogEnabled, fogRevealed, cell, ox, oy]);

  const snap = (p: Pt): Pt => ({
    x: ox + Math.round((p.x - ox) / cell) * cell,
    y: oy + Math.round((p.y - oy) / cell) * cell,
  });

  // Nearest wall/door to a board point (for erase / door-toggle clicks).
  const nearestWall = (p: Pt) => {
    let best: { id: string; kind: string; d: number } | null = null;
    for (const w of walls) {
      const vx = w.x2 - w.x1;
      const vy = w.y2 - w.y1;
      const len2 = vx * vx + vy * vy || 1;
      let t = ((p.x - w.x1) * vx + (p.y - w.y1) * vy) / len2;
      t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(p.x - (w.x1 + t * vx), p.y - (w.y1 + t * vy));
      if (!best || d < best.d) best = { id: w.id, kind: w.kind, d };
    }
    return best && best.d <= 14 ? best : null;
  };

  const nearestLight = (p: Pt) => {
    let best: { id: string; d: number } | null = null;
    for (const l of lights) {
      const d = Math.hypot(p.x - l.x, p.y - l.y);
      if (!best || d < best.d) best = { id: l.id, d };
    }
    return best && best.d <= 18 ? best : null;
  };

  const stagePointer = (e: KonvaEventObject<MouseEvent>): { screen: Pt; board: Pt } | null => {
    const stage = e.target.getStage();
    if (!stage) return null;
    const p = stage.getPointerPosition();
    if (!p) return null;
    return { screen: { x: p.x, y: p.y }, board: { x: (p.x - stage.x()) / scale, y: (p.y - stage.y()) / scale } };
  };

  const screenshot = () => {
    const stage = stageRef.current;
    if (!stage) return;
    try {
      const uri = stage.toDataURL({ pixelRatio: 2 });
      const a = document.createElement("a");
      a.download = "onlyrpg-scene.png";
      a.href = uri;
      a.click();
      showToast("Screenshot saved");
    } catch {
      showToast("Screenshot blocked by image security");
    }
  };

  const handleAction = (act: string) => {
    if (act === "zoomin") setScale((s) => Math.min(2.5, +(s * 1.2).toFixed(3)));
    else if (act === "zoomout") setScale((s) => Math.max(0.4, +(s / 1.2).toFixed(3)));
    else if (act === "shot") screenshot();
    else if (act === "undo") undoAnno();
    else if (act === "redo") redoAnno();
    else if (act === "image") {
      if (!isGm) return showToast("Only the GM can change the map");
      mapFileInput.current?.click();
    }
  };

  // Every cell that covers the board for the current grid (fog is a whitelist of
  // *visible* cells, so hiding part of a visible map = "reveal all, minus this").
  const allCells = (): string[] => {
    const out: string[] = [];
    const i0 = Math.floor((0 - ox) / cell);
    const i1 = Math.ceil((BOARD_W - ox) / cell);
    const j0 = Math.floor((0 - oy) / cell);
    const j1 = Math.ceil((BOARD_H - oy) / cell);
    for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) out.push(i + "," + j);
    return out;
  };

  const paintFogAt = (bp: Pt) => {
    if (bp.x < 0 || bp.y < 0 || bp.x > BOARD_W || bp.y > BOARD_H) return;
    const cx = Math.floor((bp.x - ox) / cell);
    const cy = Math.floor((bp.y - oy) / cell);
    const key = cx + "," + cy;
    const st = useStore.getState();
    if (fogMode === "reveal") {
      if (!st.fogRevealed.includes(key)) applyFog(true, [...st.fogRevealed, key], false);
    } else {
      // Hide. If fog isn't on yet, the map is fully visible — turn it on with
      // everything revealed first, then carve this cell out so only it goes dark.
      if (!st.fogEnabled) {
        applyFog(true, allCells().filter((k) => k !== key), false);
      } else if (st.fogRevealed.includes(key)) {
        applyFog(true, st.fogRevealed.filter((k) => k !== key), false);
      }
    }
  };

  // Middle-mouse drag pans the map from any tool (window listeners so the drag
  // keeps working even if the cursor leaves the canvas).
  const panRef = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null);
  const [panning, setPanning] = useState(false);
  const onPanMove = useCallback((ev: MouseEvent) => {
    const p = panRef.current;
    const stage = stageRef.current;
    if (!p || !stage) return;
    stage.position({ x: p.ox + (ev.clientX - p.sx), y: p.oy + (ev.clientY - p.sy) });
    setView({ x: stage.x(), y: stage.y() });
  }, []);
  const endPan = useCallback(() => {
    panRef.current = null;
    setPanning(false);
    window.removeEventListener("mousemove", onPanMove);
    window.removeEventListener("mouseup", endPan);
  }, [onPanMove]);
  const beginPan = useCallback((ev: MouseEvent) => {
    const stage = stageRef.current;
    if (!stage) return;
    panRef.current = { sx: ev.clientX, sy: ev.clientY, ox: stage.x(), oy: stage.y() };
    setPanning(true);
    window.addEventListener("mousemove", onPanMove);
    window.addEventListener("mouseup", endPan);
  }, [onPanMove, endPan]);
  useEffect(() => endPan, [endPan]); // clean up listeners on unmount

  // Mouse-wheel zooms toward the cursor.
  const onWheel = (e: KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;
    const pointer = stage.getPointerPosition();
    if (!pointer) return;
    const old = scale;
    const factor = 1.1;
    const next = Math.max(0.3, Math.min(3, e.evt.deltaY > 0 ? old / factor : old * factor));
    if (next === old) return;
    const mx = (pointer.x - stage.x()) / old;
    const my = (pointer.y - stage.y()) / old;
    stage.position({ x: pointer.x - mx * next, y: pointer.y - my * next });
    setScale(next);
    setView({ x: stage.x(), y: stage.y() });
  };

  // ---- Drag-to-target attacks / spells (from the token HUD onto an enemy) ----
  const [atkDrag, setAtkDrag] = useState<{ attackerId: string; action: DragAction; sx: number; sy: number; overId: string | null } | null>(null);

  // World point → token id under it (within its footprint radius).
  const tokenAt = (wx: number, wy: number): string | null => {
    for (const t of mapTokens) {
      const cb = combatants.find((k) => k.id === t.ref);
      if (!cb) continue;
      const tx = ox + t.cx * cell;
      const ty = oy + t.cy * cell;
      if (Math.hypot(wx - tx, wy - ty) <= cell * 0.36 * (cb.size ?? 1) + 4) return cb.id;
    }
    return null;
  };
  const beginDrag = (attackerId: string, action: DragAction, clientX: number, clientY: number) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    setAtkDrag({ attackerId, action, sx: clientX - (rect?.left ?? 0), sy: clientY - (rect?.top ?? 0), overId: null });
  };
  const onWrapPointerMove = (e: React.PointerEvent) => {
    if (!atkDrag) return;
    const rect = wrapRef.current!.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const overId = tokenAt((sx - view.x) / scale, (sy - view.y) / scale);
    setAtkDrag((d) => (d ? { ...d, sx, sy, overId } : d));
  };
  const onWrapPointerUp = (e: React.PointerEvent) => {
    if (!atkDrag) return;
    const rect = wrapRef.current!.getBoundingClientRect();
    const targetId = tokenAt((e.clientX - rect.left - view.x) / scale, (e.clientY - rect.top - view.y) / scale);
    const d = atkDrag;
    setAtkDrag(null);
    if (!targetId || targetId === d.attackerId) {
      showToast(d.action.kind === "spell" ? "Release on a target to cast" : "Release on a target to attack");
      return;
    }
    if (d.action.kind === "attack") performAttack(d.attackerId, targetId, d.action.atk);
    else castSpell(d.attackerId, d.action.spell, d.action.slot, targetId);
  };

  const onDown = (e: KonvaEventObject<MouseEvent>) => {
    if (e.evt.button === 1) {
      // middle button → pan, regardless of the active tool
      e.evt.preventDefault();
      beginPan(e.evt);
      return;
    }
    if (e.evt.button === 2) return; // right-click is for token menus
    const pos = stagePointer(e);
    if (!pos) return;
    const bp = pos.board;
    // Alt-click anywhere drops a "look here" ping for the whole table.
    if (e.evt.altKey) {
      const p = {
        id: "ping" + Date.now() + Math.random().toString(36).slice(2, 6),
        x: bp.x,
        y: bp.y,
        color: myCharacter()?.color || "#e0934a",
        at: Date.now(),
      };
      showPing(p);
      broadcastPing(p);
      return;
    }
    if (tool === "ruler") {
      setMeasStart(snap(bp));
      setMeasEnd(snap(bp));
    } else if (tool === "draw") {
      setDraft([bp.x, bp.y]);
    } else if (tool === "text") {
      setTextDraft({ sx: pos.screen.x, sy: pos.screen.y, bx: bp.x, by: bp.y });
      setTextVal("");
    } else if (tool === "fog" && isGm) {
      setPainting(true);
      paintFogAt(bp);
    } else if (tool === "aoe") {
      setAoeOrigin(snap(bp));
      setAoePointer(bp);
    } else if (tool === "wall" && isGm) {
      const sp = snap(bp);
      setWallStart(sp);
      setWallEnd(sp);
    } else if (tool === "region" && isGm) {
      // double-click detected via dblclick event on Stage; here just track single clicks
      setRegionDraft((prev) => [...prev, bp]);
    } else if (tool === "pin" && isGm) {
      const newPin: MapPin = {
        id: crypto.randomUUID(),
        x: bp.x,
        y: bp.y,
        label: "New Pin",
        icon: "📍",
        visible: true,
      };
      addPin(newPin);
      setPinPopup({ pin: newPin, sx: pos.screen.x, sy: pos.screen.y });
    }
  };
  const onMove = (e: KonvaEventObject<MouseEvent>) => {
    const pos = stagePointer(e);
    if (!pos) return;
    const bp = pos.board;
    if (tool === "ruler" && measStart) setMeasEnd(snap(bp));
    else if (tool === "draw" && draft) setDraft((p) => (p ? p.concat([bp.x, bp.y]) : p));
    else if (tool === "fog" && isGm && painting) paintFogAt(bp);
    else if (tool === "aoe" && aoeOrigin && e.evt.buttons & 1) setAoePointer(bp);
    else if (tool === "wall" && wallStart && e.evt.buttons & 1) setWallEnd(snap(bp));
    else if (tool === "region" && isGm) setRegionCursor(bp);
  };
  const onUp = () => {
    if (tool === "ruler") setMeasStart(null);
    if (tool === "draw" && draft) {
      if (draft.length >= 4)
        addAnno({ kind: "line", points: draft, color: DRAW_COLOR, width: 3 });
      setDraft(null);
    }
    if (tool === "fog" && painting) {
      setPainting(false);
      const st = useStore.getState();
      applyFog(st.fogEnabled, st.fogRevealed, true); // persist once at end of stroke
    }
    if (tool === "wall" && isGm && wallStart && wallEnd) {
      const moved = Math.hypot(wallEnd.x - wallStart.x, wallEnd.y - wallStart.y);
      if (moved >= cell * 0.2) {
        if (wallMode === "wall" || wallMode === "door")
          addWall({ kind: wallMode, x1: wallStart.x, y1: wallStart.y, x2: wallEnd.x, y2: wallEnd.y });
      } else if (wallMode === "light") {
        addLight(wallStart.x, wallStart.y, lightRadius, {
          dimRadius: lightDimRadius !== lightRadius * 2 ? lightDimRadius : undefined,
          color: lightColor,
          flicker: lightFlicker,
        });
      } else if (wallMode === "erase") {
        // remove whichever is closer — a light or a wall segment
        const nl = nearestLight(wallStart);
        const nw = nearestWall(wallStart);
        if (nl && (!nw || nl.d <= nw.d)) removeLight(nl.id);
        else if (nw) removeWall(nw.id);
      } else {
        // a click in wall/door mode on a door → toggle it
        const nw = nearestWall(wallStart);
        if (nw && nw.kind === "door") toggleDoor(nw.id);
      }
      setWallStart(null);
      setWallEnd(null);
    }
  };

  // Two-finger pinch zoom (mobile), about the pinch centre.
  const onTouchMove = (e: KonvaEventObject<TouchEvent>) => {
    const touches = e.evt.touches;
    if (touches.length !== 2) return;
    e.evt.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;
    stage.stopDrag();
    const a = touches[0];
    const b = touches[1];
    const dist = Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY);
    if (!pinchRef.current) {
      pinchRef.current = dist;
      return;
    }
    const rect = stage.container().getBoundingClientRect();
    const cx = (a.clientX + b.clientX) / 2 - rect.left;
    const cy = (a.clientY + b.clientY) / 2 - rect.top;
    const old = scale;
    const next = Math.max(0.3, Math.min(3, old * (dist / pinchRef.current)));
    const ptx = (cx - stage.x()) / old;
    const pty = (cy - stage.y()) / old;
    stage.position({ x: cx - ptx * next, y: cy - pty * next });
    setScale(next);
    setView({ x: stage.x(), y: stage.y() });
    pinchRef.current = dist;
  };
  const onTouchEnd = () => {
    pinchRef.current = 0;
  };

  const commitText = () => {
    if (textDraft && textVal.trim())
      addAnno({ kind: "text", x: textDraft.bx, y: textDraft.by, text: textVal.trim(), color: "#3c2a1e" });
    setTextDraft(null);
    setTextVal("");
  };

  const handleMapFile = async (f: File) => {
    try {
      const url = await uploadAsset(f);
      setSceneMap(url);
    } catch (e: any) {
      showToast("Upload failed: " + (e?.message || "check storage setup"));
    }
  };

  // Grid is aligned: lines every `cell` px starting from the offset, drawn
  // across the whole board (and brighter while the GM is aligning it).
  const lines = [];
  if (gridVisible || tool === "grid") {
    const stroke = tool === "grid" ? "rgba(122,92,255,.55)" : gridColor;
    const iStart = Math.floor((0 - ox) / cell);
    const iEnd = Math.ceil((BOARD_W - ox) / cell);
    for (let i = iStart; i <= iEnd; i++) {
      const x = ox + i * cell;
      lines.push(<Line key={"v" + i} points={[x, 0, x, BOARD_H]} stroke={stroke} strokeWidth={1} />);
    }
    const jStart = Math.floor((0 - oy) / cell);
    const jEnd = Math.ceil((BOARD_H - oy) / cell);
    for (let j = jStart; j <= jEnd; j++) {
      const y = oy + j * cell;
      lines.push(<Line key={"h" + j} points={[0, y, BOARD_W, y]} stroke={stroke} strokeWidth={1} />);
    }
  }

  const cells = measStart && measEnd ? Math.round(Math.hypot(measEnd.x - measStart.x, measEnd.y - measStart.y) / cell) : 0;
  const cursor =
    tool === "ruler" || tool === "draw" || tool === "fog" || tool === "aoe" || tool === "wall"
      ? "crosshair"
      : tool === "text"
      ? "text"
      : tool === "pan"
      ? "grab"
      : "default";

  // ---------- AoE geometry (board px; cell = grid.size, 5 ft per cell) ----------
  const ftPx = (ft: number) => (ft / 5) * cell;
  const CONE_HALF = Math.atan(0.5); // 5e cone ≈ 53° total
  const aoeDir =
    aoeOrigin && aoePointer ? Math.atan2(aoePointer.y - aoeOrigin.y, aoePointer.x - aoeOrigin.x) : 0;

  const tokenInAoe = (px: number, py: number): boolean => {
    if (!aoeOrigin) return false;
    const dx = px - aoeOrigin.x;
    const dy = py - aoeOrigin.y;
    if (aoeShape === "circle") return Math.hypot(dx, dy) <= ftPx(aoeSize);
    if (aoeShape === "square") {
      const h = ftPx(aoeSize) / 2;
      return Math.abs(dx) <= h && Math.abs(dy) <= h;
    }
    if (aoeShape === "cone") {
      const d = Math.hypot(dx, dy);
      if (d > ftPx(aoeSize) || d === 0) return d === 0;
      let diff = Math.abs(Math.atan2(dy, dx) - aoeDir);
      if (diff > Math.PI) diff = 2 * Math.PI - diff;
      return diff <= CONE_HALF;
    }
    // line
    const ux = Math.cos(aoeDir);
    const uy = Math.sin(aoeDir);
    const proj = dx * ux + dy * uy;
    const perp = Math.abs(dx * -uy + dy * ux);
    return proj >= 0 && proj <= ftPx(aoeSize) && perp <= ftPx(aoeWidth) / 2;
  };

  const aoeHits = aoeOrigin
    ? mapTokens.filter((t) => {
        const cb = combatants.find((x) => x.id === t.ref);
        if (!cb) return false;
        return tokenInAoe(ox + t.cx * cell, oy + t.cy * cell);
      })
    : [];

  const AOE_FILL = "rgba(224,147,74,0.22)";
  const AOE_STROKE = "#e0934a";
  const O = aoeOrigin;
  const L = ftPx(aoeSize);
  const aoeLayer = O ? (
    <Layer listening={false}>
      {aoeShape === "circle" && (
        <Circle x={O.x} y={O.y} radius={L} fill={AOE_FILL} stroke={AOE_STROKE} strokeWidth={2} />
      )}
      {aoeShape === "square" && (
        <Rect x={O.x - L / 2} y={O.y - L / 2} width={L} height={L} fill={AOE_FILL} stroke={AOE_STROKE} strokeWidth={2} />
      )}
      {aoeShape === "cone" && (
        <Line
          points={[
            O.x,
            O.y,
            O.x + L * Math.cos(aoeDir - CONE_HALF),
            O.y + L * Math.sin(aoeDir - CONE_HALF),
            O.x + L * Math.cos(aoeDir + CONE_HALF),
            O.y + L * Math.sin(aoeDir + CONE_HALF),
          ]}
          closed
          fill={AOE_FILL}
          stroke={AOE_STROKE}
          strokeWidth={2}
        />
      )}
      {aoeShape === "line" && (
        <Line
          points={[O.x, O.y, O.x + L * Math.cos(aoeDir), O.y + L * Math.sin(aoeDir)]}
          stroke="rgba(224,147,74,0.45)"
          strokeWidth={ftPx(aoeWidth)}
          lineCap="butt"
        />
      )}

      {aoeHits.map((t) => {
        const cb = combatants.find((x) => x.id === t.ref)!;
        const r = cell * 0.36 * (cb.size ?? 1) + 4;
        return (
          <Circle
            key={t.ref}
            x={ox + t.cx * cell}
            y={oy + t.cy * cell}
            radius={r}
            stroke="#cf5a4d"
            strokeWidth={3}
            dash={[6, 4]}
          />
        );
      })}

      <Circle x={O.x} y={O.y} radius={4} fill={AOE_STROKE} />
      <Label x={O.x} y={O.y - 26}>
        <Tag fill="#8a2f29" cornerRadius={6} />
        <Text
          text={` ${aoeSize} ft ${aoeShape}${aoeShape === "line" ? ` ×${aoeWidth}` : ""} · ${aoeHits.length} hit `}
          fontFamily="Cinzel"
          fontSize={12}
          fill="#fff"
          padding={3}
        />
      </Label>
    </Layer>
  ) : null;

  // ---------- Line of sight (D1) ----------
  // The player's own tokens are the viewpoints; the GM always sees everything.
  const ownedTokens = useMemo(
    () =>
      mapTokens.filter((t) => {
        const cb = combatants.find((x) => x.id === t.ref);
        return cb && cb.owner && cb.owner === userId;
      }),
    [mapTokens, combatants, userId]
  );
  const losActive = losEnabled && !isGm && ownedTokens.length > 0;
  const segs = useMemo(() => blockingSegs(walls), [walls]);
  const viewerPolys = useMemo(() => {
    if (!losActive) return [] as VPt[][];
    return ownedTokens.map((t) => {
      const cb = combatants.find((x) => x.id === t.ref)!;
      const r = ftPx(cb.vision ?? DEFAULT_VISION);
      return visibilityPolygon(ox + t.cx * cell, oy + t.cy * cell, segs, r);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [losActive, ownedTokens, segs, cell, ox, oy, combatants]);

  // In the dark, only lit areas are visible. Each light source gives a bright
  // polygon (fully clear) and a dim polygon (slightly tinted). Wall-blocked.
  const allLightZones = useMemo(() => {
    if (!losActive || !dark) return [] as Array<{ bright: VPt[]; dim: VPt[] }>;
    const zones: Array<{ bright: VPt[]; dim: VPt[] }> = [];
    for (const l of lights) {
      const bright = visibilityPolygon(l.x, l.y, segs, ftPx(l.radius));
      const dimR = l.dimRadius ?? l.radius * 2;
      const dim = dimR > l.radius ? visibilityPolygon(l.x, l.y, segs, ftPx(dimR)) : bright;
      zones.push({ bright, dim });
    }
    for (const t of mapTokens) {
      const cb = combatants.find((x) => x.id === t.ref);
      if (!cb || !(cb.light ?? 0)) continue;
      const bx = ox + t.cx * cell;
      const by = oy + t.cy * cell;
      const bright = visibilityPolygon(bx, by, segs, ftPx(cb.light!));
      const dimR = cb.dimLight ?? cb.light! * 2;
      const dim = dimR > cb.light! ? visibilityPolygon(bx, by, segs, ftPx(dimR)) : bright;
      zones.push({ bright, dim });
    }
    return zones;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [losActive, dark, lights, mapTokens, combatants, segs, cell, ox, oy]);

  // Darkvision: the viewer's own darkvision radius casts its own sight polygon.
  const darkvisionPolys = useMemo(() => {
    if (!losActive || !dark) return [] as VPt[][];
    return ownedTokens.flatMap((t) => {
      const cb = combatants.find((x) => x.id === t.ref);
      if (!cb || !(cb.darkvision ?? 0)) return [];
      return [visibilityPolygon(ox + t.cx * cell, oy + t.cy * cell, segs, ftPx(cb.darkvision!))];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [losActive, dark, ownedTokens, combatants, segs, cell, ox, oy]);

  const litAt = (px: number, py: number) => {
    if (!dark) return true;
    if (allLightZones.some(({ bright }) => pointInPolygon(px, py, bright))) return true;
    if (allLightZones.some(({ dim }) => pointInPolygon(px, py, dim))) return true;
    if (darkvisionPolys.some((p) => pointInPolygon(px, py, p))) return true;
    return false;
  };

  const tokenVisible = (t: { ref: string; cx: number; cy: number }): boolean => {
    if (!losActive) return true;
    const cb = combatants.find((x) => x.id === t.ref);
    if (cb && cb.owner === userId) return true;
    const px = ox + t.cx * cell;
    const py = oy + t.cy * cell;
    return viewerPolys.some((poly) => pointInPolygon(px, py, poly)) && litAt(px, py);
  };

  // Load this player's remembered fog for the scene. localStorage is the fast
  // synchronous path; the DB row is fetched async and merged so cells explored on
  // another device also appear (P6 cross-device fog).
  useEffect(() => {
    if (exploredRef.current.scene !== sceneId) {
      exploredRef.current = { scene: sceneId, cells: loadExplored(sceneId, userId) };
      setExploredTick((t) => t + 1);
      if (sceneId && userId) {
        fetchExploredFog(sceneId, userId).then((dbCells) => {
          if (exploredRef.current.scene !== sceneId) return;
          let added = false;
          dbCells.forEach((k) => {
            if (!exploredRef.current.cells.has(k)) { exploredRef.current.cells.add(k); added = true; }
          });
          if (added) setExploredTick((t) => t + 1);
        });
      }
    }
  }, [sceneId, userId]);

  // Accumulate the cells inside the current line of sight into explored memory.
  useEffect(() => {
    if (!losActive) return;
    const cells = exploredRef.current.cells;
    let added = false;
    for (const poly of viewerPolys) {
      if (poly.length < 3) continue;
      let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
      for (const p of poly) {
        minx = Math.min(minx, p.x);
        miny = Math.min(miny, p.y);
        maxx = Math.max(maxx, p.x);
        maxy = Math.max(maxy, p.y);
      }
      const i0 = Math.floor((minx - ox) / cell);
      const i1 = Math.ceil((maxx - ox) / cell);
      const j0 = Math.floor((miny - oy) / cell);
      const j1 = Math.ceil((maxy - oy) / cell);
      for (let i = i0; i <= i1; i++) {
        for (let j = j0; j <= j1; j++) {
          const cxp = ox + i * cell + cell / 2;
          const cyp = oy + j * cell + cell / 2;
          if (pointInPolygon(cxp, cyp, poly) && litAt(cxp, cyp)) {
            const k = i + "," + j;
            if (!cells.has(k)) {
              cells.add(k);
              added = true;
            }
          }
        }
      }
    }
    if (added) {
      setExploredTick((t) => t + 1);
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        saveExplored(sceneId, userId, cells);
        if (sceneId && userId) upsertExploredFog(sceneId, userId, cells);
      }, 800);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewerPolys, allLightZones, darkvisionPolys, dark, losActive, cell, ox, oy]);

  // Flush any pending explored-fog write on unmount so nothing is lost.
  useEffect(
    () => () => {
      if (saveTimer.current) {
        clearTimeout(saveTimer.current);
        const { scene, cells } = exploredRef.current;
        saveExplored(scene, userId, cells);
        if (scene && userId) upsertExploredFog(scene, userId, cells);
      }
    },
    [userId],
  );

  // Repaint the LOS mask when its inputs change.
  useEffect(() => {
    losLayerRef.current?.batchDraw();
  }, [losActive, viewerPolys, allLightZones, darkvisionPolys, dark, size, scale, exploredTick]);

  // Flicker animation — run at ~15fps only when there are flickering lights.
  useEffect(() => {
    if (!lights.some((l) => l.flicker)) { setFlickerTime(0); return; }
    const id = setInterval(() => setFlickerTime(Date.now()), 66);
    return () => clearInterval(id);
  }, [lights]);

  return (
    <div
      ref={wrapRef}
      className="flex-1 relative overflow-hidden bg-mapbg rounded-xl border border-borderc shadow-soft"
      style={{ cursor: panning ? "grabbing" : atkDrag ? "crosshair" : cursor, touchAction: mobile ? "none" : undefined }}
      onContextMenu={(e) => e.preventDefault()}
      onPointerMove={onWrapPointerMove}
      onPointerUp={onWrapPointerUp}
    >
      <Stage
        ref={stageRef}
        width={size.w}
        height={size.h}
        scaleX={scale}
        scaleY={scale}
        draggable={tool === "pan" || mobile}
        onWheel={onWheel}
        onDragMove={(e) => {
          // Only the stage's own pan should move the view — ignore bubbled
          // token drags (otherwise dragging a token corrupts the HUD anchor).
          if (e.target === e.target.getStage()) setView({ x: e.target.x(), y: e.target.y() });
        }}
        onMouseDown={onDown}
        onMouseMove={onMove}
        onMouseUp={onUp}
        onDblClick={(e) => {
          if (tool === "region" && isGm && regionDraft.length >= 3) {
            // Remove the last point (it was a duplicate from the double-click mousedown)
            const pts = regionDraft.slice(0, -1);
            const newRegion: SceneRegion = {
              id: crypto.randomUUID(),
              points: pts,
              trigger: "damage",
              dmgDice: "2d6",
              dmgType: "fire",
              color: "#ef4444",
              visible: false,
            };
            addRegion(newRegion);
            setRegionDraft([]);
            setRegionCursor(null);
            e.cancelBubble = true;
          }
        }}
        onTouchMove={mobile ? onTouchMove : undefined}
        onTouchEnd={mobile ? onTouchEnd : undefined}
      >
        <Layer>
          {mapEl && mapH > 0 ? (
            <KonvaImage image={mapEl} width={mapW} height={mapH} />
          ) : null}
          {lines}
        </Layer>

        <Layer>
          {annos.map((a) =>
            a.kind === "line" ? (
              <Line
                key={a.id}
                points={a.points || []}
                stroke={a.color}
                strokeWidth={a.width || 3}
                lineCap="round"
                lineJoin="round"
                tension={0.4}
                opacity={a.hidden ? 0.5 : 1}
                dash={a.hidden ? [8, 6] : undefined}
              />
            ) : (
              <Text
                key={a.id}
                x={a.x || 0}
                y={a.y || 0}
                text={(a.hidden ? "🔒 " : "") + (a.text || "")}
                fontSize={18}
                fontFamily="Cinzel"
                fill={a.color}
                opacity={a.hidden ? 0.6 : 1}
              />
            )
          )}
          {draft && <Line points={draft} stroke={DRAW_COLOR} strokeWidth={3} lineCap="round" lineJoin="round" tension={0.4} />}
        </Layer>

        <Layer>
          {mapTokens.map((t) => {
            const c = combatants.find((x) => x.id === t.ref);
            if (!c) return null;
            if (c.hidden && !isGm) return null; // GM-staged token, not yet revealed
            if (!tokenVisible(t)) return null; // hidden by line of sight
            return (
              <TokenNode
                key={t.ref}
                combatant={c}
                token={t}
                cell={cell}
                offsetX={ox}
                offsetY={oy}
                isActive={c.id === activeId}
                draggable={tool === "select" && canEdit(c.id)}
                onSelect={() => select(c.id)}
                onDragStart={(startCx, startCy) =>
                  setDragInfo({ id: c.id, startCx, startCy, curCx: startCx, curCy: startCy })
                }
                onDragMove={(curCx, curCy) =>
                  setDragInfo((d) => d && d.id === c.id ? { ...d, curCx, curCy } : d)
                }
                onDragEnd={(cx, cy) => { moveToken(c.id, cx, cy); setDragInfo(null); }}
                onContextMenu={(mx, my) => {
                  select(c.id);
                  setMenu({ id: c.id, x: mx, y: my });
                }}
              />
            );
          })}

          {measStart && measEnd && (
            <>
              <Line points={[measStart.x, measStart.y, measEnd.x, measEnd.y]} stroke="#2f6fb3" strokeWidth={3} lineCap="round" />
              <Circle x={measStart.x} y={measStart.y} radius={6} fill="#fff" stroke="#2f6fb3" strokeWidth={3} />
              <Circle x={measEnd.x} y={measEnd.y} radius={6} fill="#fff" stroke="#2f6fb3" strokeWidth={3} />
              <Label x={measEnd.x} y={measEnd.y - 26}>
                <Tag fill="#2f6fb3" cornerRadius={6} />
                <Text text={` ${cells * 5} ft `} fontFamily="Cinzel" fontSize={12} fill="#fff" padding={3} />
              </Label>
            </>
          )}

          {/* Measure-on-movement overlay */}
          {dragInfo && (() => {
            const dc = combatants.find((c) => c.id === dragInfo.id);
            const speed = dc?.sheet?.speed ?? 30;
            const speedCells = speed / 5;
            const dx = dragInfo.curCx - dragInfo.startCx;
            const dy = dragInfo.curCy - dragInfo.startCy;
            const distFt = Math.round(Math.hypot(dx, dy) * 5);
            const tokenX = ox + dragInfo.curCx * cell;
            const tokenY = oy + dragInfo.curCy * cell;
            const inRange = distFt <= speed;
            return (
              <>
                {/* Reachable cells highlight (speed ring) */}
                <Shape
                  listening={false}
                  sceneFunc={(ctx) => {
                    ctx.save();
                    ctx.fillStyle = "rgba(74, 222, 128, 0.18)";
                    ctx.strokeStyle = "rgba(74, 222, 128, 0.55)";
                    ctx.lineWidth = 1;
                    const r = Math.ceil(speedCells);
                    for (let dcy = -r; dcy <= r; dcy++) {
                      for (let dcx = -r; dcx <= r; dcx++) {
                        if (Math.hypot(dcx, dcy) <= speedCells + 0.5) {
                          const cx2 = ox + (dragInfo.startCx + dcx) * cell;
                          const cy2 = oy + (dragInfo.startCy + dcy) * cell;
                          ctx.fillRect(cx2, cy2, cell, cell);
                          ctx.strokeRect(cx2, cy2, cell, cell);
                        }
                      }
                    }
                    ctx.restore();
                  }}
                />
                {/* Distance label above token */}
                <Label x={tokenX} y={tokenY - cell * 0.7}>
                  <Tag fill={inRange ? "#1a4a1a" : "#4a1a1a"} cornerRadius={5} opacity={0.9} />
                  <Text
                    text={` ${distFt} ft `}
                    fontFamily="Cinzel"
                    fontSize={13}
                    fontStyle="bold"
                    fill={inRange ? "#86efac" : "#fca5a5"}
                    padding={3}
                  />
                </Label>
              </>
            );
          })()}
        </Layer>

        {aoeLayer}

        {/* Scene regions — filled translucent polygons */}
        {(regions.length > 0 || (tool === "region" && regionDraft.length > 0)) && (
          <Layer listening={false}>
            {regions.map((r) => {
              const pts = r.points.flatMap((p) => [p.x, p.y]);
              const col = r.color ?? "#ef4444";
              const showFill = isGm || r.visible;
              return showFill ? (
                <Line
                  key={r.id}
                  points={pts}
                  closed
                  fill={col + "33"}
                  stroke={col}
                  strokeWidth={2}
                  dash={[8, 4]}
                  opacity={0.85}
                />
              ) : null;
            })}
            {/* Draft polygon while drawing */}
            {tool === "region" && isGm && regionDraft.length >= 1 && (
              <>
                <Line
                  points={[
                    ...regionDraft.flatMap((p) => [p.x, p.y]),
                    ...(regionCursor ? [regionCursor.x, regionCursor.y] : []),
                  ]}
                  stroke="#22d3ee"
                  strokeWidth={2}
                  dash={[6, 4]}
                  opacity={0.9}
                />
                {regionDraft.map((p, i) => (
                  <Circle key={i} x={p.x} y={p.y} radius={4} fill="#22d3ee" opacity={0.9} />
                ))}
              </>
            )}
          </Layer>
        )}

        {/* Map pins — rendered above regions, clickable */}
        {pins.filter((p) => isGm || p.visible).length > 0 && (
          <Layer>
            {pins.filter((p) => isGm || p.visible).map((pin) => (
              <React.Fragment key={pin.id}>
                <Circle
                  x={pin.x}
                  y={pin.y}
                  radius={14}
                  fill={pin.visible ? "#1a1410cc" : "#2a1a0acc"}
                  stroke={pin.visible ? "#e0934a" : "#7a5a20"}
                  strokeWidth={2}
                  onClick={(e) => {
                    e.cancelBubble = true;
                    const stage = stageRef.current;
                    if (!stage) return;
                    const pos = stage.getPointerPosition();
                    setPinPopup({ pin, sx: pos?.x ?? 0, sy: pos?.y ?? 0 });
                  }}
                  style={{ cursor: "pointer" }}
                />
                <Text
                  x={pin.x}
                  y={pin.y - 8}
                  text={pin.icon}
                  fontSize={14}
                  align="center"
                  offsetX={7}
                  listening={false}
                />
                {pin.label && (
                  <Text
                    x={pin.x}
                    y={pin.y + 17}
                    text={pin.label}
                    fontSize={11}
                    fontFamily="Cinzel, serif"
                    fill="#e0d5c5"
                    stroke="#1a1410"
                    strokeWidth={2}
                    align="center"
                    offsetX={pin.label.length * 3.5}
                    listening={false}
                  />
                )}
              </React.Fragment>
            ))}
          </Layer>
        )}

        {/* Walls, doors & lights — GM-only, for building the scene */}
        {isGm && (walls.length > 0 || lights.length > 0 || tool === "wall") && (
          <Layer listening={false}>
            {lights.map((l) => {
              const baseOp = tool === "wall" ? 0.12 : 0.06;
              const t2 = flickerTime / 1000;
              const op = l.flicker
                ? baseOp * (0.7 + 0.2 * Math.sin(t2 * 4.1 + l.x * 0.1) + 0.1 * Math.sin(t2 * 6.3 + l.y * 0.1))
                : baseOp;
              const dimR = l.dimRadius ?? l.radius * 2;
              return (
                <React.Fragment key={"lf" + l.id}>
                  {dimR > l.radius && (
                    <Circle x={l.x} y={l.y} radius={ftPx(dimR)} fill={l.color || "#ffa040"} opacity={op * 0.5} />
                  )}
                  <Circle x={l.x} y={l.y} radius={ftPx(l.radius)} fill={l.color || "#ffa040"} opacity={op} />
                </React.Fragment>
              );
            })}
            {lights.map((l) => (
              <Circle
                key={"lc" + l.id}
                x={l.x}
                y={l.y}
                radius={6}
                fill={l.color || "#ffa040"}
                stroke="#7a5a20"
                strokeWidth={1.5}
                opacity={tool === "wall" ? 1 : 0.5}
              />
            ))}
            {walls.map((w) => (
              <WallNode key={w.id} w={w} dim={tool !== "wall"} />
            ))}
            {tool === "wall" && wallStart && wallEnd && (wallMode === "wall" || wallMode === "door") && (
              <Line
                points={[wallStart.x, wallStart.y, wallEnd.x, wallEnd.y]}
                stroke={wallMode === "door" ? "#e0934a" : "#2f9fb3"}
                strokeWidth={3}
                dash={wallMode === "door" ? [10, 6] : undefined}
                opacity={0.7}
                lineCap="round"
              />
            )}
          </Layer>
        )}

        {/* Colored light glow — atmospheric tint clipped by the LOS mask above */}
        {dark && losActive && (lights.length > 0 || mapTokens.some((t) => (combatants.find((x) => x.id === t.ref)?.light ?? 0) > 0)) && (
          <Layer listening={false}>
            {lights.map((l) => {
              const col = l.color ?? "#ffa040";
              const glowR = ftPx(l.dimRadius ?? l.radius * 2);
              const brightR = ftPx(l.radius);
              const t2 = flickerTime / 800;
              const flickOp = l.flicker
                ? 0.85 + 0.1 * Math.sin(t2 * 3.7 + l.x * 0.01) + 0.05 * Math.sin(t2 * 5.1 + l.y * 0.01)
                : 1.0;
              const ratio = glowR > 0 ? Math.min(brightR / glowR, 0.95) : 0;
              return (
                <Circle
                  key={"glow" + l.id}
                  x={l.x}
                  y={l.y}
                  radius={glowR}
                  opacity={flickOp}
                  fillRadialGradientStartPoint={{ x: 0, y: 0 }}
                  fillRadialGradientStartRadius={0}
                  fillRadialGradientEndPoint={{ x: 0, y: 0 }}
                  fillRadialGradientEndRadius={glowR}
                  fillRadialGradientColorStops={[
                    0, col + "cc",
                    ratio, col + "66",
                    0.88, col + "1a",
                    1, col + "00",
                  ]}
                />
              );
            })}
            {mapTokens.map((t) => {
              const cb = combatants.find((x) => x.id === t.ref);
              if (!cb || !(cb.light ?? 0)) return null;
              const col = cb.lightColor ?? "#ffa040";
              const glowR = ftPx(cb.dimLight ?? cb.light! * 2);
              return (
                <Circle
                  key={"tglow" + t.ref}
                  x={ox + t.cx * cell}
                  y={oy + t.cy * cell}
                  radius={glowR}
                  fillRadialGradientStartPoint={{ x: 0, y: 0 }}
                  fillRadialGradientStartRadius={0}
                  fillRadialGradientEndPoint={{ x: 0, y: 0 }}
                  fillRadialGradientEndRadius={glowR}
                  fillRadialGradientColorStops={[0, col + "99", 0.6, col + "40", 1, col + "00"]}
                />
              );
            })}
          </Layer>
        )}

        {/* Line-of-sight mask — players only, when the scene has lighting on */}
        {losActive && (
          <Layer listening={false} ref={losLayerRef}>
            <Shape
              sceneFunc={(ctx) => {
                ctx.save();
                // 1. unexplored = full dark
                ctx.beginPath();
                ctx.rect(-5000, -5000, BOARD_W + 10000, BOARD_H + 10000);
                ctx.fillStyle = "rgba(8,8,12,0.97)";
                ctx.fill();
                // 2. explored-but-not-current = thin out the dark to a dim veil
                ctx.globalCompositeOperation = "destination-out";
                ctx.fillStyle = "rgba(0,0,0,0.55)";
                for (const key of exploredRef.current.cells) {
                  const c2 = key.split(",");
                  ctx.fillRect(ox + Number(c2[0]) * cell, oy + Number(c2[1]) * cell, cell, cell);
                }
                // 3. current sight: in the dark, layer dim zones → bright zones
                //    inside the viewer polygon. In non-dark mode, fill fully.
                const tracePoly = (poly: VPt[]) => {
                  ctx.beginPath();
                  ctx.moveTo(poly[0].x, poly[0].y);
                  for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i].x, poly[i].y);
                  ctx.closePath();
                };
                for (const poly of viewerPolys) {
                  if (poly.length < 3) continue;
                  if (!dark) {
                    ctx.fillStyle = "rgba(0,0,0,1)";
                    tracePoly(poly);
                    ctx.fill();
                  } else {
                    ctx.save();
                    tracePoly(poly);
                    ctx.clip();
                    // Darkvision: dim visibility in unlit areas (72% clear ≈ 27% veil)
                    if (darkvisionPolys.length) {
                      ctx.fillStyle = "rgba(0,0,0,0.72)";
                      for (const dvp of darkvisionPolys) {
                        if (dvp.length < 3) continue;
                        tracePoly(dvp);
                        ctx.fill();
                      }
                    }
                    // Dim-light zones: 80% clear — slightly visible but tinted
                    if (allLightZones.length) {
                      ctx.fillStyle = "rgba(0,0,0,0.80)";
                      for (const { dim } of allLightZones) {
                        if (dim.length < 3) continue;
                        tracePoly(dim);
                        ctx.fill();
                      }
                    }
                    // Bright-light zones: 100% clear — fully visible
                    ctx.fillStyle = "rgba(0,0,0,1)";
                    for (const { bright } of allLightZones) {
                      if (bright.length < 3) continue;
                      tracePoly(bright);
                      ctx.fill();
                    }
                    ctx.restore();
                  }
                }
                ctx.restore();
              }}
            />
          </Layer>
        )}

        <Layer listening={false} ref={fogLayerRef}>
          <Shape
            sceneFunc={(ctx) => {
              if (!fogEnabled) return; // fog off => draw nothing => fully revealed
              ctx.save();
              ctx.beginPath();
              ctx.rect(0, 0, BOARD_W, BOARD_H);
              ctx.fillStyle = isGm ? "rgba(20,18,16,0.5)" : "rgba(10,10,12,1)";
              ctx.fill();
              ctx.globalCompositeOperation = "destination-out";
              fogRevealed.forEach((key) => {
                const parts = key.split(",");
                const cx = Number(parts[0]);
                const cy = Number(parts[1]);
                ctx.fillRect(ox + cx * cell, oy + cy * cell, cell, cell);
              });
              ctx.restore();
            }}
          />
        </Layer>

        <PingLayer />
      </Stage>

      {/* P5: weather particle canvas — screen-space overlay, pointer-events:none */}
      {weather && (
        <canvas
          ref={weatherCanvasRef}
          width={size.w}
          height={size.h}
          style={{ position: "absolute", top: 0, left: 0, pointerEvents: "none", zIndex: 20 }}
        />
      )}

      {/* right-click token menu */}
      {menu && <TokenMenu tokenId={menu.id} x={menu.x} y={menu.y} onClose={() => setMenu(null)} />}

      {/* token HUD — quick actions floating by the selected token */}
      {hudEnabled && !menu && (tool === "select" || tool === "pan") && (() => {
        const t = selectedId ? mapTokens.find((m) => m.ref === selectedId) : null;
        const cb = t ? combatants.find((k) => k.id === selectedId) : null;
        if (!t || !cb || !canEdit(cb.id)) return null;
        if (cb.hidden && !isGm) return null;
        const R = cell * 0.36 * (cb.size ?? 1);
        const cx = (ox + t.cx * cell) * scale + view.x;
        const cyc = (oy + t.cy * cell) * scale + view.y;
        return <TokenHud tokenId={cb.id} x={cx} yTop={cyc - R * scale} yBottom={cyc + R * scale} boundsW={size.w} onBeginDrag={beginDrag} />;
      })()}

      {/* drag-to-target rubber band + distance / range readout */}
      {atkDrag && (() => {
        const at = mapTokens.find((t) => t.ref === atkDrag.attackerId);
        if (!at) return null;
        const ax = (ox + at.cx * cell) * scale + view.x;
        const ay = (oy + at.cy * cell) * scale + view.y;
        // live distance from attacker to cursor, in feet (5 ft per cell)
        const feet = Math.round(Math.hypot((atkDrag.sx - ax) / scale, (atkDrag.sy - ay) / scale) / cell) * 5;
        const maxRange = actionRangeFeet(atkDrag.action);
        const out = maxRange != null && feet > maxRange;
        const ot = atkDrag.overId ? mapTokens.find((t) => t.ref === atkDrag.overId) : null;
        const ocb = ot ? combatants.find((c) => c.id === atkDrag.overId) : null;
        return (
          <>
            <svg className={"absolute inset-0 z-10 pointer-events-none " + (out ? "text-bad" : "text-good")} width={size.w} height={size.h}>
              <line x1={ax} y1={ay} x2={atkDrag.sx} y2={atkDrag.sy} stroke="currentColor" strokeWidth={2.5} strokeDasharray="6 5" />
              <circle cx={atkDrag.sx} cy={atkDrag.sy} r={4} fill="currentColor" />
              {ot && ocb && (
                <circle
                  cx={(ox + ot.cx * cell) * scale + view.x}
                  cy={(oy + ot.cy * cell) * scale + view.y}
                  r={cell * 0.36 * (ocb.size ?? 1) * scale + 4}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={3}
                />
              )}
            </svg>
            <div
              className={"absolute z-20 pointer-events-none px-2 py-0.5 rounded-md font-cinzel text-[11px] border shadow-soft " + (out ? "bg-bad text-white border-bad" : "bg-panel text-ink border-borderc")}
              style={{ left: atkDrag.sx + 14, top: atkDrag.sy - 10 }}
            >
              {feet} ft{maxRange != null ? ` / ${maxRange}` : ""}{out ? " · out of range" : ""}
            </div>
          </>
        );
      })()}

      {/* in-canvas text input */}
      {textDraft && (
        <div
          className="absolute z-40 flex items-center gap-1 bg-panel border border-maroon rounded-lg p-1 shadow-soft"
          style={{ left: textDraft.sx, top: textDraft.sy }}
        >
          <input
            autoFocus
            value={textVal}
            onChange={(e) => setTextVal(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitText();
              if (e.key === "Escape") {
                setTextDraft(null);
                setTextVal("");
              }
            }}
            placeholder="Label…"
            className="px-2 py-1 rounded bg-panel2 text-ink text-sm outline-none w-40"
          />
          <button
            onMouseDown={(e) => {
              e.preventDefault();
              commitText();
            }}
            className="px-2 py-1 rounded bg-maroon text-[#f7e9d5] text-xs font-cinzel"
          >
            Add
          </button>
          <button
            onMouseDown={(e) => {
              e.preventDefault();
              setTextDraft(null);
              setTextVal("");
            }}
            className="px-2 py-1 rounded bg-panel2 border border-borderc text-inksoft text-xs"
          >
            ✕
          </button>
        </div>
      )}

      {tool === "ruler" && (
        <div className="absolute left-[34%] bottom-[110px] max-w-[340px] bg-panel border border-borderc rounded-xl p-4 shadow-soft">
          <h4 className="font-cinzel m-0 mb-1.5 text-base tracking-wide">MEASUREMENT TOOL</h4>
          <p className="m-0 text-inksoft text-[13px] leading-relaxed">
            Drag to measure distance between two points. Snaps to the grid at 5 ft per square. Press <b>Esc</b> to dismiss.
          </p>
        </div>
      )}

      {/* Fog control bar (GM) */}
      {tool === "fog" && isGm && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-panel border border-borderc rounded-xl px-2 py-1.5 shadow-soft z-30">
          <span className="font-cinzel text-[11px] text-inksoft px-1">FOG</span>
          <button
            onClick={() => setFogMode("reveal")}
            className={"px-2.5 py-1 rounded-md font-cinzel text-[11px] " + (fogMode === "reveal" ? "bg-orangerow text-[#43240f]" : "bg-panel2 text-inksoft")}
          >
            Reveal
          </button>
          <button
            onClick={() => setFogMode("hide")}
            className={"px-2.5 py-1 rounded-md font-cinzel text-[11px] " + (fogMode === "hide" ? "bg-orangerow text-[#43240f]" : "bg-panel2 text-inksoft")}
          >
            Hide
          </button>
          <span className="w-px h-5 bg-borderc mx-0.5" />
          <button onClick={() => applyFog(true, [], true)} className="px-2.5 py-1 rounded-md font-cinzel text-[11px] bg-panel2 text-inksoft hover:bg-orangerow hover:text-[#43240f]">
            Cover all
          </button>
          <button onClick={() => applyFog(false, [], true)} className="px-2.5 py-1 rounded-md font-cinzel text-[11px] bg-panel2 text-inksoft hover:bg-orangerow hover:text-[#43240f]">
            Reveal all
          </button>
          <button onClick={() => setTool("select")} className="px-2.5 py-1 rounded-md font-cinzel text-[11px] bg-maroon text-[#f7e9d5]">
            Done
          </button>
        </div>
      )}

      {/* Grid alignment bar (GM) */}
      {tool === "grid" && isGm && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-panel border border-borderc rounded-xl px-3 py-2 shadow-soft z-30">
          <span className="font-cinzel text-[11px] text-inksoft px-1">ALIGN GRID</span>
          {([
            ["Size", cell, (v: number) => setGrid({ size: v }, false)],
            ["X", ox, (v: number) => setGrid({ offsetX: v }, false)],
            ["Y", oy, (v: number) => setGrid({ offsetY: v }, false)],
          ] as const).map(([label, val, on]) => (
            <label key={label} className="flex items-center gap-1 text-[11px] text-inksoft font-cinzel">
              {label}
              <input
                type="number"
                value={Math.round(val)}
                onChange={(e) => on(Number(e.target.value) || 0)}
                className="w-[60px] px-1.5 py-1 rounded-md bg-panel2 border border-borderc text-center text-[12px] outline-none"
              />
            </label>
          ))}
          <span className="w-px h-5 bg-borderc mx-0.5" />
          <button
            onClick={() => setGrid({ size: 64, offsetX: 0, offsetY: 0 }, true)}
            className="px-2.5 py-1 rounded-md font-cinzel text-[11px] bg-panel2 text-inksoft hover:bg-orangerow hover:text-[#43240f]"
          >
            Reset
          </button>
          <button
            onClick={() => {
              setGrid({}, true); // persist what we tuned to everyone
              setTool("select");
            }}
            className="px-2.5 py-1 rounded-md font-cinzel text-[11px] bg-maroon text-[#f7e9d5]"
          >
            Done
          </button>
        </div>
      )}

      {/* AoE template bar */}
      {tool === "aoe" && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-panel border border-borderc rounded-xl px-2 py-1.5 shadow-soft z-30">
          <span className="font-cinzel text-[11px] text-inksoft px-1">AREA</span>
          {(["circle", "cone", "line", "square"] as const).map((sh) => (
            <button
              key={sh}
              onClick={() => setAoeShape(sh)}
              className={
                "px-2 py-1 rounded-md font-cinzel text-[11px] capitalize " +
                (aoeShape === sh ? "bg-orangerow text-[#43240f]" : "bg-panel2 text-inksoft")
              }
            >
              {sh}
            </button>
          ))}
          <span className="w-px h-5 bg-borderc mx-0.5" />
          <label className="flex items-center gap-1 text-[11px] text-inksoft">
            {aoeShape === "circle" ? "Radius" : aoeShape === "square" ? "Side" : "Length"}
            <input
              type="number"
              min={5}
              step={5}
              value={aoeSize}
              onChange={(e) => setAoeSize(Math.max(5, Number(e.target.value) || 5))}
              className="w-14 px-1.5 py-1 rounded-md bg-panel2 border border-borderc text-center outline-none"
            />
            ft
          </label>
          {aoeShape === "line" && (
            <label className="flex items-center gap-1 text-[11px] text-inksoft">
              W
              <input
                type="number"
                min={5}
                step={5}
                value={aoeWidth}
                onChange={(e) => setAoeWidth(Math.max(5, Number(e.target.value) || 5))}
                className="w-12 px-1.5 py-1 rounded-md bg-panel2 border border-borderc text-center outline-none"
              />
              ft
            </label>
          )}
          <span className="w-px h-5 bg-borderc mx-0.5" />
          <span className="text-[10px] text-muted hidden sm:inline">click to place · drag to aim</span>
          {/* S6: Roll damage for all tokens in the template */}
          {isGm && aoeHits.length > 0 && (
            <>
              <span className="w-px h-5 bg-borderc mx-0.5" />
              <input
                value={aoeDmgFormula}
                onChange={(e) => setAoeDmgFormula(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && aoeDmgFormula.trim()) {
                    rollAoeDamage(aoeDmgFormula.trim(), aoeHits.map((t) => t.ref));
                    setAoeDmgFormula("");
                  }
                }}
                placeholder="e.g. 8d6"
                className="w-20 px-1.5 py-1 rounded-md bg-panel2 border border-borderc text-center outline-none text-[11px]"
              />
              <button
                disabled={!aoeDmgFormula.trim()}
                onClick={() => {
                  rollAoeDamage(aoeDmgFormula.trim(), aoeHits.map((t) => t.ref));
                  setAoeDmgFormula("");
                }}
                className="px-2 py-1 rounded-md font-cinzel text-[11px] bg-[#8a2f29] text-[#f7e9d5] disabled:opacity-40 hover:bg-maroondk"
              >
                💥 Roll Damage
              </button>
            </>
          )}
          {aoeOrigin && (
            <button
              onClick={() => {
                setAoeOrigin(null);
                setAoePointer(null);
              }}
              className="px-2 py-1 rounded-md font-cinzel text-[11px] bg-panel2 text-inksoft hover:bg-orangerow hover:text-[#43240f]"
            >
              Clear
            </button>
          )}
          <button
            onClick={() => {
              setAoeOrigin(null);
              setAoePointer(null);
              setTool("select");
            }}
            className="px-2 py-1 rounded-md font-cinzel text-[11px] bg-maroon text-[#f7e9d5]"
          >
            Done
          </button>
        </div>
      )}

      {/* Walls & dynamic lighting bar (GM) */}
      {tool === "wall" && isGm && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-panel border border-borderc rounded-xl px-2 py-1.5 shadow-soft z-30">
          <span className="font-cinzel text-[11px] text-inksoft px-1">WALLS</span>
          {(["wall", "door", "light", "erase"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setWallMode(m)}
              className={
                "px-2 py-1 rounded-md font-cinzel text-[11px] capitalize " +
                (wallMode === m ? "bg-orangerow text-[#43240f]" : "bg-panel2 text-inksoft")
              }
            >
              {m}
            </button>
          ))}
          {wallMode === "light" && (
            <>
              <span className="w-px h-5 bg-borderc" />
              <label className="flex items-center gap-1 text-[11px] text-inksoft" title="Bright-light radius">
                <span className="text-[9px] text-muted uppercase">Bright</span>
                <input
                  type="number" min={5} step={5} value={lightRadius}
                  onChange={(e) => { const r = Math.max(5, Number(e.target.value) || 5); setLightRadius(r); if (lightDimRadius < r * 2) setLightDimRadius(r * 2); }}
                  className="w-12 px-1 py-1 rounded-md bg-panel2 border border-borderc text-center outline-none"
                />ft
              </label>
              <label className="flex items-center gap-1 text-[11px] text-inksoft" title="Dim-light radius">
                <span className="text-[9px] text-muted uppercase">Dim</span>
                <input
                  type="number" min={5} step={5} value={lightDimRadius}
                  onChange={(e) => setLightDimRadius(Math.max(5, Number(e.target.value) || 5))}
                  className="w-12 px-1 py-1 rounded-md bg-panel2 border border-borderc text-center outline-none"
                />ft
              </label>
              <div className="flex items-center gap-1">
                {([
                  { label: "🔥", color: "#f97316", flicker: true, title: "Torch" },
                  { label: "🕯️", color: "#fbbf24", flicker: true, title: "Candle" },
                  { label: "🔮", color: "#a78bfa", flicker: false, title: "Magic" },
                  { label: "🧊", color: "#93c5fd", flicker: false, title: "Cold" },
                  { label: "💡", color: "#ffd9a0", flicker: false, title: "Lantern" },
                ] as const).map((p) => (
                  <button
                    key={p.label}
                    title={p.title}
                    onClick={() => { setLightColor(p.color); setLightFlicker(p.flicker); }}
                    className={
                      "w-7 h-7 rounded-md text-[14px] border " +
                      (lightColor === p.color ? "border-[#ffd9a0] bg-orangerow" : "border-borderc bg-panel2")
                    }
                  >{p.label}</button>
                ))}
                <input
                  type="color" value={lightColor} title="Custom color"
                  onChange={(e) => setLightColor(e.target.value)}
                  className="w-7 h-7 rounded cursor-pointer border border-borderc bg-panel2 p-0.5"
                />
              </div>
              <label className="flex items-center gap-1 text-[11px] text-inksoft cursor-pointer select-none" title="Animated flicker (fire)">
                <input type="checkbox" checked={lightFlicker} onChange={(e) => setLightFlicker(e.target.checked)} className="rounded" />
                Flicker
              </label>
            </>
          )}
          <span className="w-px h-5 bg-borderc mx-0.5" />
          <button
            onClick={() => setLos(!losEnabled)}
            title="Players see only their line of sight"
            className={
              "px-2 py-1 rounded-md font-cinzel text-[11px] " +
              (losEnabled ? "bg-good text-white" : "bg-panel2 text-inksoft hover:bg-orangerow hover:text-[#43240f]")
            }
          >
            💡 LoS {losEnabled ? "ON" : "OFF"}
          </button>
          <button
            onClick={() => setDark(!dark)}
            title="Darkness — vision needs light (torches / placed lights)"
            className={
              "px-2 py-1 rounded-md font-cinzel text-[11px] " +
              (dark ? "bg-maroon text-[#f7e9d5]" : "bg-panel2 text-inksoft hover:bg-orangerow hover:text-[#43240f]")
            }
          >
            🌙 Dark {dark ? "ON" : "OFF"}
          </button>
          <button
            onClick={() => {
              if (walls.length && confirm("Delete all walls on this scene?")) clearAllWalls();
            }}
            className="px-2 py-1 rounded-md font-cinzel text-[11px] bg-panel2 text-inksoft hover:bg-orangerow hover:text-[#43240f]"
          >
            Clear walls
          </button>
          {lights.length > 0 && (
            <button
              onClick={() => confirm("Delete all lights on this scene?") && clearAllLights()}
              className="px-2 py-1 rounded-md font-cinzel text-[11px] bg-panel2 text-inksoft hover:bg-orangerow hover:text-[#43240f]"
            >
              Clear lights
            </button>
          )}
          <button onClick={() => setTool("select")} className="px-2 py-1 rounded-md font-cinzel text-[11px] bg-maroon text-[#f7e9d5]">
            Done
          </button>
        </div>
      )}

      {/* Region drawing bar (GM) */}
      {tool === "region" && isGm && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-panel border border-borderc rounded-xl px-3 py-1.5 shadow-soft z-30">
          <span className="font-cinzel text-[11px] text-inksoft">REGIONS</span>
          <span className="text-[11px] text-muted">
            {regionDraft.length === 0
              ? "Click to place vertices"
              : regionDraft.length < 3
              ? `${regionDraft.length} pts — need ≥ 3`
              : `${regionDraft.length} pts — double-click to close`}
          </span>
          {regionDraft.length > 0 && (
            <button
              onClick={() => { setRegionDraft([]); setRegionCursor(null); }}
              className="px-2 py-1 rounded-md font-cinzel text-[11px] bg-panel2 text-inksoft hover:bg-orangerow"
            >
              Cancel
            </button>
          )}
          <button onClick={() => setTool("select")} className="px-2 py-1 rounded-md font-cinzel text-[11px] bg-maroon text-[#f7e9d5]">
            Done
          </button>
        </div>
      )}

      {/* Pin tool bar */}
      {tool === "pin" && isGm && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-panel border border-borderc rounded-xl px-3 py-1.5 shadow-soft z-30">
          <span className="font-cinzel text-[11px] text-inksoft">PINS</span>
          <span className="text-[11px] text-muted">Click the map to place a pin</span>
          <button onClick={() => setTool("select")} className="px-2 py-1 rounded-md font-cinzel text-[11px] bg-maroon text-[#f7e9d5]">
            Done
          </button>
        </div>
      )}

      {/* P5: Weather sub-toolbar */}
      {tool === "weather" && isGm && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-panel border border-borderc rounded-xl px-2 py-1.5 shadow-soft z-30">
          <span className="font-cinzel text-[11px] text-inksoft px-1">WEATHER</span>
          {(
            [
              { id: null, label: "☀️", title: "Clear" },
              { id: "rain", label: "🌧", title: "Rain" },
              { id: "snow", label: "❄️", title: "Snow" },
              { id: "fog", label: "🌫️", title: "Fog" },
              { id: "ash", label: "🌑", title: "Ash fall" },
              { id: "embers", label: "🔥", title: "Embers / fire" },
            ] as { id: WeatherType | null; label: string; title: string }[]
          ).map((opt) => (
            <button
              key={String(opt.id)}
              title={opt.title}
              onClick={() => setWeather(opt.id)}
              className={
                "w-[34px] h-[34px] rounded-lg grid place-items-center text-[18px] " +
                (weather === opt.id ? "bg-orangerow text-[#43240f]" : "bg-panel2 text-inksoft hover:bg-panel2")
              }
            >
              {opt.label}
            </button>
          ))}
          <span className="w-px h-5 bg-borderc mx-1" />
          <button onClick={() => setTool("select")} className="px-2 py-1 rounded-md font-cinzel text-[11px] bg-maroon text-[#f7e9d5]">
            Done
          </button>
        </div>
      )}

      {/* Pin popup — view/edit on click */}
      {pinPopup && (
        <PinPopup
          pin={pinPopup.pin}
          sx={pinPopup.sx}
          sy={pinPopup.sy}
          isGm={isGm}
          journal={journal}
          onSave={(updated) => { savePin(updated); setPinPopup((p) => p ? { ...p, pin: updated } : null); }}
          onDelete={() => { removePin(pinPopup.pin.id); setPinPopup(null); }}
          onClose={() => setPinPopup(null)}
        />
      )}

      {scale !== 1 && (
        <div className="absolute top-3 right-3 bg-panel border border-borderc rounded-md px-2 py-1 font-cinzel text-[11px] text-inksoft shadow-soft">
          {Math.round(scale * 100)}%
        </div>
      )}

      <input
        ref={mapFileInput}
        type="file"
        accept="image/*,video/webm,video/mp4"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleMapFile(f);
          e.target.value = "";
        }}
      />

      {!mobile && <Toolbar onAction={handleAction} isGm={isGm} />}

      {mobile && (
        <div className="absolute bottom-3 right-3 flex flex-col gap-1.5 z-30">
          <button
            onClick={() => handleAction("zoomin")}
            className="w-10 h-10 rounded-full bg-panel border border-borderc shadow-soft text-lg grid place-items-center"
          >
            ＋
          </button>
          <button
            onClick={() => handleAction("zoomout")}
            className="w-10 h-10 rounded-full bg-panel border border-borderc shadow-soft text-lg grid place-items-center"
          >
            －
          </button>
        </div>
      )}
    </div>
  );
}
