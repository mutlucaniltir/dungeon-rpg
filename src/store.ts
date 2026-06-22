import { create } from "zustand";
import type {
  AbilityKey,
  ActiveEffect,
  AdvMode,
  Anno,
  AudioChannel,
  AudioTrack,
  Channel,
  Combatant,
  JournalEntry,
  Light,
  MapToken,
  Message,
  ChronicleEvent,
  ChronicleKind,
  NewCharacter,
  NowPlaying,
  NpcTemplate,
  Ping,
  RollMeta,
  SceneRegion,
  Sheet,
  SheetAttack,
  SpellEffectMeta,
  Tool,
  TrackKind,
  Wall,
  WeatherType,
} from "./types";
import type { GridConfig, MapPin } from "./types";
import { ABILITY_NAME, abilityMod, ASI_LEVELS, DEFAULT_GRID, emptySheet, EMPTY_NOW_PLAYING, GRID, sheetMods, SKILLS } from "./types";
import { evalExpr, rollDie } from "./utils/dice";
import {
  attackConditionAdv,
  combineAdv,
  resolveAttack,
  resolveSpell,
  rollDiceExpr,
  type ActionResult,
} from "./utils/combat";
import { aggregateEffects, conditionAutoFail, conditionSaveAdv } from "./utils/effects";
import { pointInPolygon } from "./utils/vision";
import type { SrdMonster, SrdSpell } from "./data/srd";
import {
  classSpellAbility,
  hitDieSize,
  hpForClasses,
  monsterSizeToCells,
  monsterToSheet,
  profForLevel,
  slotsForClasses,
  totalLevel,
  type ClassLevel,
} from "./data/srd";
import { SPELL_AUTO_EFFECTS } from "./data/spellEffects";
import { MODS, TOKCOLORS } from "./data/seed";
import { applyTheme, getTheme, type ThemeId } from "./lib/theme";
import { t, type Lang } from "./lib/i18n";
import { broadcastChat } from "./lib/realtime";
import {
  clearLights,
  clearWalls,
  clearRegions,
  deleteAnno,
  deleteLight,
  deletePin,
  deleteRegion,
  deleteTokenRow,
  deleteWall,
  insertAnno,
  insertLight,
  insertPin,
  insertRegion,
  fetchSceneState,
  insertMessage,
  insertWall,
  modelsToRow,
  replaceLights,
  replaceWalls,
  rowToAnno,
  rowToJournal,
  rowToLight,
  rowToMessage,
  rowToModels,
  updateCustomNpcs,
  rowToPin,
  rowToRegion,
  rowToWall,
  updatePin,
  updateRegion,
  updateSceneDark,
  updateSceneWeather,
  ChronicleRow,
  insertChronicleEvent,
  deleteChronicleEvent as deleteChronicleEventRow,
  rowToChronicle,
  updateSceneLos,
  updateWall,
  updateNowPlaying,
  updatePlaylist,
  updateSceneFog,
  updateSceneGrid,
  updateSceneMap,
  updateSceneState,
  upsertToken,
  type AnnoRow,
  type FogState,
  type JournalRow,
  type MemberInfo,
  type LightRow,
  type MessageRow,
  type PinRow,
  type RegionRow,
  type SceneLoad,
  type SceneSummary,
  type TokenRow,
  type WallRow,
} from "./lib/db";

interface State {
  combatants: Combatant[];
  mapTokens: MapToken[];
  messages: Message[];
  annos: Anno[];
  journal: JournalEntry[];
  round: number;
  activeId: string;
  selectedId: string;
  sheetOpenId: string | null; // token whose full character sheet is open (Phase 1)
  journalOpen: boolean; // Journal modal visibility (dock + topbar share this)
  jukeboxOpen: boolean; // Jukebox modal visibility
  bestiaryOpen: boolean; // GM bestiary modal (opened from the dock)
  encounterOpen: boolean; // GM encounter builder modal
  spellbookOpen: boolean; // spell compendium modal (everyone)
  chronicleOpen: boolean;
  chronicle: ChronicleEvent[];
  npcLibraryOpen: boolean;
  customNpcs: NpcTemplate[];
  // S6 automation
  asiPendingId: string | null; // token waiting for ASI/feat selection after level-up
  spellEnforcement: boolean;   // GM toggle: warn when casting un-prepared spells
  theme: ThemeId; // active color theme (mirrors the data-theme attribute)
  lang: Lang; // UI language
  hudEnabled: boolean; // show the on-map token HUD on selection

  channel: Channel;
  dmTarget: string; // Private channel: recipient user id
  curDie: number;
  dieCount: number;
  advMode: AdvMode;
  hidden: boolean;

  tool: Tool;
  mapImage: string | null;
  toast: string | null;

  sceneId: string | null;
  ready: boolean;
  isGm: boolean;
  userId: string | null;
  campaignId: string | null;
  campaignName: string;
  joinCode: string | null;
  scenes: SceneSummary[];
  members: MemberInfo[];
  names: Record<string, string>; // uid → display name (schema_v17 profiles)

  onlineIds: string[];
  appliedIds: string[]; // damage proposals this GM already applied
  lastDice: { id: number; sides: number; faces: number[] } | null; // C3 — drives the 3D dice overlay
  pings: Ping[]; // Fix #2 — transient map pings
  myRedo: Anno[]; // local redo stack for own undone annotations

  gridVisible: boolean;
  fogEnabled: boolean;
  fogRevealed: string[];
  grid: GridConfig;
  gmLayer: boolean; // GM: new drawings/labels go on the hidden layer

  walls: Wall[];
  losEnabled: boolean; // scene dynamic-lighting toggle
  lights: Light[];
  dark: boolean; // scene darkness — vision needs light
  regions: SceneRegion[];
  pins: MapPin[];
  weather: WeatherType | null;

  playlist: AudioTrack[];
  nowPlaying: NowPlaying;
  audioEnabled: boolean; // local: has this client unlocked audio playback
  audioMuted: boolean; // local
  masterVol: number; // local 0..1

  selected: () => Combatant | undefined;
  active: () => Combatant | undefined;
  canEdit: (id: string) => boolean;
  myCharacter: () => Combatant | undefined;

  select: (id: string) => void;
  openSheet: (id: string) => void;
  closeSheet: () => void;
  setJournalOpen: (b: boolean) => void;
  setJukeboxOpen: (b: boolean) => void;
  setBestiaryOpen: (b: boolean) => void;
  setEncounterOpen: (b: boolean) => void;
  setSpellbookOpen: (b: boolean) => void;
  setChronicleOpen: (b: boolean) => void;
  logChronicle: (e: Omit<ChronicleEvent, "id" | "occurredAt" | "sessionNum">) => void;
  setNpcLibraryOpen: (b: boolean) => void;
  addCustomNpc: (npc: NpcTemplate) => void;
  updateCustomNpc: (npc: NpcTemplate) => void;
  deleteCustomNpc: (id: string) => void;
  spawnNpc: (npc: NpcTemplate) => void;
  applyRemoteNpcs: (npcs: NpcTemplate[]) => void;
  // S6 automation
  setAsiPending: (id: string | null) => void;
  applyAsi: (id: string, changes: Partial<Record<AbilityKey, number>>, feat?: string) => void;
  setSpellEnforcement: (b: boolean) => void;
  applySpellEffect: (casterId: string, effectDef: Omit<ActiveEffect, "id">, targetId: string, concentration: boolean) => void;
  spendHitDie: (id: string) => void;
  rollAoeDamage: (formula: string, targetIds: string[]) => void;
  addChronicleNote: (text: string, sessionLabel?: string) => void;
  removeChronicleEvent: (id: string) => void;
  applyRemoteChronicle: (row: ChronicleRow) => void;
  applyRemoteChronicleDelete: (id: string) => void;
  setTheme: (id: ThemeId) => void;
  setLang: (l: Lang) => void;
  setHudEnabled: (b: boolean) => void;
  changeHP: (id: string, delta: number) => void;
  applyProposal: (msg: Message) => void;
  advanceTurn: (dir: number) => void;
  rollInitiativeAll: () => void;
  rollDeathSave: (id: string) => void;
  toggleDelay: (id: string) => void;
  actNow: (id: string) => void;
  addEffect: (id: string, effect: Omit<ActiveEffect, "id">) => void;
  removeEffect: (id: string, effectId: string) => void;
  moveToken: (ref: string, cx: number, cy: number) => void;
  updateToken: (
    id: string,
    patch: Partial<
      Pick<Combatant, "name" | "ac" | "hp" | "max" | "init" | "size" | "tempHp" | "showName" | "aura" | "vision" | "darkvision" | "light" | "dimLight" | "lightColor" | "rot" | "legendaryMax" | "legendaryActions" | "reactionUsed">
    >
  ) => void;
  updateSheet: (id: string, sheet: Sheet) => void;
  levelUp: (id: string, className: string) => void;
  levelDown: (id: string, className: string) => void;
  performAttack: (attackerId: string, targetId: string, atk: SheetAttack) => void;
  castSpell: (casterId: string, spell: SrdSpell, slot: number, targetId: string | null) => void;
  rollCheck: (id: string, kind: "ability" | "save" | "skill", key: string) => void;
  toggleStatus: (id: string, key: string) => void;
  toggleTokenHidden: (id: string) => void;
  removeToken: (id: string) => void;
  setTool: (t: Tool) => void;
  setSceneMap: (url: string) => void;
  addToken: (name: string, img: string, hidden?: boolean) => void;
  spawnMonster: (m: SrdMonster, opts?: { cx?: number; cy?: number; hidden?: boolean }) => void;
  createCharacter: (c: NewCharacter) => void;
  setChannel: (c: Channel) => void;
  setDmTarget: (uid: string) => void;
  setDie: (d: number) => void;
  setCount: (n: number) => void;
  setAdv: (m: AdvMode) => void;
  toggleHidden: () => void;
  toggleGrid: () => void;
  toggleGmLayer: () => void;
  setGrid: (patch: Partial<GridConfig>, persistIt: boolean) => void;
  addWall: (w: Omit<Wall, "id">) => void;
  removeWall: (id: string) => void;
  toggleDoor: (id: string) => void;
  clearAllWalls: () => void;
  setLos: (enabled: boolean) => void;
  applyRemoteWall: (row: WallRow) => void;
  applyRemoteWallDelete: (id: string) => void;
  addLight: (x: number, y: number, radius: number, opts?: { dimRadius?: number; color?: string; flicker?: boolean }) => void;
  removeLight: (id: string) => void;
  clearAllLights: () => void;
  setDark: (dark: boolean) => void;
  setWeather: (w: WeatherType | null) => void;
  applyRemoteLight: (row: LightRow) => void;
  applyRemoteLightDelete: (id: string) => void;
  addRegion: (r: SceneRegion) => void;
  saveRegion: (r: SceneRegion) => void;
  removeRegion: (id: string) => void;
  clearAllRegions: () => void;
  applyRemoteRegion: (row: RegionRow) => void;
  applyRemoteRegionDelete: (id: string) => void;
  addPin: (p: MapPin) => void;
  savePin: (p: MapPin) => void;
  removePin: (id: string) => void;
  applyRemotePin: (row: PinRow) => void;
  applyRemotePinDelete: (id: string) => void;
  importMap: (p: { mapUrl: string | null; gridSize: number; walls: Wall[]; lights: Light[] }) => void;
  applyFog: (enabled: boolean, revealed: string[], persistIt: boolean) => void;
  send: (text: string) => void;
  showToast: (msg: string) => void;
  showDice: (sides: number, faces: number[]) => void;
  showPing: (p: Ping) => void;
  resetScene: () => void;
  setOnline: (ids: string[]) => void;
  setNames: (m: Record<string, string>) => void;
  setScenes: (scenes: SceneSummary[]) => void;

  addTrack: (title: string, url: string, kind: TrackKind) => void;
  removeTrack: (id: string) => void;
  playTrack: (channel: AudioChannel, trackId: string) => void;
  stopChannel: (channel: AudioChannel) => void;
  togglePauseChannel: (channel: AudioChannel) => void;
  setChannelVolume: (channel: AudioChannel, vol: number) => void;
  playSfx: (trackId: string) => void;
  enableAudio: () => void;
  setMuted: (b: boolean) => void;
  setMasterVol: (n: number) => void;
  applyRemoteAudio: (p: { playlist: AudioTrack[]; nowPlaying: NowPlaying }) => void;

  addAnno: (a: Omit<Anno, "id" | "owner">) => void;
  undoAnno: () => void;
  redoAnno: () => void;

  loadScene: (p: SceneLoad) => void;
  applyRemoteToken: (row: TokenRow) => void;
  applyRemoteTokenDelete: (id: string) => void;
  applyRemoteMessage: (row: MessageRow) => void;
  applyRemoteChat: (m: Message) => void;
  applyRemoteAnno: (row: AnnoRow) => void;
  applyRemoteAnnoDelete: (id: string) => void;
  applyRemoteJournal: (row: JournalRow) => void;
  applyRemoteJournalDelete: (id: string) => void;
  applyRemoteScene: (p: {
    round: number;
    activeId: string | null;
    mapUrl: string | null;
    fog: FogState | null;
    grid: GridConfig | null;
    losEnabled: boolean | null;
    dark: boolean | null;
    weather: WeatherType | null;
  }) => void;
  resyncScene: () => Promise<void>;
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;

// Track which {tokenRef → Set<regionId>} are currently "inside" a region.
// Module-level so it survives component re-renders; reset on scene load.
const tokenEnteredRegions = new Map<string, Set<string>>();

function persist(sceneId: string | null, combatant?: Combatant, token?: MapToken) {
  if (!sceneId || !combatant || !token) return;
  upsertToken(modelsToRow(sceneId, combatant, token));
}

// ---- Multiclass leveling helpers ----
// A sheet's class list, falling back to the legacy single class/level fields.
function classListOf(sheet: Sheet): ClassLevel[] {
  if (sheet.classes?.length) return sheet.classes.map((c) => ({ ...c }));
  if (sheet.className) return [{ name: sheet.className, level: sheet.level ?? 1 }];
  return [];
}
const summarizeClasses = (classes: ClassLevel[]): string =>
  classes.length ? classes.map((c) => `${c.name} ${c.level}`).join(" / ") : "—";

// Recompute prof / spell slots / HP for a new class list and write it back,
// applying the HP change as a delta so any manual HP offset is preserved.
function applyClasses(
  set: (fn: (s: State) => Partial<State>) => void,
  get: () => State,
  id: string,
  classes: ClassLevel[],
) {
  const st0 = get();
  const c = st0.combatants.find((x) => x.id === id);
  if (!c) return;
  const cur = c.sheet ?? emptySheet();
  const conMod = abilityMod(cur.abilities.con);
  const maxDelta = hpForClasses(classes, conMod) - hpForClasses(classListOf(cur), conMod);
  const total = totalLevel(classes);
  const primary = classes[0]?.name ?? "";
  const derived = slotsForClasses(classes);
  const slots: Record<string, { max: number; used: number }> = {};
  for (const [k, v] of Object.entries(derived)) slots[k] = { max: v.max, used: Math.min(cur.slots[k]?.used ?? 0, v.max) };
  const sheet: Sheet = {
    ...cur,
    classes,
    level: total,
    className: primary,
    prof: profForLevel(total),
    slots,
    spellAbility: cur.spellAbility ?? classSpellAbility(primary),
  };
  set((st) => ({
    combatants: st.combatants.map((x) => {
      if (x.id !== id) return x;
      const max = Math.max(1, x.max + maxDelta);
      const hp = Math.max(0, Math.min(max, x.hp + maxDelta));
      return { ...x, sheet, max, hp };
    }),
  }));
  const st = get();
  persist(st.sceneId, st.combatants.find((x) => x.id === id), st.mapTokens.find((t) => t.ref === id));
  st.showToast(t(st.lang, "toast.levelUp", { name: c.name, classes: summarizeClasses(classes), prof: String(sheet.prof) }));
}

function newId(): string {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : "m" + Date.now() + Math.random().toString(36).slice(2);
}

// Post an attack/spell result to chat. If the actor may edit the target
// (own token or GM), damage applies immediately; otherwise it becomes a
// proposal with an Apply button on the GM's side.
type SetFn = (fn: (st: State) => Partial<State>) => void;
function postAction(s: State, set: SetFn, actor: Combatant, res: ActionResult) {
  const hp = res.meta && res.meta.type === "hp" ? res.meta : null;
  const apply = !!hp && s.canEdit(hp.target);
  const msg: Message = {
    id: newId(),
    chan: "Scene",
    who: actor.name,
    emoji: actor.emoji,
    text: res.text,
    mine: true,
    meta: apply ? null : res.meta ?? null,
  };
  set((st) => ({ messages: [...st.messages, msg] }));
  if (s.sceneId) insertMessage(s.sceneId, msg);
  if (apply && hp) s.changeHP(hp.target, hp.delta);
}

export const useStore = create<State>((set, get) => ({
  combatants: [],
  mapTokens: [],
  messages: [],
  annos: [],
  journal: [],
  round: 1,
  activeId: "",
  selectedId: "",
  sheetOpenId: null,
  journalOpen: false,
  jukeboxOpen: false,
  bestiaryOpen: false,
  encounterOpen: false,
  spellbookOpen: false,
  chronicleOpen: false,
  chronicle: [],
  npcLibraryOpen: false,
  customNpcs: [],
  asiPendingId: null,
  spellEnforcement: false,
  theme: getTheme(),
  lang: (() => {
    try { return (localStorage.getItem("onlyrpg.lang") as Lang) || "en"; } catch { return "en"; }
  })() as Lang,
  hudEnabled: (() => {
    try {
      return localStorage.getItem("onlyrpg.hud") !== "0";
    } catch {
      return true;
    }
  })(),

  channel: "Scene",
  dmTarget: "",
  curDie: 20,
  dieCount: 1,
  advMode: null,
  hidden: false,

  tool: "select",
  mapImage: null,
  toast: null,

  sceneId: null,
  ready: false,
  isGm: false,
  userId: null,
  campaignId: null,
  campaignName: "",
  joinCode: null,
  scenes: [],
  members: [],
  names: {},

  onlineIds: [],
  appliedIds: [],
  lastDice: null,
  pings: [],
  myRedo: [],

  gridVisible: true,
  fogEnabled: false,
  fogRevealed: [],
  grid: DEFAULT_GRID,
  gmLayer: false,

  walls: [],
  losEnabled: false,
  lights: [],
  dark: false,
  regions: [],
  pins: [],
  weather: null,

  playlist: [],
  nowPlaying: EMPTY_NOW_PLAYING,
  audioEnabled: false,
  audioMuted: false,
  masterVol: 0.7,

  selected: () => get().combatants.find((c) => c.id === get().selectedId),
  active: () => get().combatants.find((c) => c.id === get().activeId),

  canEdit: (id) => {
    const s = get();
    if (s.isGm) return true;
    const c = s.combatants.find((x) => x.id === id);
    return !!c && !!c.owner && c.owner === s.userId;
  },

  myCharacter: () => {
    const s = get();
    return s.combatants.find((c) => c.player && c.owner === s.userId);
  },

  select: (id) => set({ selectedId: id }),
  openSheet: (id) => set({ sheetOpenId: id, selectedId: id }),
  closeSheet: () => set({ sheetOpenId: null }),
  setJournalOpen: (b) => set({ journalOpen: b }),
  setJukeboxOpen: (b) => set({ jukeboxOpen: b }),
  setBestiaryOpen: (b) => set({ bestiaryOpen: b }),
  setEncounterOpen: (b) => set({ encounterOpen: b }),
  setSpellbookOpen: (b) => set({ spellbookOpen: b }),
  setChronicleOpen: (b) => set({ chronicleOpen: b }),
  logChronicle: (e) => {
    const s = get();
    if (!s.isGm || !s.campaignId) return;
    const sessionNum = s.chronicle.length > 0 ? Math.max(...s.chronicle.map((x) => x.sessionNum)) : 1;
    insertChronicleEvent(s.campaignId, { ...e, sessionNum });
    // Event arrives via realtime; no optimistic update needed.
  },
  addChronicleNote: (text, sessionLabel) => {
    const s = get();
    if (!s.isGm || !s.campaignId) return;
    const currentMax = s.chronicle.length > 0 ? Math.max(...s.chronicle.map((x) => x.sessionNum)) : 0;
    const sessionNum = currentMax + 1;
    const detail = sessionLabel ? `[${sessionLabel}] ${text}` : text;
    insertChronicleEvent(s.campaignId, { kind: "note", detail, icon: "📝", sessionNum });
  },
  removeChronicleEvent: (id) => {
    const s = get();
    if (!s.isGm) return;
    set((st) => ({ chronicle: st.chronicle.filter((e) => e.id !== id) }));
    deleteChronicleEventRow(id);
  },
  applyRemoteChronicle: (row) =>
    set((s) => {
      const e = rowToChronicle(row);
      const exists = s.chronicle.some((x) => x.id === e.id);
      return { chronicle: exists ? s.chronicle.map((x) => (x.id === e.id ? e : x)) : [...s.chronicle, e] };
    }),
  applyRemoteChronicleDelete: (id) =>
    set((s) => ({ chronicle: s.chronicle.filter((e) => e.id !== id) })),

  setNpcLibraryOpen: (b) => set({ npcLibraryOpen: b }),
  addCustomNpc: (npc) => {
    const s = get();
    if (!s.isGm || !s.campaignId) return;
    const next = [...s.customNpcs, npc];
    set({ customNpcs: next });
    updateCustomNpcs(s.campaignId, next);
  },
  updateCustomNpc: (npc) => {
    const s = get();
    if (!s.isGm || !s.campaignId) return;
    const next = s.customNpcs.map((n) => (n.id === npc.id ? npc : n));
    set({ customNpcs: next });
    updateCustomNpcs(s.campaignId, next);
  },
  deleteCustomNpc: (id) => {
    const s = get();
    if (!s.isGm || !s.campaignId) return;
    const next = s.customNpcs.filter((n) => n.id !== id);
    set({ customNpcs: next });
    updateCustomNpcs(s.campaignId, next);
  },
  applyRemoteNpcs: (npcs) => set({ customNpcs: npcs }),

  // ── S6: ASI picker ──────────────────────────────────────────────────────
  setAsiPending: (id) => set({ asiPendingId: id }),
  applyAsi: (id, changes, feat) => {
    const s = get();
    const c = s.combatants.find((x) => x.id === id);
    if (!c?.sheet) return;
    const abilities = { ...c.sheet.abilities };
    for (const [k, v] of Object.entries(changes)) {
      abilities[k as AbilityKey] = Math.min(20, (abilities[k as AbilityKey] ?? 10) + (v as number));
    }
    const feats = feat ? [...(c.sheet.feats ?? []), feat] : c.sheet.feats;
    // Resilient feat also grants save proficiency.
    const saveProf =
      feat?.startsWith("Resilient")
        ? [...(c.sheet.saveProf ?? []), feat.split("(")[1]?.replace(")", "").toLowerCase() as AbilityKey].filter(Boolean)
        : c.sheet.saveProf;
    s.updateSheet(id, { ...c.sheet, abilities, feats, saveProf });
    set({ asiPendingId: null });
    s.showToast(feat ? `Feat acquired: ${feat}` : "Ability scores improved!");
  },

  // ── S6: spell enforcement toggle ────────────────────────────────────────
  setSpellEnforcement: (b) => set({ spellEnforcement: b }),

  // ── S6: apply a spell auto-effect (called from chat picker card) ─────────
  applySpellEffect: (casterId, effectDef, targetId, concentration) => {
    const s = get();
    const caster = s.combatants.find((c) => c.id === casterId);
    const target = s.combatants.find((c) => c.id === targetId);
    if (!target) return;
    // If concentration, drop old concentration first.
    if (concentration && caster?.status?.includes("concentrating")) {
      // Remove old concentration effects from all tokens.
      set((st) => ({
        combatants: st.combatants.map((c) => ({
          ...c,
          effects: (c.effects ?? []).filter((e) => !e.concentration),
          status: c.id === casterId ? c.status?.filter((s2) => s2 !== "concentrating") ?? [] : c.status,
        })),
      }));
      const dropMsg: Message = {
        id: newId(), chan: "Scene", who: "Concentration", emoji: "💨",
        text: `${caster.name}'s previous concentration ended.`, mine: true,
      };
      set((st) => ({ messages: [...st.messages, dropMsg] }));
      if (s.sceneId) insertMessage(s.sceneId, dropMsg);
    }
    // Apply new effect to target.
    get().addEffect(targetId, effectDef);
    // Mark caster as concentrating.
    if (concentration) get().toggleStatus(casterId, "concentrating");
    const applyMsg: Message = {
      id: newId(), chan: "Scene", who: caster?.name ?? "Spell",
      emoji: caster?.emoji ?? "✨",
      text: `${effectDef.name} applied to ${target.name}${concentration ? " (concentrating)" : ""}.`,
      mine: true,
    };
    set((st) => ({ messages: [...st.messages, applyMsg] }));
    if (s.sceneId) insertMessage(s.sceneId, applyMsg);
    s.showToast(`${effectDef.name} → ${target.name}`);
  },

  // ── S6: short-rest hit-die roll ─────────────────────────────────────────
  spendHitDie: (id) => {
    const s = get();
    const c = s.combatants.find((x) => x.id === id);
    if (!c) return;
    if (!s.canEdit(id)) { s.showToast("You can only act for your own character"); return; }
    const sheet = c.sheet;
    const lvl = sheet?.level ?? 1;
    const hdUsed = Math.min(lvl, sheet?.hdUsed ?? 0);
    if (hdUsed >= lvl) { s.showToast("No hit dice remaining"); return; }
    const dieSides = hitDieSize(sheet?.className ?? "");
    const roll = rollDie(dieSides);
    const conMod = sheet ? abilityMod(sheet.abilities.con) : 0;
    const healed = Math.max(1, roll + conMod);
    // Consume the die.
    if (sheet) s.updateSheet(id, { ...sheet, hdUsed: hdUsed + 1 });
    // Heal.
    s.changeHP(id, healed);
    const msg: Message = {
      id: newId(), chan: "Scene",
      who: c.name, emoji: c.emoji,
      text: `spends a hit die — rolls {${roll}} + CON {${conMod >= 0 ? "+" + conMod : conMod}} = {${healed}} HP recovered`,
      mine: true,
    };
    set((st) => ({ messages: [...st.messages, msg] }));
    if (s.sceneId) insertMessage(s.sceneId, msg);
  },

  // ── S6: AoE roll damage for all in-template targets ──────────────────────
  rollAoeDamage: (formula, targetIds) => {
    const s = get();
    if (!targetIds.length) return;
    let result: { total: number; detail: string };
    try {
      result = rollDiceExpr(formula);
    } catch {
      s.showToast(`Bad formula: ${formula}`);
      return;
    }
    const meta: RollMeta = {
      type: "roll",
      title: `AoE Damage (${formula})`,
      rolls: [result.total],
      kept: result.total,
      mod: 0,
      total: result.total,
      detail: `${result.detail} · ${targetIds.length} target${targetIds.length !== 1 ? "s" : ""}`,
      adv: null,
    };
    const msg: Message = {
      id: newId(), chan: "Scene", who: "Area Effect", emoji: "💥",
      text: `{${formula}} = {${result.total}} damage to ${targetIds.length} target${targetIds.length !== 1 ? "s" : ""}`,
      mine: true, meta,
    };
    set((st) => ({ messages: [...st.messages, msg] }));
    if (s.sceneId) insertMessage(s.sceneId, msg);
    for (const id of targetIds) s.changeHP(id, -result.total);
  },

  spawnNpc: (npc) => {
    const s = get();
    if (!s.isGm) { s.showToast("Only the GM can spawn NPCs"); return; }
    const base = npc.name;
    const same = s.combatants.filter((c) => c.name === base || c.name.startsWith(base + " ")).length;
    const name = same === 0 ? base : `${base} ${same + 1}`;
    const id = "npc" + Date.now() + Math.random().toString(36).slice(2, 6);
    const k = s.combatants.length;
    set((st) => {
      const sheet: Sheet = {
        abilities: npc.abilities ?? { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
        prof: 2,
        attacks: [],
        spells: [],
        slots: {},
        speed: 30,
        level: 1,
        className: npc.occupation,
      };
      const combatant: Combatant = {
        id,
        name,
        emoji: npc.emoji,
        ac: npc.ac,
        hp: npc.hp,
        max: npc.hp,
        cr: npc.cr ?? "0",
        init: 10,
        color: TOKCOLORS[st.combatants.length % TOKCOLORS.length],
        owner: st.userId,
        status: [],
        hidden: true,
        sheet,
        race: npc.race,
        showName: true,
      };
      return {
        combatants: [...st.combatants, combatant],
        mapTokens: [...st.mapTokens, { ref: id, cx: 9 + (k % 6), cy: 6 + (Math.floor(k / 6) % 4) }],
        selectedId: id,
      };
    });
    const st = get();
    st.showToast(`${name} staged (hidden) — drag to map, then reveal`);
    persist(st.sceneId, st.combatants.find((x) => x.id === id), st.mapTokens.find((t) => t.ref === id));
  },

  setTheme: (id) => {
    applyTheme(id);
    set({ theme: id });
  },
  setLang: (l) => {
    try { localStorage.setItem("onlyrpg.lang", l); } catch { /* ignore */ }
    set({ lang: l });
  },
  setHudEnabled: (b) => {
    try {
      localStorage.setItem("onlyrpg.hud", b ? "1" : "0");
    } catch {
      /* ignore */
    }
    set({ hudEnabled: b });
  },

  changeHP: (id, delta) => {
    const s = get();
    if (!delta) return;
    if (!s.canEdit(id)) {
      // Player acting on a token they don't own → propose it to the GM in chat.
      const target = s.combatants.find((x) => x.id === id);
      if (!target) return;
      const me = s.myCharacter();
      const msg: Message = {
        id: newId(),
        chan: "Scene",
        who: me?.name || "Player",
        emoji: me?.emoji || "🎲",
        text:
          delta < 0
            ? `${t(s.lang, "sys.proposeDmg", { amt: String(-delta), target: target.name })}`
            : `${t(s.lang, "sys.proposeHeal", { amt: String(delta), target: target.name })}`,
        mine: true,
        meta: { type: "hp", target: id, targetName: target.name, delta },
      };
      set({ messages: [...s.messages, msg] });
      if (s.sceneId) insertMessage(s.sceneId, msg);
      s.showToast(t(s.lang, "toast.proposalSent"));
      return;
    }
    set((st) => {
      const combatants = st.combatants.map((c) => {
        if (c.id !== id) return c;
        let next;
        if (delta < 0) {
          // Damage eats temporary HP first, then real HP.
          const temp = c.tempHp ?? 0;
          const absorbed = Math.min(temp, -delta);
          const toHp = -delta - absorbed;
          next = { ...c, tempHp: temp - absorbed, hp: Math.max(0, c.hp - toHp) };
        } else {
          next = { ...c, hp: Math.min(c.max, c.hp + delta) };
        }
        // Death-save bookkeeping (E3): healed → clear; a PC hitting 0 starts dying.
        if (next.hp > 0) {
          next = { ...next, death: null, dead: false };
        } else if (next.player && !next.dead && !next.death) {
          next = { ...next, death: { s: 0, f: 0 } };
        }
        return next;
      });
      const c = combatants.find((x) => x.id === id);
      const lang = get().lang;
      get().showToast(
        delta < 0
          ? t(lang, "sys.dmgTakes", { name: c?.name ?? "", amt: String(-delta) })
          : t(lang, "sys.heals", { name: c?.name ?? "", amt: String(delta) })
      );
      return { combatants };
    });
    const st = get();
    persist(st.sceneId, st.combatants.find((x) => x.id === id), st.mapTokens.find((t) => t.ref === id));

    // S6 — concentration: auto-roll CON save when concentrating creature takes damage.
    const tgt = st.combatants.find((x) => x.id === id);
    if (delta < 0 && tgt?.status?.includes("concentrating")) {
      const dc = Math.max(10, Math.floor(-delta / 2));
      const tgtSheet = tgt.sheet;
      const conBase = tgtSheet ? abilityMod(tgtSheet.abilities.con) : 0;
      const isConProf = tgtSheet?.saveProf?.includes("con") ?? false;
      const prof = tgtSheet?.prof ?? 2;
      const mod = conBase + (isConProf ? prof : 0);
      const roll = rollDie(20);
      const total = roll + mod;
      const passed = total >= dc;
      const sgnStr = (n: number) => (n >= 0 ? "+" + n : String(n));
      const rollMeta: RollMeta = {
        type: "roll", title: `${tgt.name} CON save (Concentration DC ${dc})`,
        rolls: [roll], kept: roll, mod, total,
        detail: `CON ${sgnStr(conBase)}${isConProf ? ` · Prof ${sgnStr(prof)}` : ""} · DC ${dc} · ${passed ? "✓ HELD" : "✗ DROPPED"}`,
        adv: null, crit: roll === 20, fumble: roll === 1,
      };
      const msg: Message = {
        id: newId(), chan: "Scene", who: "Concentration", emoji: "🧠",
        text: passed
          ? `${tgt.name} holds concentration! ({${total}} vs DC ${dc})`
          : `${tgt.name} loses concentration! ({${total}} vs DC ${dc})`,
        mine: true, meta: rollMeta,
      };
      set((s2) => ({ messages: [...s2.messages, msg] }));
      if (st.sceneId) insertMessage(st.sceneId, msg);
      if (!passed) {
        // Auto-drop concentration: remove "concentrating" status and all concentration effects.
        set((s2) => ({
          combatants: s2.combatants.map((c) =>
            c.id === id
              ? {
                  ...c,
                  status: (c.status ?? []).filter((s3) => s3 !== "concentrating"),
                  effects: (c.effects ?? []).filter((e) => !e.concentration),
                }
              : { ...c, effects: (c.effects ?? []).filter((e) => !e.concentration) }
          ),
        }));
        const dropped = get().combatants.find((c) => c.id === id);
        if (dropped && st.sceneId) {
          const mt = st.mapTokens.find((t) => t.ref === id);
          if (mt) persist(st.sceneId, dropped, mt);
        }
      }
    }
  },

  applyProposal: (msg) => {
    const s = get();
    if (!s.isGm || !msg.meta || msg.meta.type !== "hp" || !msg.id) return;
    if (s.appliedIds.includes(msg.id)) return;
    s.changeHP(msg.meta.target, msg.meta.delta);
    set((st) => ({ appliedIds: [...st.appliedIds, msg.id!] }));
    const lang = get().lang;
    const confirm: Message = {
      id: newId(),
      chan: "Scene",
      who: "GM",
      emoji: "👑",
      text:
        msg.meta.delta < 0
          ? t(lang, "sys.confirmDmg", { name: msg.meta.targetName, amt: String(-msg.meta.delta) })
          : t(lang, "sys.confirmHeal", { name: msg.meta.targetName, amt: String(msg.meta.delta) }),
      mine: true,
    };
    set((st) => ({ messages: [...st.messages, confirm] }));
    if (s.sceneId) insertMessage(s.sceneId, confirm);
  },

  advanceTurn: (dir) => {
    const s = get();
    if (!s.isGm) {
      s.showToast(t(s.lang, "toast.onlyGmTurns"));
      return;
    }
    const order = [...s.combatants].sort((a, b) => b.init - a.init);
    if (order.length === 0) return;
    const canAct = (c: Combatant) => !c.dead && !c.delayed;
    let i = order.findIndex((x) => x.id === s.activeId);
    if (i < 0) i = 0;
    let round = s.round;
    let steps = 0;
    // step (skipping dead/delayed) until the next actable combatant
    do {
      i += dir;
      if (i >= order.length) {
        i = 0;
        round++;
      }
      if (i < 0) {
        i = order.length - 1;
        round = Math.max(1, round - 1);
      }
      steps++;
    } while (!canAct(order[i]) && steps <= order.length);

    const active = order[i];
    // Tick the now-active combatant's effects; drop any that expire.
    // Also reset legendary actions and reaction at turn start.
    set((st) => ({
      activeId: active.id,
      round,
      combatants: st.combatants.map((c) => {
        if (c.id !== active.id) return c;
        const patched: Combatant = {
          ...c,
          reactionUsed: false,
          legendaryActions: c.legendaryMax != null ? c.legendaryMax : c.legendaryActions,
        };
        if (!c.effects?.length) return patched;
        const effects = c.effects
          .map((e) => (e.rounds == null ? e : { ...e, rounds: e.rounds - 1 }))
          .filter((e) => e.rounds == null || e.rounds > 0);
        return { ...patched, effects };
      }),
    }));
    if (s.sceneId) updateSceneState(s.sceneId, round, active.id);
    {
      const st = get();
      persist(st.sceneId, st.combatants.find((x) => x.id === active.id), st.mapTokens.find((t) => t.ref === active.id));
    }
    // Auto-announce the turn in chat.
    const lang = s.lang;
    const msg: Message = {
      id: newId(),
      chan: "Scene",
      who: "Initiative",
      emoji: "⚔️",
      text: t(lang, "sys.turnAnnounce", { round: String(round), emoji: active.emoji || "", name: active.name }),
      mine: true,
    };
    set((st) => ({ messages: [...st.messages, msg] }));
    if (s.sceneId) insertMessage(s.sceneId, msg);
  },

  rollDeathSave: (id) => {
    const s = get();
    const c = s.combatants.find((x) => x.id === id);
    if (!c) return;
    if (!s.canEdit(id)) {
      s.showToast("Only the owner or the GM can roll this");
      return;
    }
    if (c.hp > 0) return;
    const r = rollDie(20);
    let death: { s: number; f: number } | null = c.death ?? { s: 0, f: 0 };
    let dead = !!c.dead;
    let hp = c.hp;
    let note: string;
    if (r === 20) {
      hp = 1;
      death = null;
      dead = false;
      note = "NAT 20 — conscious with 1 HP!";
    } else if (r === 1) {
      death = { ...death, f: death.f + 2 };
      note = "rolled 1 — two failures";
    } else if (r >= 10) {
      death = { ...death, s: death.s + 1 };
      note = `${r} — success`;
    } else {
      death = { ...death, f: death.f + 1 };
      note = `${r} — failure`;
    }
    if (death && death.f >= 3) {
      dead = true;
      death = null;
      note += " · DEAD";
    } else if (death && death.s >= 3) {
      death = null;
      note += " · stabilized";
    }
    set((st) => ({ combatants: st.combatants.map((x) => (x.id === id ? { ...x, death, dead, hp } : x)) }));
    const st = get();
    persist(st.sceneId, st.combatants.find((x) => x.id === id), st.mapTokens.find((t) => t.ref === id));
    const msg: Message = { id: newId(), chan: "Scene", who: c.name, emoji: c.emoji, text: `death save: ${note}`, mine: true };
    set((st2) => ({ messages: [...st2.messages, msg] }));
    if (st.sceneId) insertMessage(st.sceneId, msg);
    s.showDice(20, [r]);
    // Chronicle: log PC death
    if (dead) get().logChronicle({ kind: "death", actor: c.name, detail: `${c.name} fell in battle`, icon: "⚔️" });
  },

  toggleDelay: (id) => {
    const s = get();
    if (!s.canEdit(id)) {
      s.showToast("Only the owner or the GM can delay this");
      return;
    }
    set((st) => ({ combatants: st.combatants.map((x) => (x.id === id ? { ...x, delayed: !x.delayed } : x)) }));
    const st = get();
    persist(st.sceneId, st.combatants.find((x) => x.id === id), st.mapTokens.find((t) => t.ref === id));
  },

  actNow: (id) => {
    const s = get();
    if (!s.canEdit(id)) {
      s.showToast("Only the owner or the GM can do this");
      return;
    }
    set((st) => ({
      combatants: st.combatants.map((x) => (x.id === id ? { ...x, delayed: false } : x)),
      activeId: id,
    }));
    const st = get();
    persist(st.sceneId, st.combatants.find((x) => x.id === id), st.mapTokens.find((t) => t.ref === id));
    if (st.sceneId) updateSceneState(st.sceneId, st.round, id);
  },

  rollInitiativeAll: () => {
    const s = get();
    if (!s.isGm) {
      s.showToast(t(s.lang, "toast.onlyGmTurns"));
      return;
    }
    const combatants = s.combatants.map((c) => {
      const dexMod = c.sheet ? abilityMod(c.sheet.abilities.dex) : (MODS[c.id]?.dex ?? 0);
      return { ...c, init: rollDie(20) + dexMod };
    });
    const order = [...combatants].sort((a, b) => b.init - a.init);
    const activeId = order[0]?.id ?? s.activeId;
    set({ combatants, activeId, round: 1 });
    const st = get();
    for (const c of st.combatants) {
      persist(st.sceneId, c, st.mapTokens.find((t) => t.ref === c.id));
    }
    if (st.sceneId) updateSceneState(st.sceneId, 1, activeId);
    s.showToast(t(get().lang, "toast.initiativeRolled"));
  },

  addEffect: (id, effect) => {
    const s = get();
    if (!s.canEdit(id)) {
      s.showToast("Only the owner or the GM can apply effects");
      return;
    }
    const target = s.combatants.find((c) => c.id === id);
    if ((target?.effects ?? []).some((e) => e.name === effect.name)) {
      s.showToast(`${effect.name} already active (same source doesn't stack)`);
      return;
    }
    const eff: ActiveEffect = { ...effect, id: newId() };
    set((st) => ({
      combatants: st.combatants.map((c) => {
        if (c.id !== id) return c;
        const status = [...(c.status ?? [])];
        for (const cond of eff.grantConditions ?? []) {
          if (!status.includes(cond)) status.push(cond);
        }
        return { ...c, effects: [...(c.effects ?? []), eff], status };
      }),
    }));
    const st = get();
    persist(st.sceneId, st.combatants.find((x) => x.id === id), st.mapTokens.find((t) => t.ref === id));
    st.showToast(`${eff.name} applied`);
  },

  removeEffect: (id, effectId) => {
    const s = get();
    if (!s.canEdit(id)) return;
    const removed = s.combatants.find((c) => c.id === id)?.effects?.find((e) => e.id === effectId);
    set((st) => ({
      combatants: st.combatants.map((c) => {
        if (c.id !== id) return c;
        const effects = (c.effects ?? []).filter((e) => e.id !== effectId);
        let status = [...(c.status ?? [])];
        for (const cond of removed?.grantConditions ?? []) {
          if (!effects.some((e) => (e.grantConditions ?? []).includes(cond))) {
            status = status.filter((k) => k !== cond);
          }
        }
        return { ...c, effects, status };
      }),
    }));
    const st = get();
    persist(st.sceneId, st.combatants.find((x) => x.id === id), st.mapTokens.find((t) => t.ref === id));
  },

  moveToken: (ref, cx, cy) => {
    if (!get().canEdit(ref)) {
      get().showToast("You can only move your own character");
      return;
    }
    set((s) => ({ mapTokens: s.mapTokens.map((t) => (t.ref === ref ? { ...t, cx, cy } : t)) }));
    const s = get();
    persist(s.sceneId, s.combatants.find((x) => x.id === ref), s.mapTokens.find((t) => t.ref === ref));

    // Region entry detection: check if the new position is inside any region.
    const g = s.grid ?? DEFAULT_GRID;
    const px = g.offsetX + cx * g.size + g.size / 2;
    const py = g.offsetY + cy * g.size + g.size / 2;
    const prev = tokenEnteredRegions.get(ref) ?? new Set<string>();
    const next = new Set<string>();
    for (const region of s.regions) {
      if (region.points.length < 3) continue;
      const inside = pointInPolygon(px, py, region.points);
      if (inside) {
        next.add(region.id);
        if (!prev.has(region.id)) {
          // Entered this region for the first time.
          const cb = s.combatants.find((c) => c.id === ref);
          const name = cb?.name ?? "Token";
          const emoji = cb?.emoji ?? "🎲";
          if (region.trigger === "damage" && region.dmgDice) {
            const { total, detail } = rollDiceExpr(region.dmgDice);
            const msg: Message = {
              id: newId(), chan: "Scene", who: "Region", emoji: "⚠️", mine: true,
              text: `${emoji} ${name} entered ${region.label ?? "a region"} and takes {${total}} ${region.dmgType ?? ""} damage — ${detail}`,
            };
            set((st) => ({ messages: [...st.messages, msg] }));
            if (s.sceneId) insertMessage(s.sceneId, msg);
            const st2 = get();
            st2.changeHP(ref, -total);
          } else if (region.trigger === "handout" && region.handoutText) {
            const msg: Message = {
              id: newId(), chan: "Scene", who: "Region", emoji: "📜", mine: true,
              text: `${emoji} ${name} discovered: ${region.handoutText}`,
            };
            set((st) => ({ messages: [...st.messages, msg] }));
            if (s.sceneId) insertMessage(s.sceneId, msg);
          } else if (region.trigger === "sound" && region.soundUrl) {
            try { new Audio(region.soundUrl).play(); } catch { /* ignore */ }
          } else if (region.trigger === "teleport" && region.teleportTo) {
            const dest = s.regions.find((r) => r.id === region.teleportTo);
            if (dest && dest.points.length >= 3) {
              const sumX = dest.points.reduce((a, p) => a + p.x, 0);
              const sumY = dest.points.reduce((a, p) => a + p.y, 0);
              const dcx = Math.round((sumX / dest.points.length - g.offsetX) / g.size);
              const dcy = Math.round((sumY / dest.points.length - g.offsetY) / g.size);
              tokenEnteredRegions.set(ref, next);
              get().moveToken(ref, dcx, dcy);
              const msg: Message = {
                id: newId(), chan: "Scene", who: "Region", emoji: "✨", mine: true,
                text: `${emoji} ${name} was teleported to ${dest.label ?? "another location"}.`,
              };
              set((st) => ({ messages: [...st.messages, msg] }));
              if (s.sceneId) insertMessage(s.sceneId, msg);
              return;
            }
          }
        }
      }
    }
    tokenEnteredRegions.set(ref, next);
  },

  updateToken: (id, patch) => {
    const s = get();
    if (!s.canEdit(id)) {
      s.showToast("Only the owner or the GM can edit this token");
      return;
    }
    set((st) => ({
      combatants: st.combatants.map((c) => {
        if (c.id !== id) return c;
        const next = { ...c, ...patch };
        next.hp = Math.max(0, Math.min(next.max, next.hp));
        if (next.size != null) next.size = Math.max(1, Math.min(4, Math.round(next.size)));
        if (next.tempHp != null) next.tempHp = Math.max(0, Math.round(next.tempHp));
        if (next.vision != null) next.vision = Math.max(0, Math.round(next.vision));
        if (next.light != null) next.light = Math.max(0, Math.round(next.light));
        if (next.rot != null) next.rot = ((Math.round(next.rot) % 360) + 360) % 360;
        return next;
      }),
    }));
    const st = get();
    persist(st.sceneId, st.combatants.find((x) => x.id === id), st.mapTokens.find((t) => t.ref === id));
  },

  updateSheet: (id, sheet) => {
    const s = get();
    if (!s.canEdit(id)) {
      s.showToast("Only the owner or the GM can edit this sheet");
      return;
    }
    set((st) => ({
      combatants: st.combatants.map((c) => (c.id === id ? { ...c, sheet } : c)),
    }));
    const st = get();
    persist(st.sceneId, st.combatants.find((x) => x.id === id), st.mapTokens.find((t) => t.ref === id));
  },

  // Add a level in `className` (a new class if not present) — true multiclass.
  levelUp: (id, className) => {
    const s = get();
    if (!s.canEdit(id)) {
      s.showToast("Only the owner or the GM can level this character");
      return;
    }
    const c = s.combatants.find((x) => x.id === id);
    if (!c) return;
    const classes = classListOf(c.sheet ?? emptySheet());
    if (totalLevel(classes) >= 20) {
      s.showToast("Already at level 20");
      return;
    }
    const existing = classes.find((cl) => cl.name === className);
    if (existing) existing.level += 1;
    else classes.push({ name: className, level: 1 });
    applyClasses(set, get, id, classes);
    const newLevel = classes.reduce((sum, cl) => sum + cl.level, 0);
    get().logChronicle({ kind: "level_up", actor: c.name, detail: `${c.name} reached level ${newLevel} (${className})`, icon: "🎉" });
    // S6: prompt ASI/feat selection at standard breakpoints.
    if (ASI_LEVELS.has(newLevel)) {
      set({ asiPendingId: id });
      get().showToast(`🌟 Level ${newLevel} — choose an Ability Score Improvement or Feat!`);
    }
  },

  // Drop a level from `className` (removing the class if it hits 0).
  levelDown: (id, className) => {
    const s = get();
    if (!s.canEdit(id)) {
      s.showToast("Only the owner or the GM can level this character");
      return;
    }
    const c = s.combatants.find((x) => x.id === id);
    if (!c) return;
    let classes = classListOf(c.sheet ?? emptySheet());
    const cl = classes.find((x) => x.name === className);
    if (!cl) return;
    cl.level -= 1;
    classes = classes.filter((x) => x.level > 0);
    applyClasses(set, get, id, classes);
  },

  performAttack: (attackerId, targetId, atk) => {
    const s = get();
    const attacker = s.combatants.find((c) => c.id === attackerId);
    const target = s.combatants.find((c) => c.id === targetId);
    if (!attacker || !target) return;
    if (!s.canEdit(attackerId)) {
      s.showToast("You can only act with your own character");
      return;
    }
    const ranged = !!atk.range && atk.range.includes("/");
    const cond = attackConditionAdv(attacker, target, ranged);
    const fxA = aggregateEffects(attacker);
    const fxT = aggregateEffects(target);
    if (fxA.attackAdv === "adv" || fxT.incoming === "adv") { cond.adv = true; cond.notes.push("effect: adv"); }
    if (fxA.attackAdv === "dis" || fxT.incoming === "dis") { cond.dis = true; cond.notes.push("effect: dis"); }
    const { mode, notes } = combineAdv(s.advMode, cond);
    const res = resolveAttack(attacker, target, atk, mode);
    if (notes.length) res.text += ` · ${notes.join(", ")}`;
    postAction(s, set, attacker, res);
  },

  castSpell: (casterId, spell, slot, targetId) => {
    const s = get();
    const caster = s.combatants.find((c) => c.id === casterId);
    if (!caster) return;
    if (!s.canEdit(casterId)) {
      s.showToast("You can only act with your own character");
      return;
    }
    const sheet = caster.sheet;
    if (!sheet) {
      s.showToast("This character has no sheet yet — open Edit Sheet first");
      return;
    }
    // S6: optional prepared-spell enforcement.
    if (s.spellEnforcement && spell.level > 0 && sheet.spells.length > 0 && !sheet.spells.includes(spell.id)) {
      s.showToast(`⚠️ ${spell.name} is not in ${caster.name}'s prepared list — proceeding anyway`);
    }
    if (spell.level > 0) {
      const sl = sheet.slots[String(slot)];
      if (!sl || sl.used >= sl.max) {
        s.showToast(`No level-${slot} spell slots left`);
        return;
      }
      const slots = {
        ...sheet.slots,
        [String(slot)]: { ...sl, used: sl.used + 1 },
      };
      s.updateSheet(casterId, { ...sheet, slots });
    }
    const target = targetId ? s.combatants.find((c) => c.id === targetId) || null : null;
    const fresh = get();
    const caster2 = fresh.combatants.find((c) => c.id === casterId)!;
    let mode = fresh.advMode;
    let notes: string[] = [];
    if (spell.attack && target) {
      const combined = combineAdv(fresh.advMode, attackConditionAdv(caster2, target, spell.attack === "ranged"));
      mode = combined.mode;
      notes = combined.notes;
    }
    const res = resolveSpell(caster2, spell, slot, target, mode);
    if (notes.length) res.text += ` · ${notes.join(", ")}`;
    postAction(fresh, set, caster, res);

    // S6: auto-effects for pre-wired spells.
    const autoFx = SPELL_AUTO_EFFECTS[spell.id];
    if (autoFx) {
      if (autoFx.targeting === "single" && targetId) {
        // Auto-apply immediately.
        get().applySpellEffect(casterId, autoFx.effect, targetId, autoFx.concentration);
      } else {
        // Post a picker card so the caster selects targets.
        const meta: SpellEffectMeta = {
          type: "spell_effect",
          casterId,
          casterName: caster.name,
          spellName: spell.name,
          effectDef: autoFx.effect,
          concentration: autoFx.concentration,
        };
        const prompt: Message = {
          id: newId(), chan: "Scene",
          who: caster.name, emoji: caster.emoji,
          text: `cast ${spell.name} — click tokens below to apply effect`,
          mine: true, meta,
        };
        set((st) => ({ messages: [...st.messages, prompt] }));
        if (fresh.sceneId) insertMessage(fresh.sceneId, prompt);
        // Mark caster as concentrating immediately.
        if (autoFx.concentration) get().toggleStatus(casterId, "concentrating");
      }
    }
  },

  rollCheck: (id, kind, key) => {
    const s = get();
    const c = s.combatants.find((x) => x.id === id);
    if (!c) return;
    if (!s.canEdit(id)) {
      s.showToast("You can only roll for your own character");
      return;
    }
    const sgnStr = (n: number) => (n >= 0 ? "+" + n : String(n));
    const sheet = c.sheet;
    const fallback = (MODS[id] || {}) as unknown as Record<string, number>;
    const prof = sheet ? sheet.prof : fallback.prof ?? 2;
    const abMod = (k: AbilityKey) =>
      sheet ? abilityMod(sheet.abilities[k]) : fallback[k] ?? 0;

    let title: string;
    let mod: number;
    const parts: string[] = [];

    if (kind === "skill") {
      const sk = SKILLS.find((x) => x.key === key);
      if (!sk) return;
      const base = abMod(sk.ability);
      const isExp = (sheet?.skillExpertise ?? []).includes(key);
      const isProf = (sheet?.skillProf ?? []).includes(key);
      mod = base + (isExp ? prof * 2 : isProf ? prof : 0);
      title = `${sk.label} check`;
      parts.push(`${sk.ability.toUpperCase()} ${sgnStr(base)}`);
      if (isExp) parts.push(`Expertise ${sgnStr(prof * 2)}`);
      else if (isProf) parts.push(`Prof ${sgnStr(prof)}`);
    } else if (kind === "save") {
      const ak = key as AbilityKey;
      const base = abMod(ak);
      const isProf = (sheet?.saveProf ?? []).includes(ak);
      mod = base + (isProf ? prof : 0);
      title = `${ABILITY_NAME[ak]} save`;
      parts.push(`${ak.toUpperCase()} ${sgnStr(base)}`);
      if (isProf) parts.push(`Prof ${sgnStr(prof)}`);
    } else {
      const ak = key as AbilityKey;
      const base = abMod(ak);
      mod = base;
      title = `${ABILITY_NAME[ak]} check`;
      parts.push(`${ak.toUpperCase()} ${sgnStr(base)}`);
    }

    // Active-effect modifiers.
    const fx = aggregateEffects(c);
    const mergeAdv = (x: AdvMode, y: AdvMode): AdvMode => {
      const adv = x === "adv" || y === "adv";
      const dis = x === "dis" || y === "dis";
      return adv && dis ? null : adv ? "adv" : dis ? "dis" : null;
    };
    let rollMode = s.advMode;
    if (kind === "save") {
      if (fx.save) { mod += fx.save; parts.push(`Effect ${sgnStr(fx.save)}`); }
      for (const expr of fx.saveDice) {
        const r = rollDiceExpr(expr);
        mod += r.total;
        parts.push(`+${r.detail}`);
      }
      rollMode = mergeAdv(s.advMode, fx.saveAdv);
      const csa = conditionSaveAdv(c, key);
      if (csa.adv) rollMode = mergeAdv(rollMode, "adv");
      if (csa.dis) rollMode = mergeAdv(rollMode, "dis");
      if (csa.notes.length) parts.push(...csa.notes);
    } else {
      if (fx.check) { mod += fx.check; parts.push(`Effect ${sgnStr(fx.check)}`); }
      for (const expr of fx.checkDice) {
        const r = rollDiceExpr(expr);
        mod += r.total;
        parts.push(`+${r.detail}`);
      }
    }

    const a = rollDie(20);
    let rolls = [a];
    let kept = a;
    if (rollMode) {
      const b = rollDie(20);
      rolls = [a, b];
      kept = rollMode === "adv" ? Math.max(a, b) : Math.min(a, b);
    }
    const total = kept + mod;
    const meta: RollMeta = {
      type: "roll",
      title,
      rolls,
      kept,
      mod,
      total,
      detail: parts.join(" · "),
      adv: rollMode,
      crit: kept === 20,
      fumble: kept === 1,
    };
    const advTxt = rollMode ? ` (${rollMode} ${rolls.join("/")})` : "";
    const autoFail = kind === "save" && conditionAutoFail(c, key);
    const autoFailTxt = autoFail ? " — AUTO-FAIL" : "";
    const msg: Message = {
      id: newId(),
      chan: "Scene",
      who: c.name,
      emoji: c.emoji,
      text: `${title}: d20${advTxt} ${sgnStr(mod)} = {${total}}${autoFailTxt}`,
      mine: true,
      meta,
    };
    set((st) => ({ messages: [...st.messages, msg] }));
    if (s.sceneId) insertMessage(s.sceneId, msg);
    s.showDice(20, rolls);
  },

  toggleStatus: (id, key) => {
    const s = get();
    if (!s.canEdit(id)) {
      s.showToast("Only the owner or the GM can change statuses");
      return;
    }
    set((st) => ({
      combatants: st.combatants.map((c) => {
        if (c.id !== id) return c;
        const cur = c.status ?? [];
        const status = cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key];
        return { ...c, status };
      }),
    }));
    const st = get();
    persist(st.sceneId, st.combatants.find((x) => x.id === id), st.mapTokens.find((t) => t.ref === id));
  },

  toggleTokenHidden: (id) => {
    const s = get();
    if (!s.isGm) {
      s.showToast("Only the GM can stage hidden tokens");
      return;
    }
    let nowHidden = false;
    set((st) => ({
      combatants: st.combatants.map((c) => {
        if (c.id !== id) return c;
        nowHidden = !c.hidden;
        return { ...c, hidden: nowHidden };
      }),
    }));
    const st = get();
    persist(st.sceneId, st.combatants.find((x) => x.id === id), st.mapTokens.find((t) => t.ref === id));
    st.showToast(nowHidden ? "Hidden from players" : "Revealed to players");
  },

  removeToken: (id) => {
    const s = get();
    if (!s.canEdit(id)) {
      s.showToast("Only the owner or the GM can remove this token");
      return;
    }
    const c = s.combatants.find((x) => x.id === id);
    // Chronicle: log monster defeated if removed mid-combat and not a player
    if (c && !c.player && s.round > 0 && s.combatants.length > 1) {
      get().logChronicle({ kind: "monster_slain", actor: c.name, detail: `${c.name} defeated`, icon: "💀" });
    }
    set((st) => ({
      combatants: st.combatants.filter((x) => x.id !== id),
      mapTokens: st.mapTokens.filter((t) => t.ref !== id),
      selectedId: st.selectedId === id ? "" : st.selectedId,
    }));
    if (s.sceneId) deleteTokenRow(s.sceneId, id);
    if (c) s.showToast(t(s.lang, "toast.tokenRemoved", { name: c.name }));
  },

  setTool: (t) => set({ tool: t }),

  setSceneMap: (url) => {
    const s = get();
    if (!s.isGm) {
      s.showToast("Only the GM can set the map");
      return;
    }
    set({ mapImage: url });
    s.showToast("Map updated for everyone");
    if (s.sceneId) updateSceneMap(s.sceneId, url);
  },

  addToken: (name, img, hidden = false) => {
    if (!get().isGm) {
      get().showToast("Only the GM can add tokens");
      return;
    }
    const id = "tok" + Date.now();
    set((s) => {
      const combatant: Combatant = {
        id, name, emoji: "", img, ac: 10, hp: 10, max: 10, cr: "", init: 10,
        color: TOKCOLORS[s.combatants.length % TOKCOLORS.length],
        owner: s.userId,
        status: [],
        hidden,
      };
      get().showToast(hidden ? t(get().lang, "toast.tokenStaged", { name }) : t(get().lang, "toast.tokenAdded", { name }));
      return {
        combatants: [...s.combatants, combatant],
        mapTokens: [...s.mapTokens, { ref: id, cx: 8, cy: 6 }],
        selectedId: id,
      };
    });
    const s = get();
    persist(s.sceneId, s.combatants.find((x) => x.id === id), s.mapTokens.find((t) => t.ref === id));
  },

  spawnMonster: (m, opts) => {
    const s = get();
    if (!s.isGm) {
      s.showToast("Only the GM can summon monsters");
      return;
    }
    // Distinct display name: "Goblin", "Goblin 2", "Goblin 3", …
    const base = m.name;
    const same = s.combatants.filter(
      (c) => c.name === base || c.name.startsWith(base + " ")
    ).length;
    const name = same === 0 ? base : `${base} ${same + 1}`;
    const id = "mon" + Date.now() + Math.random().toString(36).slice(2, 6);
    const k = s.combatants.length;
    const cx = opts?.cx ?? 9 + (k % 6);
    const cy = opts?.cy ?? 6 + (Math.floor(k / 6) % 4);
    set((st) => {
      const legMax = (m.legendary?.length ?? 0) > 0 ? 3 : undefined;
      const combatant: Combatant = {
        id,
        name,
        emoji: m.emoji || "🐲",
        ac: m.ac,
        hp: m.hp,
        max: m.hp,
        cr: m.cr,
        init: 10,
        color: TOKCOLORS[st.combatants.length % TOKCOLORS.length],
        owner: st.userId,
        status: [],
        hidden: opts?.hidden ?? true,
        size: monsterSizeToCells(m.size),
        sheet: monsterToSheet(m),
        legendaryMax: legMax,
        legendaryActions: legMax,
      };
      return {
        combatants: [...st.combatants, combatant],
        mapTokens: [...st.mapTokens, { ref: id, cx, cy }],
        selectedId: id,
      };
    });
    const st = get();
    st.showToast(t(st.lang, "toast.npcStaged", { name }));
    persist(st.sceneId, st.combatants.find((x) => x.id === id), st.mapTokens.find((tk) => tk.ref === id));
  },

  createCharacter: (nc) => {
    const id = "pc" + Date.now();
    MODS[id] = nc.mods;
    set((s) => {
      const combatant: Combatant = {
        id, name: nc.name, emoji: nc.emoji, ac: nc.ac, hp: nc.hp, max: nc.hp,
        cr: "", init: 10, color: nc.color, player: true, race: nc.className,
        owner: s.userId,
        status: [],
        sheet: nc.sheet ?? null,
      };
      return {
        combatants: [...s.combatants, combatant],
        mapTokens: [...s.mapTokens, { ref: id, cx: 5, cy: 5 }],
        selectedId: id,
      };
    });
    const s = get();
    s.showToast(t(s.lang, "toast.charJoined", { name: nc.name, class: nc.className }));
    persist(s.sceneId, s.combatants.find((x) => x.id === id), s.mapTokens.find((t) => t.ref === id));
  },

  setChannel: (c) => set({ channel: c }),
  setDmTarget: (uid) => set({ dmTarget: uid }),
  setDie: (d) => set({ curDie: d, advMode: null }),
  setCount: (n) => set({ dieCount: Math.max(1, Math.min(20, n)) }),
  setAdv: (m) => set({ advMode: m, curDie: 20 }),
  toggleHidden: () => set((s) => ({ hidden: !s.hidden })),
  toggleGrid: () => set((s) => ({ gridVisible: !s.gridVisible })),
  toggleGmLayer: () => set((s) => ({ gmLayer: s.isGm ? !s.gmLayer : false })),

  setGrid: (patch, persistIt) => {
    const s = get();
    if (!s.isGm) return;
    const grid = {
      size: Math.max(16, Math.min(256, patch.size ?? s.grid.size)),
      offsetX: patch.offsetX ?? s.grid.offsetX,
      offsetY: patch.offsetY ?? s.grid.offsetY,
    };
    set({ grid });
    if (persistIt && s.sceneId) updateSceneGrid(s.sceneId, grid);
  },

  // ---------- Walls & line of sight (D1) ----------
  addWall: (w) => {
    const s = get();
    if (!s.isGm) return;
    const wall: Wall = { ...w, id: newId() };
    set((st) => ({ walls: [...st.walls, wall] }));
    if (s.sceneId) insertWall(s.sceneId, wall);
  },
  removeWall: (id) => {
    const s = get();
    if (!s.isGm) return;
    set((st) => ({ walls: st.walls.filter((w) => w.id !== id) }));
    deleteWall(id);
  },
  toggleDoor: (id) => {
    const s = get();
    if (!s.isGm) return;
    let open = false;
    set((st) => ({
      walls: st.walls.map((w) => {
        if (w.id !== id || w.kind !== "door") return w;
        open = !w.open;
        return { ...w, open };
      }),
    }));
    updateWall(id, { open });
  },
  clearAllWalls: () => {
    const s = get();
    if (!s.isGm) return;
    set({ walls: [] });
    if (s.sceneId) clearWalls(s.sceneId);
  },
  setLos: (enabled) => {
    const s = get();
    if (!s.isGm) return;
    set({ losEnabled: enabled });
    if (s.sceneId) updateSceneLos(s.sceneId, enabled);
  },
  applyRemoteWall: (row) =>
    set((s) => {
      const w = rowToWall(row);
      const has = s.walls.some((x) => x.id === w.id);
      return { walls: has ? s.walls.map((x) => (x.id === w.id ? w : x)) : [...s.walls, w] };
    }),
  applyRemoteWallDelete: (id) => set((s) => ({ walls: s.walls.filter((w) => w.id !== id) })),

  addLight: (x, y, radius, opts) => {
    const s = get();
    if (!s.isGm) return;
    const light: Light = {
      id: newId(), x, y, radius,
      dimRadius: opts?.dimRadius,
      color: opts?.color ?? "#ffa040",
      flicker: opts?.flicker ?? false,
    };
    set((st) => ({ lights: [...st.lights, light] }));
    if (s.sceneId) insertLight(s.sceneId, light);
  },
  removeLight: (id) => {
    const s = get();
    if (!s.isGm) return;
    set((st) => ({ lights: st.lights.filter((l) => l.id !== id) }));
    deleteLight(id);
  },
  clearAllLights: () => {
    const s = get();
    if (!s.isGm) return;
    set({ lights: [] });
    if (s.sceneId) clearLights(s.sceneId);
  },
  setDark: (dark) => {
    const s = get();
    if (!s.isGm) return;
    set({ dark });
    if (s.sceneId) updateSceneDark(s.sceneId, dark);
  },
  setWeather: (w) => {
    const s = get();
    if (!s.isGm) return;
    set({ weather: w });
    if (s.sceneId) updateSceneWeather(s.sceneId, w);
  },
  applyRemoteLight: (row) =>
    set((s) => {
      const l = rowToLight(row);
      const has = s.lights.some((x) => x.id === l.id);
      return { lights: has ? s.lights.map((x) => (x.id === l.id ? l : x)) : [...s.lights, l] };
    }),
  applyRemoteLightDelete: (id) => set((s) => ({ lights: s.lights.filter((l) => l.id !== id) })),

  addRegion: (r) => {
    const s = get();
    if (!s.isGm) return;
    set((st) => ({ regions: [...st.regions, r] }));
    if (s.sceneId) insertRegion(s.sceneId, r);
  },
  saveRegion: (r) => {
    const s = get();
    if (!s.isGm) return;
    set((st) => ({ regions: st.regions.map((x) => (x.id === r.id ? r : x)) }));
    updateRegion(r);
  },
  removeRegion: (id) => {
    const s = get();
    if (!s.isGm) return;
    set((st) => ({ regions: st.regions.filter((r) => r.id !== id) }));
    deleteRegion(id);
  },
  clearAllRegions: () => {
    const s = get();
    if (!s.isGm) return;
    set({ regions: [] });
    if (s.sceneId) clearRegions(s.sceneId);
  },
  applyRemoteRegion: (row) =>
    set((s) => {
      const r = rowToRegion(row);
      const has = s.regions.some((x) => x.id === r.id);
      return { regions: has ? s.regions.map((x) => (x.id === r.id ? r : x)) : [...s.regions, r] };
    }),
  applyRemoteRegionDelete: (id) => set((s) => ({ regions: s.regions.filter((r) => r.id !== id) })),

  addPin: (p) => {
    const s = get();
    if (!s.isGm) return;
    set((st) => ({ pins: [...st.pins, p] }));
    if (s.sceneId) insertPin(s.sceneId, p);
  },
  savePin: (p) => {
    const s = get();
    if (!s.isGm) return;
    set((st) => ({ pins: st.pins.map((x) => (x.id === p.id ? p : x)) }));
    updatePin(p);
  },
  removePin: (id) => {
    const s = get();
    if (!s.isGm) return;
    set((st) => ({ pins: st.pins.filter((p) => p.id !== id) }));
    deletePin(id);
  },
  applyRemotePin: (row) =>
    set((s) => {
      const p = rowToPin(row);
      const has = s.pins.some((x) => x.id === p.id);
      return { pins: has ? s.pins.map((x) => (x.id === p.id ? p : x)) : [...s.pins, p] };
    }),
  applyRemotePinDelete: (id) => set((s) => ({ pins: s.pins.filter((p) => p.id !== id) })),

  importMap: ({ mapUrl, gridSize, walls, lights }) => {
    const s = get();
    if (!s.isGm) return;
    if (mapUrl) s.setSceneMap(mapUrl);
    s.setGrid({ size: gridSize, offsetX: 0, offsetY: 0 }, true);
    set({ walls, lights });
    if (s.sceneId) {
      replaceWalls(s.sceneId, walls);
      replaceLights(s.sceneId, lights);
    }
    if (walls.length) s.setLos(true); // a map with walls wants dynamic lighting on
    s.showToast(`Imported map — ${walls.length} walls, ${lights.length} lights`);
  },

  applyFog: (enabled, revealed, persistIt) => {
    set({ fogEnabled: enabled, fogRevealed: revealed });
    const s = get();
    if (persistIt && s.isGm && s.sceneId) updateSceneFog(s.sceneId, { enabled, revealed });
  },

  send: (text) => {
    const s = get();
    const speaker =
      s.myCharacter() ||
      s.combatants.find((x) => x.id === s.selectedId && x.player) ||
      s.combatants.find((x) => x.player) ||
      s.combatants[0];
    const mods = speaker?.sheet
      ? sheetMods(speaker.sheet)
      : ((MODS[speaker?.id || ""] || {}) as unknown as Record<string, number>);
    const chan: Channel = s.channel;
    if (chan === "Private" && !s.dmTarget) {
      s.showToast("Pick a player to whisper to first");
      return;
    }
    const t = text.trim();
    let msg: Message;
    let diceFx: { sides: number; faces: number[] } | null = null;

    if (t && /\{[^}]+\}/.test(t)) {
      const rolled = t.replace(/\{([^}]+)\}/g, (_m, ex) => "{" + evalExpr(ex, mods).total + "}");
      msg = { id: newId(), chan, who: speaker?.name, emoji: speaker?.emoji, text: rolled, mine: true };
    } else if (t) {
      msg = { id: newId(), chan, who: speaker?.name, emoji: speaker?.emoji, text: t, mine: true };
    } else if (s.curDie === 20 && s.advMode) {
      const a = rollDie(20);
      const b = rollDie(20);
      const v = s.advMode === "adv" ? Math.max(a, b) : Math.min(a, b);
      msg = {
        id: newId(), chan, who: speaker?.name, emoji: speaker?.emoji,
        text: `${s.advMode === "adv" ? "Advantage" : "Disadvantage"}: rolled [${a}, ${b}] -> {${v}}`,
        mine: true,
      };
      diceFx = { sides: 20, faces: [a, b] };
    } else {
      const rolls: number[] = [];
      for (let i = 0; i < s.dieCount; i++) rolls.push(rollDie(s.curDie));
      const tot = rolls.reduce((x, y) => x + y, 0);
      msg = {
        id: newId(), chan, who: speaker?.name, emoji: speaker?.emoji,
        text: `${s.dieCount}d${s.curDie}: [${rolls.join(", ")}] -> {${tot}}`,
        mine: true,
      };
      diceFx = { sides: s.curDie, faces: rolls };
    }

    msg.from = s.userId ?? undefined;
    if (chan === "Private") msg.to = s.dmTarget;

    set({ messages: [...s.messages, msg] });
    if (s.sceneId) insertMessage(s.sceneId, msg);
    // General reaches the whole campaign (any scene) via broadcast; Scene/Private
    // ride the RLS-filtered per-scene postgres feed.
    if (chan === "General") broadcastChat(msg);
    if (diceFx) get().showDice(diceFx.sides, diceFx.faces);
  },

  showToast: (msg) => {
    set({ toast: msg });
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => set({ toast: null }), 1800);
  },

  showDice: (sides, faces) =>
    set((s) => ({ lastDice: { id: (s.lastDice?.id ?? 0) + 1, sides, faces } })),

  showPing: (p) => {
    set((s) => ({ pings: [...s.pings, p] }));
    setTimeout(() => set((s) => ({ pings: s.pings.filter((x) => x.id !== p.id) })), 2000);
  },

  resetScene: () =>
    set({
      ready: false,
      sceneId: null,
      campaignId: null,
      campaignName: "",
      joinCode: null,
      scenes: [],
      members: [],
      messages: [],
      annos: [],
      journal: [],
      myRedo: [],
      appliedIds: [],
      onlineIds: [],
      names: {},
      mapImage: null,
      fogEnabled: false,
      fogRevealed: [],
      grid: DEFAULT_GRID,
      gmLayer: false,
      walls: [],
      losEnabled: false,
      lights: [],
      dark: false,
      regions: [],
      pins: [],
      playlist: [],
      nowPlaying: EMPTY_NOW_PLAYING,
      audioEnabled: false,
    }),

  setOnline: (ids) => set({ onlineIds: ids }),
  setNames: (m) => set((s) => ({ names: { ...s.names, ...m } })),
  setScenes: (scenes) => set({ scenes }),

  // ---------- Audio jukebox ----------
  addTrack: (title, url, kind) => {
    const s = get();
    if (!s.isGm) return;
    const track: AudioTrack = { id: newId(), title: title.trim() || "Untitled", url: url.trim(), kind };
    const playlist = [...s.playlist, track];
    set({ playlist });
    if (s.campaignId) updatePlaylist(s.campaignId, playlist);
  },
  removeTrack: (id) => {
    const s = get();
    if (!s.isGm) return;
    const playlist = s.playlist.filter((t) => t.id !== id);
    // also stop any channel that was playing it
    const np = { ...s.nowPlaying };
    if (np.music?.trackId === id) np.music = null;
    if (np.ambient?.trackId === id) np.ambient = null;
    set({ playlist, nowPlaying: np });
    if (s.campaignId) {
      updatePlaylist(s.campaignId, playlist);
      updateNowPlaying(s.campaignId, np);
    }
  },
  playTrack: (channel, trackId) => {
    const s = get();
    if (!s.isGm) return;
    const prevVol = s.nowPlaying[channel]?.volume ?? 0.7;
    const np: NowPlaying = {
      ...s.nowPlaying,
      [channel]: { trackId, startedAt: Date.now(), paused: false, volume: prevVol },
    };
    set({ nowPlaying: np });
    if (s.campaignId) updateNowPlaying(s.campaignId, np);
  },
  stopChannel: (channel) => {
    const s = get();
    if (!s.isGm) return;
    const np: NowPlaying = { ...s.nowPlaying, [channel]: null };
    set({ nowPlaying: np });
    if (s.campaignId) updateNowPlaying(s.campaignId, np);
  },
  togglePauseChannel: (channel) => {
    const s = get();
    if (!s.isGm) return;
    const cur = s.nowPlaying[channel];
    if (!cur) return;
    const np: NowPlaying = { ...s.nowPlaying, [channel]: { ...cur, paused: !cur.paused } };
    set({ nowPlaying: np });
    if (s.campaignId) updateNowPlaying(s.campaignId, np);
  },
  setChannelVolume: (channel, vol) => {
    const s = get();
    if (!s.isGm) return;
    const cur = s.nowPlaying[channel];
    if (!cur) return;
    const v = Math.max(0, Math.min(1, vol));
    const np: NowPlaying = { ...s.nowPlaying, [channel]: { ...cur, volume: v } };
    set({ nowPlaying: np });
    if (s.campaignId) updateNowPlaying(s.campaignId, np);
  },
  playSfx: (trackId) => {
    const s = get();
    if (!s.isGm) return;
    const np: NowPlaying = { ...s.nowPlaying, sfx: { trackId, at: Date.now() } };
    set({ nowPlaying: np });
    if (s.campaignId) updateNowPlaying(s.campaignId, np);
  },
  enableAudio: () => set({ audioEnabled: true }),
  setMuted: (b) => set({ audioMuted: b }),
  setMasterVol: (n) => set({ masterVol: Math.max(0, Math.min(1, n)) }),
  applyRemoteAudio: ({ playlist, nowPlaying }) => set({ playlist, nowPlaying }),

  addAnno: (a) => {
    const s = get();
    const anno: Anno = { ...a, id: newId(), owner: s.userId, hidden: s.isGm && s.gmLayer };
    set((st) => ({ annos: [...st.annos, anno], myRedo: [] }));
    if (s.sceneId) insertAnno(s.sceneId, anno);
  },

  undoAnno: () => {
    const s = get();
    const mine = s.annos.filter((a) => a.owner === s.userId);
    const last = mine[mine.length - 1];
    if (!last) return;
    set((st) => ({
      annos: st.annos.filter((a) => a.id !== last.id),
      myRedo: [...st.myRedo, last],
    }));
    deleteAnno(last.id);
  },

  redoAnno: () => {
    const s = get();
    const last = s.myRedo[s.myRedo.length - 1];
    if (!last) return;
    set((st) => ({
      annos: [...st.annos, last],
      myRedo: st.myRedo.slice(0, -1),
    }));
    if (s.sceneId) insertAnno(s.sceneId, last);
  },

  loadScene: ({ sceneId, rows, round, activeId, mapUrl, fog, grid, walls, losEnabled, lights, dark, regions, pins, weather, chronicle, customNpcs, isGm, userId, campaignId, campaignName, joinCode, messages, annos, scenes, journal, members, playlist, nowPlaying }) => {
    // Auto-log scene entry when the GM switches to a different scene.
    const prev = get();
    if (isGm && prev.sceneId && prev.sceneId !== sceneId && campaignId) {
      const sceneName = scenes.find((sc) => sc.id === sceneId)?.name ?? "Unknown Scene";
      const sessionNum = Math.max(1, ...chronicle.map((e) => e.sessionNum));
      insertChronicleEvent(campaignId, { kind: "scene_enter", detail: `Party entered ${sceneName}`, icon: "🗺️", sessionNum });
    }
    set(() => {
      const combatants = rows.map((r) => rowToModels(r).c);
      const mapTokens = rows.map((r) => rowToModels(r).t);
      return {
        sceneId,
        combatants,
        mapTokens,
        ready: true,
        isGm,
        userId,
        campaignId,
        campaignName,
        joinCode,
        scenes,
        members,
        playlist,
        nowPlaying,
        messages,
        annos,
        journal,
        myRedo: [],
        appliedIds: [],
        mapImage: mapUrl,
        fogEnabled: fog?.enabled ?? false,
        fogRevealed: fog?.revealed ?? [],
        grid: grid ?? DEFAULT_GRID,
        walls,
        losEnabled,
        lights,
        dark,
        regions: regions ?? [],
        pins: pins ?? [],
        weather: weather ?? null,
        chronicle: chronicle ?? [],
        customNpcs: customNpcs ?? [],
        round: round ?? 1,
        activeId: activeId || combatants.find((c) => c.id === "wolf")?.id || combatants[0]?.id || "",
        selectedId:
          combatants.find((c) => c.player && c.owner === userId)?.id ||
          combatants.find((c) => c.player)?.id ||
          combatants[0]?.id ||
          "",
      };
    });
  },

  applyRemoteToken: (row) =>
    set((s) => {
      const { c, t } = rowToModels(row);
      const hasC = s.combatants.some((x) => x.id === c.id);
      const combatants = hasC ? s.combatants.map((x) => (x.id === c.id ? c : x)) : [...s.combatants, c];
      const hasT = s.mapTokens.some((x) => x.ref === t.ref);
      const mapTokens = hasT ? s.mapTokens.map((x) => (x.ref === t.ref ? t : x)) : [...s.mapTokens, t];
      return { combatants, mapTokens };
    }),

  applyRemoteTokenDelete: (id) =>
    set((s) => ({
      combatants: s.combatants.filter((x) => x.id !== id),
      mapTokens: s.mapTokens.filter((t) => t.ref !== id),
      selectedId: s.selectedId === id ? "" : s.selectedId,
    })),

  applyRemoteMessage: (row) =>
    set((s) => {
      if (s.messages.some((m) => m.id === row.id)) return {};
      return { messages: [...s.messages, rowToMessage(row, s.userId)] };
    }),

  // Campaign-wide broadcast (General messages) — dedupe against the optimistic /
  // postgres copies by id, and tag `mine` for this client.
  applyRemoteChat: (m) =>
    set((s) => {
      if (!m.id || s.messages.some((x) => x.id === m.id)) return {};
      return { messages: [...s.messages, { ...m, mine: !!s.userId && m.from === s.userId }] };
    }),

  applyRemoteAnno: (row) =>
    set((s) => {
      if (s.annos.some((a) => a.id === row.id)) return {};
      return { annos: [...s.annos, rowToAnno(row)] };
    }),

  applyRemoteAnnoDelete: (id) =>
    set((s) => ({ annos: s.annos.filter((a) => a.id !== id) })),

  applyRemoteJournal: (row) =>
    set((s) => {
      const entry = rowToJournal(row);
      const has = s.journal.some((j) => j.id === entry.id);
      return {
        journal: has ? s.journal.map((j) => (j.id === entry.id ? entry : j)) : [...s.journal, entry],
      };
    }),

  applyRemoteJournalDelete: (id) =>
    set((s) => ({ journal: s.journal.filter((j) => j.id !== id) })),

  applyRemoteScene: ({ round, activeId, mapUrl, fog, grid, losEnabled, dark, weather }) =>
    set((s) => ({
      round,
      activeId: activeId ?? s.activeId,
      mapImage: mapUrl ?? s.mapImage,
      fogEnabled: fog ? fog.enabled : s.fogEnabled,
      fogRevealed: fog ? fog.revealed : s.fogRevealed,
      grid: grid ?? s.grid,
      losEnabled: losEnabled ?? s.losEnabled,
      dark: dark ?? s.dark,
      weather: weather !== null ? weather : s.weather,
    })),

  // Re-pull the scene's truth from the server and reconcile, recovering from a
  // realtime gap (sleep / network blip): postgres_changes are not replayed, so
  // without this a client can sit on stale tokens/scene state indefinitely.
  resyncScene: async () => {
    const sceneId = get().sceneId;
    if (!sceneId) return;
    let state;
    try {
      state = await fetchSceneState(sceneId);
    } catch (e) {
      console.error("resync failed:", e);
      return;
    }
    if (get().sceneId !== sceneId) return; // scene switched mid-fetch — drop it
    const models = state.rows.map(rowToModels);
    set((s) => ({
      // Replace token sets with server truth so deletions made while we were
      // offline are reflected (merge-only applyRemoteToken can't drop rows).
      combatants: models.map((m) => m.c),
      mapTokens: models.map((m) => m.t),
      selectedId: models.some((m) => m.c.id === s.selectedId) ? s.selectedId : "",
      activeId: state.activeId ?? "",
      round: state.round,
      mapImage: state.mapUrl ?? "",
      fogEnabled: state.fog ? state.fog.enabled : s.fogEnabled,
      fogRevealed: state.fog ? state.fog.revealed : s.fogRevealed,
      grid: state.grid ?? s.grid,
      losEnabled: state.losEnabled,
      dark: state.dark,
      walls: state.walls,
      lights: state.lights,
      regions: state.regions,
      pins: state.pins,
      weather: state.weather,
    }));
  },
}));

export { GRID };
