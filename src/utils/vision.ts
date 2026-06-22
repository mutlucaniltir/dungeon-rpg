// 2D line-of-sight: build the visibility polygon from a viewpoint against a set
// of blocking wall segments, clipped to a sight radius. Computed per client.

import type { Wall } from "../types";

export interface Seg {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface Pt {
  x: number;
  y: number;
}

// Distance along a unit ray (ox,oy)+t*(dx,dy) to segment s, or null if no hit.
function raySeg(ox: number, oy: number, dx: number, dy: number, s: Seg): number | null {
  const ex = s.x2 - s.x1;
  const ey = s.y2 - s.y1;
  const denom = dx * ey - dy * ex;
  if (Math.abs(denom) < 1e-9) return null; // parallel
  const ax = s.x1 - ox;
  const ay = s.y1 - oy;
  const t = (ax * ey - ay * ex) / denom;
  const u = (ax * dy - ay * dx) / denom;
  if (t >= 0 && u >= -1e-6 && u <= 1 + 1e-6) return t;
  return null;
}

// Closed doors block; open doors and disabled walls don't.
export function blockingSegs(walls: Wall[]): Seg[] {
  return walls
    .filter((w) => !(w.kind === "door" && w.open))
    .map((w) => ({ x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2 }));
}

// Star-shaped visibility polygon: cast rays at every wall endpoint (±epsilon)
// plus an even sampling of the radius circle, keep the nearest hit per ray.
export function visibilityPolygon(ox: number, oy: number, segs: Seg[], radius: number): Pt[] {
  const angles: number[] = [];
  for (const s of segs) {
    for (const [px, py] of [
      [s.x1, s.y1],
      [s.x2, s.y2],
    ]) {
      const a = Math.atan2(py - oy, px - ox);
      angles.push(a - 1e-4, a, a + 1e-4);
    }
  }
  // sample the circle so the polygon is bounded by the sight radius
  const STEP = Math.PI / 36; // 5°
  for (let a = -Math.PI; a < Math.PI; a += STEP) angles.push(a);
  angles.sort((a, b) => a - b);

  const pts: Pt[] = [];
  for (const a of angles) {
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    let best = radius;
    for (const s of segs) {
      const t = raySeg(ox, oy, dx, dy, s);
      if (t !== null && t < best) best = t;
    }
    pts.push({ x: ox + dx * best, y: oy + dy * best });
  }
  return pts;
}

export function pointInPolygon(px: number, py: number, poly: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}
