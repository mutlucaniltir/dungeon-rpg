// Parse a Universal VTT file (.uvtt / .dd2vtt / .df2vtt — Dungeondraft, Dungeon
// Alchemist, etc.) into our map + walls + doors + lights. UVTT coordinates are
// in grid units; we scale them to board px so they line up with the displayed
// map (which MapBoard draws at COLS*GRID wide).

import type { Light, Wall } from "../types";
import { GRID } from "../types";

const BOARD_W = 40 * GRID; // must match MapBoard COLS (40) * GRID

const uid = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : "u" + Date.now() + Math.random().toString(36).slice(2);

interface Pt {
  x: number;
  y: number;
}

export interface UvttResult {
  imageFile: File | null;
  gridSize: number; // board px per cell
  walls: Wall[];
  lights: Light[];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function parseUvtt(json: any): UvttResult {
  const res = json.resolution ?? {};
  const cols = res.map_size?.x || json.map_size?.x || 0;
  const gridSize = cols > 0 ? BOARD_W / cols : GRID;
  const S = gridSize; // scale grid units → board px

  const walls: Wall[] = [];
  const addPoly = (poly: Pt[], kind: "wall" | "door") => {
    for (let i = 0; i < poly.length - 1; i++) {
      const a = poly[i];
      const b = poly[i + 1];
      walls.push({ id: uid(), kind, x1: a.x * S, y1: a.y * S, x2: b.x * S, y2: b.y * S, open: false });
    }
  };

  const los: Pt[][] = [...(json.line_of_sight ?? []), ...(json.objects_line_of_sight ?? [])];
  for (const poly of los) if (Array.isArray(poly) && poly.length >= 2) addPoly(poly, "wall");

  for (const p of json.portals ?? []) {
    const b = p.bounds;
    if (Array.isArray(b) && b.length >= 2) {
      walls.push({
        id: uid(),
        kind: "door",
        x1: b[0].x * S,
        y1: b[0].y * S,
        x2: b[1].x * S,
        y2: b[1].y * S,
        open: p.closed === false,
      });
    }
  }

  const lights: Light[] = [];
  for (const l of json.lights ?? []) {
    if (!l.position) continue;
    lights.push({
      id: uid(),
      x: l.position.x * S,
      y: l.position.y * S,
      radius: Math.max(5, Math.round((l.range || 4) * 5)), // grid units → feet
      color: l.color ? "#" + String(l.color).slice(-6) : "#ffd9a0",
    });
  }

  let imageFile: File | null = null;
  if (typeof json.image === "string" && json.image.length > 100) {
    try {
      const b64 = json.image.replace(/^data:image\/\w+;base64,/, "");
      const bin = atob(b64);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      imageFile = new File([arr], "map.png", { type: "image/png" });
    } catch {
      /* leave imageFile null — GM can upload the image separately */
    }
  }

  return { imageFile, gridSize, walls, lights };
}
