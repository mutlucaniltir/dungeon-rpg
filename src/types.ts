export interface Mods {
  str: number;
  dex: number;
  con: number;
  int: number;
  wis: number;
  cha: number;
  prof: number;
}

export interface Combatant {
  id: string;
  name: string;
  emoji: string;
  img?: string; // data URL or remote URL
  ac: number;
  hp: number;
  max: number;
  cr: string;
  init: number;
  color: string;
  player?: boolean;
  race?: string;
  owner?: string | null; // auth user id — who may move/edit this token
  status?: string[]; // active condition keys, see STATUSES
  sheet?: Sheet | null; // Phase 9 — D&D 5e SRD character sheet
  hidden?: boolean; // Phase 10 — staged on the GM-only layer, invisible to players
  size?: number; // footprint in cells: 1 = Med/Sm, 2 = Large, 3 = Huge (default 1)
  tempHp?: number; // temporary HP — absorbs damage before real HP (default 0)
  showName?: boolean; // render a nameplate under the token
  aura?: Aura | null; // a coloured aura ring (radius in feet)
  vision?: number;      // D1 — sight radius in feet for line-of-sight (default 60)
  darkvision?: number;  // feet of darkvision (see in darkness at dim level)
  light?: number;       // D2 — emitted bright-light radius in feet (0 = none)
  dimLight?: number;    // emitted dim-light radius (default = light × 2)
  lightColor?: string;  // hex color of emitted light (default #ffa040)
  death?: { s: number; f: number } | null; // E3 — death save successes/failures (PCs at 0 HP)
  delayed?: boolean; // E3 — stepped out of the initiative order
  dead?: boolean; // E3 — failed three death saves
  effects?: ActiveEffect[]; // Fix #1 — temporary buffs/debuffs
  rot?: number; // Fix #2 — token facing in degrees
  legendaryMax?: number;      // F7 — max legendary actions per round (3 for most bosses)
  legendaryActions?: number;  // F7 — remaining legendary actions this round
  reactionUsed?: boolean;     // F7 — reaction spent this round
}

// Fix #2 — a transient "look here" ping broadcast to the table (board px coords).
export interface Ping {
  id: string;
  x: number;
  y: number;
  color: string;
  at: number;
}

// Fix #1 — a temporary effect that modifies derived numbers / grants adv-dis.
// `rounds` ticks down on the holder's turn (null = until removed manually).
export interface ActiveEffect {
  id: string;
  name: string;
  rounds: number | null;
  ac?: number;
  attack?: number;
  damage?: number;
  save?: number;
  check?: number;
  attackDice?: string;      // dice bonus on attack rolls, e.g. "1d4" (Bless)
  saveDice?: string;        // dice bonus on saving throws, e.g. "1d4" (Bless)
  damageDice?: string;      // dice bonus on damage rolls, e.g. "1d6" (Hunter's Mark)
  checkDice?: string;       // dice bonus on ability checks, e.g. "1d4" (Guidance)
  attackAdv?: AdvMode;
  saveAdv?: AdvMode;
  incoming?: AdvMode;
  grantConditions?: string[]; // condition keys applied to the token while active
  concentration?: boolean;    // S6 — marks this as a concentration effect
}

// Quick-apply presets — dice riders are now real dice, not averages.
export const EFFECT_PRESETS: Omit<ActiveEffect, "id">[] = [
  { name: "Bless", rounds: 10, attackDice: "1d4", saveDice: "1d4" },
  { name: "Bane", rounds: 10, attack: -2, save: -2 },
  { name: "Guidance", rounds: 1, checkDice: "1d4" },
  { name: "Bardic Inspiration (d6)", rounds: 10, attackDice: "1d6", saveDice: "1d6", checkDice: "1d6" },
  { name: "Bardic Inspiration (d8)", rounds: 10, attackDice: "1d8", saveDice: "1d8", checkDice: "1d8" },
  { name: "Bardic Inspiration (d10)", rounds: 10, attackDice: "1d10", saveDice: "1d10", checkDice: "1d10" },
  { name: "Shield (spell)", rounds: 1, ac: 5 },
  { name: "Shield of Faith", rounds: 10, ac: 2 },
  { name: "Dodge", rounds: 1, incoming: "dis" },
  { name: "Rage", rounds: 10, damage: 2 },
  { name: "Hunter's Mark", rounds: 10, damageDice: "1d6" },
  { name: "Haste", rounds: 10, ac: 2, saveAdv: "adv" },
  { name: "Restrained", rounds: 10, incoming: "adv", attackAdv: "dis", grantConditions: ["restrained"] },
  { name: "Paralyzed", rounds: null, incoming: "adv", grantConditions: ["paralyzed"] },
  { name: "Poisoned", rounds: null, attackAdv: "dis", grantConditions: ["poisoned"] },
  { name: "Blinded", rounds: null, incoming: "adv", attackAdv: "dis", grantConditions: ["blinded"] },
  { name: "Frightened", rounds: null, attackAdv: "dis", grantConditions: ["frightened"] },
];

// D2 — a placed light source (torch/lamp). Coords are board px, radius in feet.
export interface Light {
  id: string;
  x: number;
  y: number;
  radius: number;       // bright-light radius (feet)
  dimRadius?: number;   // dim-light radius (feet; default = radius × 2)
  color?: string;       // hex color tint (default #ffa040)
  flicker?: boolean;    // animated opacity pulse for fire sources
}

// F8 — a polygonal region on the map that fires a trigger when tokens enter.
export type RegionTrigger = "damage" | "handout" | "sound" | "teleport";

export interface SceneRegion {
  id: string;
  label?: string;
  points: { x: number; y: number }[]; // board px
  trigger: RegionTrigger;
  // damage
  dmgDice?: string;       // e.g. "2d6"
  dmgType?: string;       // e.g. "fire"
  // handout
  handoutText?: string;
  // sound
  soundUrl?: string;
  soundLoop?: boolean;
  // teleport (snap to centroid of target region)
  teleportTo?: string;    // target region ID
  // display
  color?: string;
  visible?: boolean;      // show to players?
}

// D1 — a wall or door segment for dynamic line-of-sight. Coords are board px.
export interface Wall {
  id: string;
  kind: "wall" | "door";
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  open?: boolean; // doors: open doors don't block sight
}

export const DEFAULT_VISION = 60; // feet

export interface Aura {
  radius: number; // feet
  color: string;
}

export const SIZES: { value: number; label: string; abbr: string }[] = [
  { value: 1, label: "Medium", abbr: "M" },
  { value: 2, label: "Large", abbr: "L" },
  { value: 3, label: "Huge", abbr: "H" },
];

export const STATUSES: { key: string; emoji: string; label: string }[] = [
  { key: "poisoned", emoji: "🤢", label: "Poisoned" },
  { key: "stunned", emoji: "💫", label: "Stunned" },
  { key: "prone", emoji: "🔻", label: "Prone" },
  { key: "restrained", emoji: "⛓️", label: "Restrained" },
  { key: "blinded", emoji: "🙈", label: "Blinded" },
  { key: "frightened", emoji: "😱", label: "Frightened" },
  { key: "invisible", emoji: "👻", label: "Invisible" },
  { key: "paralyzed", emoji: "🧊", label: "Paralyzed" },
  { key: "petrified", emoji: "🪨", label: "Petrified" },
  { key: "incapacitated", emoji: "😵", label: "Incapacitated" },
  { key: "charmed", emoji: "💕", label: "Charmed" },
  { key: "deafened", emoji: "🔇", label: "Deafened" },
  { key: "grappled", emoji: "🤼", label: "Grappled" },
  { key: "unconscious", emoji: "💤", label: "Unconscious" },
  { key: "exhaustion", emoji: "😩", label: "Exhaustion" },
  { key: "concentrating", emoji: "✨", label: "Concentrating" },
];

export const STATUS_EMOJI: Record<string, string> = Object.fromEntries(
  STATUSES.map((s) => [s.key, s.emoji])
);

// A drawing stroke or text label on the map, synced per scene.
export interface Anno {
  id: string;
  owner?: string | null;
  kind: "line" | "text";
  color: string;
  points?: number[]; // line
  width?: number; // line
  x?: number; // text
  y?: number; // text
  text?: string; // text
  hidden?: boolean; // Phase 10 — GM-only note, invisible to players
}

// Structured payloads on a chat message.
export interface HpMeta {
  type: "hp";
  target: string; // combatant id
  targetName: string;
  delta: number; // negative = damage, positive = heal
}

// A click-to-roll result (ability check / save / skill), rendered as a card.
export interface RollMeta {
  type: "roll";
  title: string; // "Stealth check", "Dexterity save"
  rolls: number[]; // d20 face(s) rolled — 2 entries when adv/dis
  kept: number; // the d20 face used
  mod: number; // total modifier applied
  total: number; // kept + mod
  detail: string; // "DEX +3 · Prof +2"
  adv?: AdvMode; // null | "adv" | "dis"
  crit?: boolean; // natural 20
  fumble?: boolean; // natural 1
}

// S6 — spell with auto-effects posts this to let players pick targets to apply to.
export interface SpellEffectMeta {
  type: "spell_effect";
  casterId: string;
  casterName: string;
  spellName: string;
  effectDef: Omit<ActiveEffect, "id">;
  concentration: boolean;
}

export type MessageMeta = HpMeta | RollMeta | SpellEffectMeta;

// ---------- Phase 9: D&D 5e SRD character sheet ----------

export type AbilityKey = "str" | "dex" | "con" | "int" | "wis" | "cha";
export const ABILITY_KEYS: AbilityKey[] = ["str", "dex", "con", "int", "wis", "cha"];

export interface SheetAttack {
  id: string;
  name: string;
  ability: AbilityKey; // attack roll ability (str melee, dex finesse/ranged)
  proficient: boolean;
  dmg: string; // damage dice, e.g. "1d8"
  dmgType: string; // slashing, fire, ...
  addAbilityToDmg: boolean;
  range?: string; // "5 ft" or "150/600 ft"
}

// Phase A3 — inventory item. Weapons carry attack data so equipping one surfaces
// it in the Actions tab; armor/gear are tracked (weight, equip, attunement).
export interface InvItem {
  id: string;
  name: string;
  qty: number;
  weight?: number; // lb each
  kind: "weapon" | "armor" | "gear";
  equipped?: boolean;
  attuned?: boolean;
  notes?: string;
  // weapon attack data (kind === "weapon"):
  ability?: AbilityKey;
  dmg?: string;
  dmgType?: string;
  range?: string;
  // armor (display only):
  acText?: string;
}

export interface Currency {
  cp: number;
  sp: number;
  ep: number;
  gp: number;
  pp: number;
}

export const EMPTY_CURRENCY: Currency = { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 };

export interface Sheet {
  abilities: Record<AbilityKey, number>; // ability SCORES (8..20)
  prof: number; // proficiency bonus
  attacks: SheetAttack[];
  spellAbility?: AbilityKey; // int / wis / cha for casters
  spells: string[]; // known/prepared SRD spell ids
  slots: Record<string, { max: number; used: number }>; // "1".."9"
  saveProf?: AbilityKey[]; // saving throws the character is proficient in
  skillProf?: string[]; // skill keys (see SKILLS) the character is proficient in
  skillExpertise?: string[]; // skill keys with expertise (double proficiency)
  inventory?: InvItem[]; // A3 — carried items
  currency?: Currency; // A3 — coins
  level?: number; // A4 — total character level (sum of class levels)
  className?: string; // A4 — primary (first) class name, for back-compat displays
  classes?: { name: string; level: number }[]; // multiclass list; primary is first
  // Phase 1 (Foundry-parity sheet) — all optional & additive (jsonb, no migration):
  xp?: number; // experience points
  hdUsed?: number; // hit dice spent this rest (max = level)
  speed?: number; // walking speed in feet (default 30)
  senses?: { darkvision?: number; blindsight?: number; tremorsense?: number; truesight?: number };
  resistances?: string[]; // damage types
  immunities?: string[]; // damage types
  vulnerabilities?: string[]; // damage types
  conditionImmunities?: string[]; // condition keys
  languages?: string[];
  armorProf?: string[]; // e.g. "Light", "Medium", "Shields"
  weaponProf?: string[]; // e.g. "Simple", "Martial"
  toolProf?: string[];
  // S6 — feats chosen at level-up ASI breakpoints
  feats?: string[];
}

// S6 — ASI breakpoints (standard 5e; fighters/rogues get more but we use common for all)
export const ASI_LEVELS = new Set([4, 8, 12, 16, 19]);

// Reference lists for the sheet/editor chip pickers.
export const DAMAGE_TYPES = [
  "Acid", "Bludgeoning", "Cold", "Fire", "Force", "Lightning",
  "Necrotic", "Piercing", "Poison", "Psychic", "Radiant", "Slashing", "Thunder",
];
export const LANGUAGES = [
  "Common", "Dwarvish", "Elvish", "Giant", "Gnomish", "Goblin", "Halfling",
  "Orc", "Abyssal", "Celestial", "Draconic", "Deep Speech", "Infernal",
  "Primordial", "Sylvan", "Undercommon",
];
export const ARMOR_PROFS = ["Light", "Medium", "Heavy", "Shields"];
export const WEAPON_PROFS = ["Simple", "Martial"];

// Passive score for a skill (used by the sheet) = 10 + the skill modifier.
export const passiveScore = (mod: number) => 10 + mod;

// The 18 standard D&D 5e SRD skills and their governing ability.
export const SKILLS: { key: string; label: string; ability: AbilityKey }[] = [
  { key: "acrobatics", label: "Acrobatics", ability: "dex" },
  { key: "animal-handling", label: "Animal Handling", ability: "wis" },
  { key: "arcana", label: "Arcana", ability: "int" },
  { key: "athletics", label: "Athletics", ability: "str" },
  { key: "deception", label: "Deception", ability: "cha" },
  { key: "history", label: "History", ability: "int" },
  { key: "insight", label: "Insight", ability: "wis" },
  { key: "intimidation", label: "Intimidation", ability: "cha" },
  { key: "investigation", label: "Investigation", ability: "int" },
  { key: "medicine", label: "Medicine", ability: "wis" },
  { key: "nature", label: "Nature", ability: "int" },
  { key: "perception", label: "Perception", ability: "wis" },
  { key: "performance", label: "Performance", ability: "cha" },
  { key: "persuasion", label: "Persuasion", ability: "cha" },
  { key: "religion", label: "Religion", ability: "int" },
  { key: "sleight-of-hand", label: "Sleight of Hand", ability: "dex" },
  { key: "stealth", label: "Stealth", ability: "dex" },
  { key: "survival", label: "Survival", ability: "wis" },
];

export const ABILITY_NAME: Record<AbilityKey, string> = {
  str: "Strength",
  dex: "Dexterity",
  con: "Constitution",
  int: "Intelligence",
  wis: "Wisdom",
  cha: "Charisma",
};

export const abilityMod = (score: number) => Math.floor((score - 10) / 2);

export function sheetMods(sheet: Sheet | null | undefined): Record<string, number> {
  if (!sheet) return {};
  const m: Record<string, number> = { prof: sheet.prof };
  for (const k of ABILITY_KEYS) m[k] = abilityMod(sheet.abilities[k]);
  return m;
}

export function emptySheet(): Sheet {
  return {
    abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    prof: 2,
    attacks: [],
    spells: [],
    slots: {},
    saveProf: [],
    skillProf: [],
    skillExpertise: [],
    inventory: [],
    currency: { ...EMPTY_CURRENCY },
    level: 1,
    className: "",
    speed: 30,
  };
}

export interface MapToken {
  ref: string; // -> Combatant.id
  cx: number; // grid cell x
  cy: number; // grid cell y
}

// R1 — persistent GM-placed map markers.
export interface MapPin {
  id: string;
  x: number;           // board-px
  y: number;
  label: string;
  description?: string;
  journalId?: string;  // linked journal entry id
  icon: string;        // emoji (e.g. "📍", "⚠️", "🔑")
  visible: boolean;    // false = GM-only
}

// Phase 10 — a journal note / handout. GM authors; players see only what's
// shared with them (everyone, or their user id specifically).
export interface JournalEntry {
  id: string;
  title: string;
  body: string;
  imageUrl?: string | null;
  shareAll: boolean;
  sharedWith: string[]; // player user ids
}

// S3 — Campaign Chronicle: auto-logged + GM-curated session history.
export type ChronicleKind = "death" | "level_up" | "monster_slain" | "scene_enter" | "note";
export interface ChronicleEvent {
  id: string;
  kind: ChronicleKind;
  actor?: string; // character or monster name
  detail: string;
  icon: string;
  sessionNum: number;
  occurredAt: string; // ISO timestamp
}

// Phase 10 / C1 — audio jukebox. Tracks live in a GM-managed playlist; the
// `NowPlaying` state is broadcast so every client hears the same thing.
export type AudioChannel = "music" | "ambient";
export type TrackKind = AudioChannel | "sfx";

export interface AudioTrack {
  id: string;
  title: string;
  url: string;
  kind: TrackKind;
}

export interface AudioPlay {
  trackId: string;
  startedAt: number; // epoch ms, for late-join sync
  paused: boolean;
  volume: number; // 0..1, GM-set channel volume
}

export interface NowPlaying {
  music: AudioPlay | null;
  ambient: AudioPlay | null;
  sfx: { trackId: string; at: number } | null; // one-shot; `at` dedupes replays
}

export const EMPTY_NOW_PLAYING: NowPlaying = { music: null, ambient: null, sfx: null };

export type Channel = "Scene" | "Private" | "General";

export interface Message {
  id?: string; // uuid — used to dedupe optimistic vs realtime copies
  chan: Channel;
  who?: string;
  emoji?: string;
  text: string;
  mine?: boolean;
  sys?: boolean;
  meta?: MessageMeta | null;
  from?: string; // author user id
  to?: string; // Private: recipient user id
}

export type Tool =
  | "select"
  | "pan"
  | "ruler"
  | "image"
  | "text"
  | "draw"
  | "fog"
  | "grid"
  | "aoe"
  | "wall"
  | "shot"
  | "region"
  | "pin"
  | "weather";

export type WeatherType = "rain" | "snow" | "fog" | "ash" | "embers";

export type NpcCategory =
  | "Merchants & Traders"
  | "Guards & Military"
  | "Nobles & Royalty"
  | "Clergy & Mystics"
  | "Criminals & Rogues"
  | "Commoners & Laborers"
  | "Scholars & Mages"
  | "Innkeepers & Service"
  | "Custom";

export interface NpcTemplate {
  id: string;
  name: string;
  category: NpcCategory;
  race: string;
  occupation: string;
  background: string;
  personality: string;
  secret?: string;
  emoji: string;
  ac: number;
  hp: number;
  cr?: string;
  abilities?: Record<AbilityKey, number>;
}

export type AoeShape = "circle" | "cone" | "line" | "square";

// Phase 10 — per-scene grid alignment so the overlay matches an uploaded map's
// printed squares. size = px per cell, offset = where the first line sits.
export interface GridConfig {
  size: number;
  offsetX: number;
  offsetY: number;
}

export type AdvMode = null | "adv" | "dis";

// Phase 5 — guided character builder output (Phase 9: carries a full sheet)
export interface NewCharacter {
  name: string;
  className: string;
  emoji: string;
  color: string;
  ac: number;
  hp: number;
  mods: Mods;
  sheet?: Sheet;
}

export const GRID = 64; // px per cell (5 ft) — default before any alignment

export const DEFAULT_GRID: GridConfig = { size: GRID, offsetX: 0, offsetY: 0 };
