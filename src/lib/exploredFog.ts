// Explorer / remembered fog persistence (D3, gap-fix #3).
//
// The set of grid cells a player has *seen* on a scene is per-player and
// per-scene: each player explores different areas depending on their tokens'
// vision, and the GM sees everything. We persist it to localStorage so it
// survives reloads — the browser belongs to one player, so localStorage is
// naturally per-player. (Cross-device sync would need a DB table + RLS; this
// covers the common "I refreshed mid-session" case the gap analysis called out.)

const PREFIX = "onlyrpg.explored.";
// Cap to keep one scene's memory from growing unbounded in localStorage.
// A 40x-wide board is ~40*30 = 1200 cells; 20k is comfortable headroom.
const MAX_CELLS = 20000;

function key(sceneId: string, userId: string): string {
  return `${PREFIX}${sceneId}.${userId}`;
}

export function loadExplored(sceneId: string | null, userId: string | null): Set<string> {
  if (!sceneId || !userId) return new Set();
  try {
    const raw = localStorage.getItem(key(sceneId, userId));
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.filter((x) => typeof x === "string")) : new Set();
  } catch {
    return new Set();
  }
}

export function saveExplored(
  sceneId: string | null,
  userId: string | null,
  cells: Set<string>,
): void {
  if (!sceneId || !userId) return;
  try {
    const arr = cells.size > MAX_CELLS ? [...cells].slice(-MAX_CELLS) : [...cells];
    localStorage.setItem(key(sceneId, userId), JSON.stringify(arr));
  } catch {
    /* quota exceeded or storage unavailable — fog still works in-memory */
  }
}

export function clearExplored(sceneId: string | null, userId: string | null): void {
  if (!sceneId || !userId) return;
  try {
    localStorage.removeItem(key(sceneId, userId));
  } catch {
    /* ignore */
  }
}
