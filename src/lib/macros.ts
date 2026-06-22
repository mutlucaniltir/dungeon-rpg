// Personal macros (B4) and rollable tables (B5), stored per user in
// localStorage. Both feed the chat: a macro / table result is sent through
// store.send(), which evaluates any {expr} dice with the speaker's modifiers.

export interface Macro {
  id: string;
  label: string;
  text: string;
}

export interface RollTable {
  id: string;
  name: string;
  entries: string[]; // uniform weight; entries may contain {dice} expressions
}

const newId = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : "x" + Date.now() + Math.random().toString(36).slice(2);

const key = (kind: string, uid: string | null) => `onlyrpg.${kind}.${uid || "anon"}`;

function read<T>(k: string, fallback: T): T {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function loadMacros(uid: string | null): Macro[] {
  const m = read<Macro[]>(key("macros", uid), []);
  return m.length ? m : STARTER_MACROS.map((x) => ({ ...x, id: newId() }));
}
export function saveMacros(uid: string | null, m: Macro[]) {
  localStorage.setItem(key("macros", uid), JSON.stringify(m));
}

export function loadTables(uid: string | null): RollTable[] {
  const t = read<RollTable[] | null>(key("tables", uid), null);
  return t && t.length ? t : STARTER_TABLES.map((x) => ({ ...x, id: newId() }));
}
export function saveTables(uid: string | null, t: RollTable[]) {
  localStorage.setItem(key("tables", uid), JSON.stringify(t));
}

export const makeMacro = (label: string, text: string): Macro => ({ id: newId(), label, text });
export const makeTable = (name: string, entries: string[]): RollTable => ({ id: newId(), name, entries });

export function rollOn(t: RollTable): string {
  if (!t.entries.length) return "(empty table)";
  return t.entries[Math.floor(Math.random() * t.entries.length)];
}

const STARTER_MACROS: Omit<Macro, "id">[] = [
  { label: "Attack", text: "attacks: {1d20} to hit, {1d8} damage" },
  { label: "Initiative", text: "rolls initiative: {1d20}" },
  { label: "Perception", text: "Perception check: {1d20}" },
  { label: "Save", text: "saving throw: {1d20}" },
  { label: "Death save", text: "death save: {1d20}" },
];

const STARTER_TABLES: Omit<RollTable, "id">[] = [
  {
    name: "Minor Loot",
    entries: [
      "{2d6} gp",
      "a potion of healing",
      "{1d4} gemstones worth {1d6}×10 gp each",
      "a finely made dagger",
      "an old map to a nearby ruin",
      "nothing of value",
    ],
  },
  {
    name: "Wilderness Encounter",
    entries: [
      "{1d4} wolves on the prowl",
      "a lone bandit scout",
      "a wandering merchant with a cart",
      "{1d6} goblins setting an ambush",
      "an injured traveller in need of help",
      "the road is quiet",
    ],
  },
  {
    name: "Tavern Name",
    entries: [
      "The Prancing Pony",
      "The Rusty Tankard",
      "The Sleeping Dragon",
      "The Salty Mermaid",
      "The Gilded Griffon",
      "The Crooked Crown",
    ],
  },
  {
    name: "Wild Surge (sample)",
    entries: [
      "Your skin turns a vivid blue for a day.",
      "A burst of harmless sparks erupts around you.",
      "You are surrounded by faint, ghostly music for 1 minute.",
      "A potted plant sprouts at your feet.",
      "You regain {1d4} hit points.",
      "Your voice booms for the next minute.",
    ],
  },
];
