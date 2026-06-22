// Typed access to the SRD 5.1 data (CC-BY-4.0, generated from 5e-bits/5e-database).
// Weapons + conditions are small and bundled; the 319-spell list is lazy-loaded
// as its own chunk the first time a spell UI opens.

import weaponsJson from "./weapons.json";
import conditionsJson from "./conditions.json";
import type { AbilityKey, InvItem, Sheet, SheetAttack } from "../types";

export interface SrdWeapon {
  id: string;
  name: string;
  cat: string; // "simple-melee" | "simple-ranged" | "martial-melee" | "martial-ranged"
  dmg: string;
  dmgType: string;
  props: string[];
  range?: { normal: number; long?: number };
  versatile?: string;
}

export interface SrdSpell {
  id: string;
  name: string;
  level: number; // 0 = cantrip
  school: string;
  classes: string[];
  time: string;
  range: string;
  components: string;
  material?: string;
  duration: string;
  desc: string;
  higher?: string;
  concentration?: boolean;
  ritual?: boolean;
  attack?: "melee" | "ranged"; // spell attack roll
  save?: string; // ability index for saving throw
  saveSuccess?: string; // "half" | "none" | ...
  dmg?: {
    type?: string;
    atSlot?: Record<string, string>; // min slot level -> dice
    atChar?: Record<string, string>; // character level -> dice (cantrips)
  };
  heal?: Record<string, string>; // slot level -> healing dice
  aoe?: string;
}

export interface SrdCondition {
  id: string;
  name: string;
  desc: string;
}

export const WEAPONS = weaponsJson as SrdWeapon[];
export const CONDITIONS = conditionsJson as SrdCondition[];
export const CONDITION_BY_ID: Record<string, SrdCondition> = Object.fromEntries(
  CONDITIONS.map((c) => [c.id, c])
);

let spellsCache: SrdSpell[] | null = null;
export async function loadSpells(): Promise<SrdSpell[]> {
  if (!spellsCache) {
    const mod = await import("./spells.json");
    spellsCache = mod.default as SrdSpell[];
  }
  return spellsCache;
}
export function spellsIfLoaded(): SrdSpell[] | null {
  return spellsCache;
}

// ---------- Monsters (curated SRD bestiary, lazy-loaded chunk) ----------

export interface SrdMonsterAttack {
  name: string;
  ability: AbilityKey;
  dmg: string;
  dmgType: string;
  range?: string;
}

export interface StatText {
  name: string;
  desc: string;
}

export interface SrdMonster {
  id: string;
  name: string;
  emoji: string;
  size: string; // Tiny..Gargantuan
  type: string; // beast, humanoid, undead, ...
  cr: string; // "1/4", "5", ...
  xp?: number;
  ac: number;
  hp: number;
  hitDice?: string;
  speed?: string;
  prof: number;
  scores: Record<AbilityKey, number>;
  attacks: SrdMonsterAttack[]; // structured — drives the spawned token's sheet
  // ---- rich statblock fields (present in the generated full SRD set) ----
  alignment?: string;
  acNote?: string;
  saves?: { ability: string; bonus: number }[];
  skills?: { name: string; bonus: number }[];
  senses?: string;
  languages?: string;
  vulnerabilities?: string;
  resistances?: string;
  immunities?: string;
  conditionImmunities?: string;
  traits?: StatText[];
  actions?: StatText[];
  legendary?: StatText[];
  reactions?: StatText[];
}

let monstersCache: SrdMonster[] | null = null;
export async function loadMonsters(): Promise<SrdMonster[]> {
  if (!monstersCache) {
    const mod = await import("./monsters.json");
    monstersCache = mod.default as SrdMonster[];
  }
  return monstersCache;
}

// Footprint in grid cells from the creature's size category.
export function monsterSizeToCells(size: string): number {
  if (size === "Large") return 2;
  if (size === "Huge") return 3;
  if (size === "Gargantuan") return 4;
  return 1;
}

// Build a Phase-9 sheet from a monster so its attacks roll through the same
// attack engine players use.
export function monsterToSheet(m: SrdMonster): Sheet {
  return {
    abilities: { ...m.scores },
    prof: m.prof,
    attacks: m.attacks.map((a, i) => ({
      id: `atk-${m.id}-${i}`,
      name: a.name,
      ability: a.ability,
      proficient: true,
      dmg: a.dmg,
      dmgType: a.dmgType,
      addAbilityToDmg: true,
      range: a.range,
    })),
    spells: [],
    slots: {},
    saveProf: [],
    skillProf: [],
    skillExpertise: [],
  };
}

// Sort key so the bestiary lists by challenge rating (handles "1/8" etc.).
export function crValue(cr: string): number {
  if (cr.includes("/")) {
    const [a, b] = cr.split("/").map(Number);
    return a / b;
  }
  return Number(cr) || 0;
}

// Which ability a weapon attack uses (finesse may use dex; ranged uses dex).
export function weaponAbility(w: SrdWeapon, dexBetter: boolean): AbilityKey {
  if (w.cat.endsWith("ranged")) return "dex";
  if (w.props.includes("finesse") && dexBetter) return "dex";
  return "str";
}

// ---------- Inventory / equipment (A3) ----------

export interface SrdArmor {
  id: string;
  name: string;
  acText: string; // display: "14 + Dex (max 2)", "16", "+2"
  weight: number; // lb
  kind: "light" | "medium" | "heavy" | "shield";
}

export const SRD_ARMOR: SrdArmor[] = [
  { id: "padded", name: "Padded", acText: "11 + Dex", weight: 8, kind: "light" },
  { id: "leather", name: "Leather", acText: "11 + Dex", weight: 10, kind: "light" },
  { id: "studded-leather", name: "Studded Leather", acText: "12 + Dex", weight: 13, kind: "light" },
  { id: "hide", name: "Hide", acText: "12 + Dex (max 2)", weight: 12, kind: "medium" },
  { id: "chain-shirt", name: "Chain Shirt", acText: "13 + Dex (max 2)", weight: 20, kind: "medium" },
  { id: "scale-mail", name: "Scale Mail", acText: "14 + Dex (max 2)", weight: 45, kind: "medium" },
  { id: "breastplate", name: "Breastplate", acText: "14 + Dex (max 2)", weight: 20, kind: "medium" },
  { id: "half-plate", name: "Half Plate", acText: "15 + Dex (max 2)", weight: 40, kind: "medium" },
  { id: "ring-mail", name: "Ring Mail", acText: "14", weight: 40, kind: "heavy" },
  { id: "chain-mail", name: "Chain Mail", acText: "16", weight: 55, kind: "heavy" },
  { id: "splint", name: "Splint", acText: "17", weight: 60, kind: "heavy" },
  { id: "plate", name: "Plate", acText: "18", weight: 65, kind: "heavy" },
  { id: "shield", name: "Shield", acText: "+2", weight: 6, kind: "shield" },
];

let invSeq = 0;
const invId = (base: string) => `inv-${base}-${Date.now()}-${invSeq++}`;

export function weaponToInvItem(w: SrdWeapon, dexBetter: boolean): InvItem {
  return {
    id: invId(w.id),
    name: w.name,
    qty: 1,
    kind: "weapon",
    equipped: false,
    ability: weaponAbility(w, dexBetter),
    dmg: w.dmg,
    dmgType: w.dmgType,
    range: w.range
      ? w.range.long
        ? `${w.range.normal}/${w.range.long} ft`
        : `${w.range.normal} ft`
      : undefined,
  };
}

export function armorToInvItem(a: SrdArmor): InvItem {
  return { id: invId(a.id), name: a.name, qty: 1, kind: "armor", equipped: false, weight: a.weight, acText: a.acText };
}

export function gearInvItem(name: string, qty: number, weight?: number): InvItem {
  return { id: invId("gear"), name: name.trim() || "Item", qty: Math.max(1, qty), kind: "gear", weight };
}

export function weaponToAttack(w: SrdWeapon, dexBetter: boolean): SheetAttack {
  return {
    id: "atk-" + w.id + "-" + Date.now(),
    name: w.name,
    ability: weaponAbility(w, dexBetter),
    proficient: true,
    dmg: w.dmg,
    dmgType: w.dmgType,
    addAbilityToDmg: true,
    range: w.range
      ? w.range.long
        ? `${w.range.normal}/${w.range.long} ft`
        : `${w.range.normal} ft`
      : undefined,
  };
}

// ---------- Level-1 class presets (SRD classes) ----------

export interface ClassPreset {
  emoji: string;
  ac: number;
  hp: number;
  scores: Record<AbilityKey, number>;
  weapons: string[]; // SRD weapon ids
  spellAbility?: AbilityKey;
  spells?: string[]; // SRD spell ids (cantrips + level 1)
  slots1?: number; // level-1 slots
  saves?: AbilityKey[]; // the class's two saving-throw proficiencies
}

export const CLASS_PRESETS: Record<string, ClassPreset> = {
  Fighter: {
    emoji: "⚔️", ac: 16, hp: 12,
    scores: { str: 16, dex: 12, con: 14, int: 10, wis: 10, cha: 8 },
    weapons: ["longsword", "longbow"],
  },
  Barbarian: {
    emoji: "🪓", ac: 14, hp: 14,
    scores: { str: 16, dex: 12, con: 16, int: 8, wis: 10, cha: 8 },
    weapons: ["greataxe", "handaxe"],
  },
  Rogue: {
    emoji: "🗡️", ac: 14, hp: 9,
    scores: { str: 10, dex: 16, con: 12, int: 12, wis: 10, cha: 12 },
    weapons: ["rapier", "shortbow", "dagger"],
  },
  Ranger: {
    emoji: "🏹", ac: 14, hp: 11,
    scores: { str: 12, dex: 16, con: 12, int: 8, wis: 14, cha: 8 },
    weapons: ["longbow", "shortsword"],
    spellAbility: "wis",
    spells: ["hunters-mark", "cure-wounds"],
    slots1: 2,
  },
  Wizard: {
    emoji: "🧙", ac: 12, hp: 8,
    scores: { str: 8, dex: 14, con: 12, int: 16, wis: 12, cha: 10 },
    weapons: ["dagger"],
    spellAbility: "int",
    spells: ["fire-bolt", "ray-of-frost", "magic-missile", "shield", "mage-armor", "sleep"],
    slots1: 2,
  },
  Sorcerer: {
    emoji: "🔥", ac: 12, hp: 8,
    scores: { str: 8, dex: 14, con: 14, int: 10, wis: 10, cha: 16 },
    weapons: ["dagger"],
    spellAbility: "cha",
    spells: ["fire-bolt", "light", "burning-hands", "shield", "magic-missile"],
    slots1: 2,
  },
  Warlock: {
    emoji: "🔮", ac: 13, hp: 10,
    scores: { str: 8, dex: 14, con: 14, int: 10, wis: 10, cha: 16 },
    weapons: ["dagger"],
    spellAbility: "cha",
    spells: ["eldritch-blast", "chill-touch", "charm-person", "witch-bolt"],
    slots1: 1,
  },
  Cleric: {
    emoji: "✨", ac: 16, hp: 10,
    scores: { str: 14, dex: 8, con: 14, int: 10, wis: 16, cha: 10 },
    weapons: ["mace"],
    spellAbility: "wis",
    spells: ["sacred-flame", "guidance", "cure-wounds", "guiding-bolt", "bless", "healing-word"],
    slots1: 2,
  },
  Druid: {
    emoji: "🌿", ac: 14, hp: 10,
    scores: { str: 10, dex: 12, con: 14, int: 10, wis: 16, cha: 8 },
    weapons: ["quarterstaff", "sickle"],
    spellAbility: "wis",
    spells: ["produce-flame", "shillelagh", "cure-wounds", "entangle", "thunderwave"],
    slots1: 2,
  },
  Bard: {
    emoji: "🎵", ac: 13, hp: 9,
    scores: { str: 8, dex: 14, con: 12, int: 10, wis: 10, cha: 16 },
    weapons: ["rapier"],
    spellAbility: "cha",
    spells: ["vicious-mockery", "dancing-lights", "healing-word", "charm-person", "thunderwave"],
    slots1: 2,
  },
  Paladin: {
    emoji: "🛡️", ac: 16, hp: 12,
    scores: { str: 16, dex: 8, con: 14, int: 8, wis: 10, cha: 14 },
    weapons: ["longsword", "javelin"],
    spellAbility: "cha",
    spells: ["bless", "divine-favor", "cure-wounds"],
    slots1: 2,
  },
  Monk: {
    emoji: "🥋", ac: 15, hp: 9,
    scores: { str: 12, dex: 16, con: 12, int: 10, wis: 14, cha: 8 },
    weapons: ["quarterstaff", "shortsword"],
  },
};

// Standard 5e saving-throw proficiencies per class (each class has two).
const CLASS_SAVES: Record<string, AbilityKey[]> = {
  Fighter: ["str", "con"],
  Barbarian: ["str", "con"],
  Rogue: ["dex", "int"],
  Ranger: ["str", "dex"],
  Wizard: ["int", "wis"],
  Sorcerer: ["con", "cha"],
  Warlock: ["wis", "cha"],
  Cleric: ["wis", "cha"],
  Druid: ["int", "wis"],
  Bard: ["dex", "cha"],
  Paladin: ["wis", "cha"],
  Monk: ["str", "dex"],
};

// ---------- Leveling & progression (A4) ----------

export const CLASS_LIST = Object.keys(CLASS_PRESETS);

export function profForLevel(level: number): number {
  return 2 + Math.floor((Math.max(1, level) - 1) / 4);
}

// Cumulative XP required to reach each level (index = level, 1..20; 0 unused).
export const XP_FOR_LEVEL = [
  0, 0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000,
  120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000,
];

// Average HP gained per level after 1st, by hit die (die/2 + 1).
export function hitDieAvg(cls: string): number {
  if (cls === "Barbarian") return 7; // d12
  if (cls === "Fighter" || cls === "Paladin" || cls === "Ranger") return 6; // d10
  if (cls === "Wizard" || cls === "Sorcerer") return 4; // d6
  return 5; // d8 (everyone else)
}

// Hit-die size (faces) per class — drives the sheet's hit-dice display (e.g. "d10").
export function hitDieSize(cls: string): number {
  if (cls === "Barbarian") return 12;
  if (cls === "Fighter" || cls === "Paladin" || cls === "Ranger") return 10;
  if (cls === "Wizard" || cls === "Sorcerer") return 6;
  return 8;
}

type CasterType = "full" | "half" | "warlock" | "none";
function casterType(cls: string): CasterType {
  if (["Wizard", "Cleric", "Druid", "Bard", "Sorcerer"].includes(cls)) return "full";
  if (cls === "Paladin" || cls === "Ranger") return "half";
  if (cls === "Warlock") return "warlock";
  return "none";
}

// Standard SRD spell-slot tables, indexed [level][spellLevel-1] = slot count.
const FULL_SLOTS: number[][] = [
  [], [2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2],
  [4, 3, 3, 3, 1], [4, 3, 3, 3, 2], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1, 1], [4, 3, 3, 3, 3, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 3, 2, 2, 1, 1],
];
const HALF_SLOTS: number[][] = [
  [], [], [2], [3], [3], [4, 2], [4, 2], [4, 3], [4, 3], [4, 3, 2], [4, 3, 2],
  [4, 3, 3], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 2],
  [4, 3, 3, 3, 1], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2], [4, 3, 3, 3, 2],
];

function tableSlots(table: number[][], level: number): Record<string, { max: number }> {
  const row = table[Math.max(0, Math.min(20, level))] || [];
  const out: Record<string, { max: number }> = {};
  row.forEach((n, i) => {
    if (n > 0) out[String(i + 1)] = { max: n };
  });
  return out;
}

function warlockSlots(level: number): Record<string, { max: number }> {
  if (level < 1) return {};
  const sl = level >= 9 ? 5 : level >= 7 ? 4 : level >= 5 ? 3 : level >= 3 ? 2 : 1;
  const count = level >= 17 ? 4 : level >= 11 ? 3 : level >= 2 ? 2 : 1;
  return { [String(sl)]: { max: count } };
}

// One entry in a (possibly multiclass) character's class list.
export interface ClassLevel {
  name: string;
  level: number;
}

export const totalLevel = (classes: ClassLevel[]): number =>
  classes.reduce((n, c) => n + Math.max(0, c.level), 0);

// Multiclass spell slots (PHB rule): full casters add their full level, half
// casters (Paladin/Ranger) add floor(level/2); look the combined caster level up
// in the full-caster table. Warlock pact magic is tracked separately and merged.
export function multiclassSlots(classes: ClassLevel[]): Record<string, { max: number }> {
  let casterLevel = 0;
  for (const c of classes) {
    const t = casterType(c.name);
    if (t === "full") casterLevel += c.level;
    else if (t === "half") casterLevel += Math.floor(c.level / 2);
  }
  const out: Record<string, { max: number }> = { ...tableSlots(FULL_SLOTS, casterLevel) };
  const warlockLvls = classes.filter((c) => casterType(c.name) === "warlock").reduce((n, c) => n + c.level, 0);
  if (warlockLvls > 0) {
    for (const [lvl, v] of Object.entries(warlockSlots(warlockLvls))) {
      out[lvl] = { max: (out[lvl]?.max ?? 0) + v.max };
    }
  }
  return out;
}

// Slots for a whole class list: single class uses its own table (so a lone
// half-caster keeps its proper progression); 2+ classes use the multiclass rule.
export function slotsForClasses(classes: ClassLevel[]): Record<string, { max: number }> {
  if (classes.length === 0) return {};
  if (classes.length === 1) return slotsForClassLevel(classes[0].name, classes[0].level);
  return multiclassSlots(classes);
}

// Total max HP from a class list: the very first character level takes the max
// hit die; every level after takes the class average; CON applies per level.
export function hpForClasses(classes: ClassLevel[], conMod: number): number {
  let hp = 0;
  let levels = 0;
  let first = true;
  for (const c of classes) {
    for (let i = 0; i < c.level; i++) {
      hp += first ? hitDieSize(c.name) : hitDieAvg(c.name);
      first = false;
      levels += 1;
    }
  }
  return Math.max(1, hp + conMod * levels);
}

// Spell slots for a class at a level (max counts only; caller preserves "used").
export function slotsForClassLevel(cls: string, level: number): Record<string, { max: number }> {
  switch (casterType(cls)) {
    case "full":
      return tableSlots(FULL_SLOTS, level);
    case "half":
      return tableSlots(HALF_SLOTS, level);
    case "warlock":
      return warlockSlots(level);
    default:
      return {};
  }
}

export function classSpellAbility(cls: string): AbilityKey | undefined {
  return CLASS_PRESETS[cls]?.spellAbility;
}

export function presetToSheet(cls: string): Sheet {
  const p = CLASS_PRESETS[cls];
  const dexBetter = p.scores.dex > p.scores.str;
  const attacks: SheetAttack[] = p.weapons
    .map((id) => WEAPONS.find((w) => w.id === id))
    .filter((w): w is SrdWeapon => !!w)
    .map((w) => weaponToAttack(w, dexBetter));
  return {
    abilities: { ...p.scores },
    prof: 2,
    attacks,
    spellAbility: p.spellAbility,
    spells: (p.spells || []).filter(Boolean),
    slots: p.slots1 ? { "1": { max: p.slots1, used: 0 } } : {},
    saveProf: p.saves ?? CLASS_SAVES[cls] ?? [],
    skillProf: [],
    skillExpertise: [],
    level: 1,
    className: cls,
  };
}
