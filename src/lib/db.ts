import { supabase } from "./supabase";
import type { ActiveEffect, Anno, AudioTrack, Aura, Channel, ChronicleEvent, ChronicleKind, Combatant, GridConfig, JournalEntry, Light, MapPin, MapToken, Message, MessageMeta, NowPlaying, NpcTemplate, SceneRegion, Sheet, Wall, WeatherType } from "../types";
import { DEFAULT_GRID, EMPTY_NOW_PLAYING } from "../types";

export interface TokenRow {
  id: string;
  scene_id: string;
  name: string;
  emoji: string;
  img: string | null;
  color: string;
  ac: number;
  hp: number;
  max: number;
  cr: string;
  init: number;
  cx: number;
  cy: number;
  is_player: boolean;
  race: string | null;
  owner?: string | null;
  status?: string[] | null;
  data?: Sheet | null;
  hidden?: boolean | null;
  size?: number | null;
  temp_hp?: number | null;
  show_name?: boolean | null;
  aura?: Aura | null;
  vision?: number | null;
  light?: number | null;
  rot?: number | null;
  combat?: {
    death?: { s: number; f: number } | null;
    delayed?: boolean;
    dead?: boolean;
    effects?: ActiveEffect[];
  } | null;
}

export interface MessageRow {
  id: string;
  scene_id: string;
  author: string;
  chan: string;
  who: string | null;
  emoji: string | null;
  text: string;
  meta?: MessageMeta | null;
  to_user?: string | null;
  created_at?: string;
}

export interface AnnoRow {
  id: string;
  scene_id: string;
  owner: string | null;
  kind: string;
  hidden?: boolean | null;
  data: {
    color: string;
    points?: number[];
    width?: number;
    x?: number;
    y?: number;
    text?: string;
  };
  created_at?: string;
}

export interface FogState {
  enabled: boolean;
  revealed: string[];
}

export interface WallRow {
  id: string;
  scene_id: string;
  kind: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  open?: boolean | null;
}

export function rowToWall(r: WallRow): Wall {
  return {
    id: r.id,
    kind: r.kind === "door" ? "door" : "wall",
    x1: r.x1,
    y1: r.y1,
    x2: r.x2,
    y2: r.y2,
    open: r.open ?? false,
  };
}

export interface LightRow {
  id: string;
  scene_id: string;
  x: number;
  y: number;
  radius: number;
  dim_radius?: number | null;
  color?: string | null;
  flicker?: boolean | null;
}

export function rowToLight(r: LightRow): Light {
  return {
    id: r.id, x: r.x, y: r.y, radius: r.radius,
    dimRadius: r.dim_radius ?? undefined,
    color: r.color ?? "#ffa040",
    flicker: r.flicker ?? false,
  };
}

export interface RegionRow {
  id: string;
  scene_id: string;
  label?: string | null;
  points: { x: number; y: number }[];
  trigger: string;
  config: Record<string, unknown>;
  visible: boolean;
}

export function rowToRegion(r: RegionRow): SceneRegion {
  return {
    id: r.id,
    label: r.label ?? undefined,
    points: r.points ?? [],
    trigger: r.trigger as SceneRegion["trigger"],
    visible: r.visible ?? false,
    ...(r.config ?? {}),
  } as SceneRegion;
}

export async function insertRegion(sceneId: string, region: SceneRegion) {
  const { id, label, points, trigger, visible, ...config } = region;
  const { error } = await supabase.from("regions").insert({
    id, scene_id: sceneId, label: label ?? null, points, trigger,
    config: config as Record<string, unknown>, visible: visible ?? false,
  });
  if (error) console.error("insertRegion error:", error.message);
}

export async function updateRegion(region: SceneRegion) {
  const { id, label, points, trigger, visible, ...config } = region;
  const { error } = await supabase.from("regions").update({
    label: label ?? null, points, trigger,
    config: config as Record<string, unknown>, visible: visible ?? false,
  }).eq("id", id);
  if (error) console.error("updateRegion error:", error.message);
}

export async function deleteRegion(id: string) {
  const { error } = await supabase.from("regions").delete().eq("id", id);
  if (error) console.error("deleteRegion error:", error.message);
}

export async function clearRegions(sceneId: string) {
  const { error } = await supabase.from("regions").delete().eq("scene_id", sceneId);
  if (error) console.error("clearRegions error:", error.message);
}

// ---------- Map Pins (R1) ----------

export interface PinRow {
  id: string;
  scene_id: string;
  x: number;
  y: number;
  label: string;
  description?: string | null;
  journal_id?: string | null;
  icon: string;
  visible: boolean;
}

export function rowToPin(r: PinRow): MapPin {
  return {
    id: r.id,
    x: r.x,
    y: r.y,
    label: r.label,
    description: r.description ?? undefined,
    journalId: r.journal_id ?? undefined,
    icon: r.icon,
    visible: r.visible,
  };
}

export async function insertPin(sceneId: string, pin: MapPin) {
  const { error } = await supabase.from("pins").insert({
    id: pin.id,
    scene_id: sceneId,
    x: pin.x,
    y: pin.y,
    label: pin.label,
    description: pin.description ?? null,
    journal_id: pin.journalId ?? null,
    icon: pin.icon,
    visible: pin.visible,
  });
  if (error) console.error("insertPin error:", error.message);
}

export async function updatePin(pin: MapPin) {
  const { error } = await supabase.from("pins").update({
    x: pin.x,
    y: pin.y,
    label: pin.label,
    description: pin.description ?? null,
    journal_id: pin.journalId ?? null,
    icon: pin.icon,
    visible: pin.visible,
  }).eq("id", pin.id);
  if (error) console.error("updatePin error:", error.message);
}

export async function deletePin(id: string) {
  const { error } = await supabase.from("pins").delete().eq("id", id);
  if (error) console.error("deletePin error:", error.message);
}

export interface CampaignSummary {
  id: string;
  name: string;
  join_code: string | null;
  gm: string;
}

export interface SceneSummary {
  id: string;
  name: string;
}

export interface MemberInfo {
  userId: string;
  role: string; // 'gm' | 'player'
}

export interface JournalRow {
  id: string;
  campaign_id: string;
  author: string;
  title: string;
  body: string;
  image_url: string | null;
  share_all: boolean;
  shared_with: string[] | null;
  created_at?: string;
  updated_at?: string;
}

export function rowToJournal(r: JournalRow): JournalEntry {
  return {
    id: r.id,
    title: r.title,
    body: r.body,
    imageUrl: r.image_url,
    shareAll: r.share_all,
    sharedWith: r.shared_with ?? [],
  };
}

export interface ChronicleRow {
  id: string;
  campaign_id: string;
  kind: string;
  actor: string | null;
  detail: string;
  icon: string;
  session_num: number;
  occurred_at: string;
}

export function rowToChronicle(r: ChronicleRow): ChronicleEvent {
  return {
    id: r.id,
    kind: r.kind as ChronicleKind,
    actor: r.actor ?? undefined,
    detail: r.detail,
    icon: r.icon,
    sessionNum: r.session_num,
    occurredAt: r.occurred_at,
  };
}

export async function insertChronicleEvent(
  campaignId: string,
  e: Omit<ChronicleEvent, "id" | "occurredAt">,
): Promise<ChronicleEvent | null> {
  const { data, error } = await supabase
    .from("chronicle_events")
    .insert({
      campaign_id: campaignId,
      kind: e.kind,
      actor: e.actor ?? null,
      detail: e.detail,
      icon: e.icon,
      session_num: e.sessionNum,
    })
    .select()
    .single();
  if (error) { console.error("insertChronicleEvent error:", error.message); return null; }
  return rowToChronicle(data as ChronicleRow);
}

export async function deleteChronicleEvent(id: string) {
  const { error } = await supabase.from("chronicle_events").delete().eq("id", id);
  if (error) console.error("deleteChronicleEvent error:", error.message);
}

export interface SceneLoad {
  sceneId: string;
  rows: TokenRow[];
  round: number;
  activeId: string | null;
  mapUrl: string | null;
  fog: FogState;
  grid: GridConfig;
  walls: Wall[];
  losEnabled: boolean;
  lights: Light[];
  dark: boolean;
  regions: SceneRegion[];
  pins: MapPin[];
  weather: WeatherType | null;
  chronicle: ChronicleEvent[];
  isGm: boolean;
  userId: string | null;
  campaignId: string;
  campaignName: string;
  joinCode: string | null;
  messages: Message[];
  annos: Anno[];
  scenes: SceneSummary[];
  journal: JournalEntry[];
  members: MemberInfo[];
  playlist: AudioTrack[];
  nowPlaying: NowPlaying;
  customNpcs: NpcTemplate[];
}

export function rowToModels(r: TokenRow): { c: Combatant; t: MapToken } {
  return {
    c: {
      id: r.id,
      name: r.name,
      emoji: r.emoji || "",
      img: r.img || undefined,
      ac: r.ac,
      hp: r.hp,
      max: r.max,
      cr: r.cr || "",
      init: r.init,
      color: r.color,
      player: r.is_player,
      race: r.race || undefined,
      owner: r.owner ?? null,
      status: r.status ?? [],
      sheet: r.data ?? null,
      hidden: r.hidden ?? false,
      size: r.size ?? 1,
      tempHp: r.temp_hp ?? 0,
      showName: r.show_name ?? false,
      aura: r.aura ?? null,
      vision: r.vision ?? undefined,
      light: r.light ?? 0,
      rot: r.rot ?? 0,
      death: r.combat?.death ?? null,
      delayed: r.combat?.delayed ?? false,
      dead: r.combat?.dead ?? false,
      effects: r.combat?.effects ?? [],
    },
    t: { ref: r.id, cx: r.cx, cy: r.cy },
  };
}

export function modelsToRow(sceneId: string, c: Combatant, t: MapToken): TokenRow {
  return {
    id: c.id,
    scene_id: sceneId,
    name: c.name,
    emoji: c.emoji || "",
    img: c.img || null,
    color: c.color,
    ac: c.ac,
    hp: c.hp,
    max: c.max,
    cr: c.cr || "",
    init: c.init,
    cx: t.cx,
    cy: t.cy,
    is_player: !!c.player,
    race: c.race || null,
    owner: c.owner ?? null,
    status: c.status ?? [],
    data: c.sheet ?? null,
    hidden: c.hidden ?? false,
    size: c.size ?? 1,
    temp_hp: c.tempHp ?? 0,
    show_name: c.showName ?? false,
    aura: c.aura ?? null,
    vision: c.vision ?? null,
    light: c.light ?? 0,
    rot: c.rot ?? 0,
    combat:
      c.death || c.delayed || c.dead || c.effects?.length
        ? { death: c.death ?? null, delayed: !!c.delayed, dead: !!c.dead, effects: c.effects ?? [] }
        : null,
  };
}

export function rowToMessage(r: MessageRow, uid: string | null): Message {
  return {
    id: r.id,
    chan: (r.chan as Channel) || "Scene",
    who: r.who || undefined,
    emoji: r.emoji || undefined,
    text: r.text,
    mine: !!uid && r.author === uid,
    meta: r.meta ?? null,
    from: r.author,
    to: r.to_user ?? undefined,
  };
}

export function rowToAnno(r: AnnoRow): Anno {
  return {
    id: r.id,
    owner: r.owner,
    kind: r.kind === "text" ? "text" : "line",
    color: r.data?.color || "#b3473d",
    points: r.data?.points,
    width: r.data?.width,
    x: r.data?.x,
    y: r.data?.y,
    text: r.data?.text,
    hidden: r.hidden ?? false,
  };
}

const EMPTY_FOG: FogState = { enabled: false, revealed: [] };

// ---------- Lobby: list / create / join ----------

export async function listMyCampaigns(): Promise<CampaignSummary[]> {
  const { data, error } = await supabase
    .from("campaigns")
    .select("id, name, join_code, gm")
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data || []) as CampaignSummary[];
}

// ---------- User profiles / display names (schema_v17) ----------

export async function getMyProfile(): Promise<{ username: string | null } | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase.from("profiles").select("username").eq("id", user.id).maybeSingle();
  if (error) {
    console.error("getMyProfile error:", error.message);
    return null;
  }
  return { username: (data?.username as string | null) ?? null };
}

export async function upsertMyProfile(username: string): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const { error } = await supabase
    .from("profiles")
    .upsert({ id: user.id, username: username.trim() || null, updated_at: new Date().toISOString() });
  if (error) throw error;
}

// Map of uid → display name for a set of users (e.g. campaign members).
export async function fetchUsernames(ids: string[]): Promise<Record<string, string>> {
  const unique = [...new Set(ids.filter(Boolean))];
  if (unique.length === 0) return {};
  const { data, error } = await supabase.from("profiles").select("id, username").in("id", unique);
  if (error) {
    console.error("fetchUsernames error:", error.message);
    return {};
  }
  const out: Record<string, string> = {};
  for (const r of (data || []) as { id: string; username: string | null }[]) {
    if (r.username) out[r.id] = r.username;
  }
  return out;
}

export async function createCampaign(name: string): Promise<string> {
  const { data: camp, error } = await supabase
    .from("campaigns")
    .insert({ name })
    .select("id")
    .single();
  if (error) throw error;

  // A new table starts empty — the GM adds tokens / monsters and players
  // create their own characters. No demo party is seeded.
  const { error: scErr } = await supabase
    .from("scenes")
    .insert({ campaign_id: camp!.id, name: "Main Scene", round: 1, active_id: null })
    .select("id")
    .single();
  if (scErr) throw scErr;

  return camp!.id as string;
}

export async function joinCampaign(code: string): Promise<string> {
  const { data, error } = await supabase.rpc("join_campaign", { code: code.trim() });
  if (error) throw error;
  return data as string;
}

// ---------- Load one campaign's table ----------

// `preferSceneId` lets the GM scene-switcher (and the realtime follow) load a
// specific scene; when omitted we load the campaign's live (active) scene.
export async function loadCampaign(campaignId: string, preferSceneId?: string | null): Promise<SceneLoad> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const uid = user?.id || null;

  const { data: camp, error: cErr } = await supabase
    .from("campaigns")
    .select("id, name, join_code, gm, active_scene_id, playlist, now_playing, custom_npcs")
    .eq("id", campaignId)
    .single();
  if (cErr) throw cErr;
  const isGm = !!uid && camp!.gm === uid;
  const activeSceneId = (camp!.active_scene_id as string | null) ?? null;

  // Full scene list for the switcher (oldest first).
  const { data: sceneList, error: slErr } = await supabase
    .from("scenes")
    .select("id, name, round, active_id, map_url, fog, grid, los_enabled, dark, weather, created_at")
    .eq("campaign_id", campaignId)
    .order("created_at", { ascending: true });
  if (slErr) throw slErr;

  type SceneFull = {
    id: string;
    name: string;
    round: number;
    active_id: string | null;
    map_url: string | null;
    fog: FogState | null;
    grid: GridConfig | null;
    los_enabled?: boolean | null;
    dark?: boolean | null;
    weather?: string | null;
    created_at?: string;
  };
  let all = (sceneList || []) as SceneFull[];

  // Resolve which scene to actually load: an explicit request, else the live
  // scene the campaign points at, else the earliest one.
  let scene =
    all.find((s) => s.id === preferSceneId) ||
    all.find((s) => s.id === activeSceneId) ||
    all[0];

  if (!scene && isGm) {
    const { data: sc, error: scErr } = await supabase
      .from("scenes")
      .insert({ campaign_id: campaignId, name: "Main Scene", round: 1, active_id: null })
      .select("id, name, round, active_id, map_url, fog, grid, created_at")
      .single();
    if (scErr) throw scErr;
    scene = sc as SceneFull;
    all = [scene];
  }
  if (!scene) throw new Error("No scene yet — ask the GM to open the table once.");

  // First time we see this campaign with no live scene set: adopt the one we
  // resolved so players start following the GM immediately.
  if (isGm && !activeSceneId) {
    await supabase.from("campaigns").update({ active_scene_id: scene.id }).eq("id", campaignId);
  }

  const { data: fetched, error: tErr } = await supabase
    .from("tokens")
    .select("*")
    .eq("scene_id", scene.id);
  if (tErr) throw tErr;

  const rows = (fetched || []) as TokenRow[];

  const { data: msgs, error: mErr } = await supabase
    .from("messages")
    .select("*")
    .eq("scene_id", scene.id)
    .order("created_at", { ascending: true })
    .limit(200);
  if (mErr) console.error("messages load error:", mErr.message);

  const { data: annoRows, error: aErr } = await supabase
    .from("annotations")
    .select("*")
    .eq("scene_id", scene.id)
    .order("created_at", { ascending: true })
    .limit(500);
  if (aErr) console.error("annotations load error:", aErr.message);

  const { data: wallRows, error: wErr } = await supabase
    .from("walls")
    .select("*")
    .eq("scene_id", scene.id)
    .limit(2000);
  if (wErr) console.error("walls load error:", wErr.message);

  const { data: lightRows, error: lErr } = await supabase
    .from("lights")
    .select("*")
    .eq("scene_id", scene.id)
    .limit(500);
  if (lErr) console.error("lights load error:", lErr.message);

  const { data: regionRows, error: rErr } = await supabase
    .from("regions")
    .select("*")
    .eq("scene_id", scene.id)
    .limit(500);
  if (rErr) console.error("regions load error:", rErr.message);

  const { data: pinRows, error: pErr } = await supabase
    .from("pins")
    .select("*")
    .eq("scene_id", scene.id)
    .limit(500);
  if (pErr) console.error("pins load error:", pErr.message);

  // Journal is campaign-scoped (persists across scenes). RLS already trims this
  // to what the current user is allowed to see.
  const { data: journalRows, error: jErr } = await supabase
    .from("journal_entries")
    .select("*")
    .eq("campaign_id", campaignId)
    .order("created_at", { ascending: true });
  if (jErr) console.error("journal load error:", jErr.message);

  const { data: chronicleRows, error: chErr } = await supabase
    .from("chronicle_events")
    .select("*")
    .eq("campaign_id", campaignId)
    .order("occurred_at", { ascending: true });
  if (chErr) console.error("chronicle load error:", chErr.message);

  // Everyone who has joined this table — the real list to share journal entries
  // with, independent of whether they've placed a character on this scene.
  const { data: memberRows, error: memErr } = await supabase
    .from("campaign_members")
    .select("user_id, role")
    .eq("campaign_id", campaignId);
  if (memErr) console.error("members load error:", memErr.message);

  return {
    sceneId: scene.id,
    rows,
    round: scene.round ?? 1,
    activeId: scene.active_id ?? null,
    mapUrl: scene.map_url ?? null,
    fog: scene.fog ?? EMPTY_FOG,
    grid: scene.grid ?? DEFAULT_GRID,
    walls: ((wallRows || []) as WallRow[]).map(rowToWall),
    losEnabled: scene.los_enabled ?? false,
    lights: ((lightRows || []) as LightRow[]).map(rowToLight),
    dark: scene.dark ?? false,
    regions: ((regionRows || []) as RegionRow[]).map(rowToRegion),
    pins: ((pinRows || []) as PinRow[]).map(rowToPin),
    weather: (scene.weather ?? null) as WeatherType | null,
    isGm,
    userId: uid,
    campaignId,
    campaignName: camp!.name as string,
    joinCode: (camp!.join_code as string | null) ?? null,
    messages: ((msgs || []) as MessageRow[]).map((m) => rowToMessage(m, uid)),
    annos: ((annoRows || []) as AnnoRow[]).map(rowToAnno),
    scenes: all.map((s) => ({ id: s.id, name: s.name })),
    journal: ((journalRows || []) as JournalRow[]).map(rowToJournal),
    chronicle: ((chronicleRows || []) as ChronicleRow[]).map(rowToChronicle),
    members: ((memberRows || []) as { user_id: string; role: string }[]).map((m) => ({
      userId: m.user_id,
      role: m.role,
    })),
    playlist: (camp!.playlist as AudioTrack[] | null) ?? [],
    nowPlaying: (camp!.now_playing as NowPlaying | null) ?? EMPTY_NOW_PLAYING,
    customNpcs: (camp!.custom_npcs as NpcTemplate[] | null) ?? [],
  };
}

export async function updateCustomNpcs(campaignId: string, npcs: NpcTemplate[]) {
  const { error } = await supabase.from("campaigns").update({ custom_npcs: npcs }).eq("id", campaignId);
  if (error) console.error("updateCustomNpcs error:", error.message);
}

// Re-fetch the live state for a single scene. Used to recover from a dropped
// realtime connection (laptop sleep, tab backgrounded, network blip): Supabase
// does not replay postgres_changes missed while the socket was down, so on
// reconnect we pull the current truth and reconcile local state against it.
export interface SceneState {
  rows: TokenRow[];
  round: number;
  activeId: string | null;
  mapUrl: string | null;
  fog: FogState | null;
  grid: GridConfig | null;
  losEnabled: boolean;
  dark: boolean;
  walls: Wall[];
  lights: Light[];
  regions: SceneRegion[];
  pins: MapPin[];
  weather: WeatherType | null;
}

export async function fetchSceneState(sceneId: string): Promise<SceneState> {
  const { data: scene, error: sErr } = await supabase
    .from("scenes")
    .select("round, active_id, map_url, fog, grid, los_enabled, dark, weather")
    .eq("id", sceneId)
    .single();
  if (sErr) throw sErr;

  const { data: tokenRows, error: tErr } = await supabase
    .from("tokens")
    .select("*")
    .eq("scene_id", sceneId);
  if (tErr) throw tErr;

  const { data: wallRows } = await supabase.from("walls").select("*").eq("scene_id", sceneId).limit(2000);
  const { data: lightRows } = await supabase.from("lights").select("*").eq("scene_id", sceneId).limit(500);
  const { data: regionRows } = await supabase.from("regions").select("*").eq("scene_id", sceneId).limit(500);
  const { data: pinRows } = await supabase.from("pins").select("*").eq("scene_id", sceneId).limit(500);

  const s = scene as {
    round: number;
    active_id: string | null;
    map_url: string | null;
    fog: FogState | null;
    grid: GridConfig | null;
    los_enabled: boolean | null;
    dark: boolean | null;
    weather: string | null;
  };
  return {
    rows: (tokenRows || []) as TokenRow[],
    round: s.round ?? 1,
    activeId: s.active_id ?? null,
    mapUrl: s.map_url ?? null,
    fog: s.fog ?? null,
    grid: s.grid ?? null,
    losEnabled: s.los_enabled ?? false,
    dark: s.dark ?? false,
    walls: ((wallRows || []) as WallRow[]).map(rowToWall),
    lights: ((lightRows || []) as LightRow[]).map(rowToLight),
    regions: ((regionRows || []) as RegionRow[]).map(rowToRegion),
    pins: ((pinRows || []) as PinRow[]).map(rowToPin),
    weather: (s.weather ?? null) as WeatherType | null,
  };
}

// ---------- Audio jukebox (GM writes; synced via campaigns realtime) ----------

export async function updatePlaylist(campaignId: string, playlist: AudioTrack[]) {
  const { error } = await supabase.from("campaigns").update({ playlist }).eq("id", campaignId);
  if (error) console.error("updatePlaylist error:", error.message);
}

export async function updateNowPlaying(campaignId: string, nowPlaying: NowPlaying) {
  const { error } = await supabase.from("campaigns").update({ now_playing: nowPlaying }).eq("id", campaignId);
  if (error) console.error("updateNowPlaying error:", error.message);
}

// ---------- Journal & handouts (GM authors; per-player visibility) ----------

export async function createJournalEntry(
  campaignId: string,
  entry: { title: string; body: string; imageUrl?: string | null }
): Promise<string> {
  const { data, error } = await supabase
    .from("journal_entries")
    .insert({
      campaign_id: campaignId,
      title: entry.title,
      body: entry.body,
      image_url: entry.imageUrl ?? null,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data!.id as string;
}

export async function updateJournalEntry(
  id: string,
  patch: Partial<{ title: string; body: string; imageUrl: string | null; shareAll: boolean; sharedWith: string[] }>
) {
  const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.title !== undefined) row.title = patch.title;
  if (patch.body !== undefined) row.body = patch.body;
  if (patch.imageUrl !== undefined) row.image_url = patch.imageUrl;
  if (patch.shareAll !== undefined) row.share_all = patch.shareAll;
  if (patch.sharedWith !== undefined) row.shared_with = patch.sharedWith;
  const { error } = await supabase.from("journal_entries").update(row).eq("id", id);
  if (error) console.error("updateJournalEntry error:", error.message);
}

export async function deleteJournalEntry(id: string) {
  const { error } = await supabase.from("journal_entries").delete().eq("id", id);
  if (error) console.error("deleteJournalEntry error:", error.message);
}

// ---------- Scene management (GM) ----------

// Create a new (empty) scene. Player characters travel with the party, so we
// copy the current scene's player tokens into the new one — the GM only has to
// set up the map and monsters.
export async function createScene(
  campaignId: string,
  name: string,
  copyPlayersFromSceneId?: string | null
): Promise<string> {
  const { data: sc, error } = await supabase
    .from("scenes")
    .insert({ campaign_id: campaignId, name, round: 1, active_id: null })
    .select("id")
    .single();
  if (error) throw error;
  const newId = sc!.id as string;

  if (copyPlayersFromSceneId) {
    const { data: players } = await supabase
      .from("tokens")
      .select("*")
      .eq("scene_id", copyPlayersFromSceneId)
      .eq("is_player", true);
    const rows = ((players || []) as TokenRow[]).map((p) => ({
      ...p,
      scene_id: newId,
      updated_at: new Date().toISOString(),
    }));
    if (rows.length) {
      const { error: cErr } = await supabase.from("tokens").insert(rows);
      if (cErr) console.error("copy players error:", cErr.message);
    }
  }
  return newId;
}

// Move the whole table to a scene. Players follow via the campaigns realtime feed.
export async function setActiveScene(campaignId: string, sceneId: string) {
  const { error } = await supabase
    .from("campaigns")
    .update({ active_scene_id: sceneId })
    .eq("id", campaignId);
  if (error) console.error("setActiveScene error:", error.message);
}

export async function renameScene(sceneId: string, name: string) {
  const { error } = await supabase.from("scenes").update({ name }).eq("id", sceneId);
  if (error) console.error("renameScene error:", error.message);
}

export async function deleteScene(sceneId: string) {
  const { error } = await supabase.from("scenes").delete().eq("id", sceneId);
  if (error) console.error("deleteScene error:", error.message);
}

// ---------- Writes ----------

export async function upsertToken(row: TokenRow) {
  const { error } = await supabase
    .from("tokens")
    .upsert({ ...row, updated_at: new Date().toISOString() });
  if (error) console.error("upsertToken error:", error.message);
}

export async function deleteTokenRow(sceneId: string, id: string) {
  const { error } = await supabase
    .from("tokens")
    .delete()
    .eq("scene_id", sceneId)
    .eq("id", id);
  if (error) console.error("deleteToken error:", error.message);
}

export async function insertMessage(sceneId: string, msg: Message) {
  const { error } = await supabase.from("messages").insert({
    id: msg.id,
    scene_id: sceneId,
    chan: msg.chan,
    who: msg.who || null,
    emoji: msg.emoji || "",
    text: msg.text,
    meta: msg.meta ?? null,
    to_user: msg.to ?? null,
  });
  if (error) console.error("insertMessage error:", error.message);
}

export async function insertAnno(sceneId: string, a: Anno) {
  const data: AnnoRow["data"] = { color: a.color };
  if (a.kind === "line") {
    data.points = a.points;
    data.width = a.width;
  } else {
    data.x = a.x;
    data.y = a.y;
    data.text = a.text;
  }
  const { error } = await supabase
    .from("annotations")
    .insert({ id: a.id, scene_id: sceneId, kind: a.kind, data, hidden: a.hidden ?? false });
  if (error) console.error("insertAnno error:", error.message);
}

export async function deleteAnno(id: string) {
  const { error } = await supabase.from("annotations").delete().eq("id", id);
  if (error) console.error("deleteAnno error:", error.message);
}

export async function updateSceneState(sceneId: string, round: number, activeId: string | null) {
  const { error } = await supabase.from("scenes").update({ round, active_id: activeId }).eq("id", sceneId);
  if (error) console.error("updateSceneState error:", error.message);
}

export async function updateSceneMap(sceneId: string, mapUrl: string) {
  const { error } = await supabase.from("scenes").update({ map_url: mapUrl }).eq("id", sceneId);
  if (error) console.error("updateSceneMap error:", error.message);
}

export async function updateSceneFog(sceneId: string, fog: FogState) {
  const { error } = await supabase.from("scenes").update({ fog }).eq("id", sceneId);
  if (error) console.error("updateSceneFog error:", error.message);
}

export async function updateSceneGrid(sceneId: string, grid: GridConfig) {
  const { error } = await supabase.from("scenes").update({ grid }).eq("id", sceneId);
  if (error) console.error("updateSceneGrid error:", error.message);
}

export async function updateSceneLos(sceneId: string, enabled: boolean) {
  const { error } = await supabase.from("scenes").update({ los_enabled: enabled }).eq("id", sceneId);
  if (error) console.error("updateSceneLos error:", error.message);
}

export async function updateSceneDark(sceneId: string, dark: boolean) {
  const { error } = await supabase.from("scenes").update({ dark }).eq("id", sceneId);
  if (error) console.error("updateSceneDark error:", error.message);
}

export async function updateSceneWeather(sceneId: string, weather: WeatherType | null) {
  const { error } = await supabase.from("scenes").update({ weather }).eq("id", sceneId);
  if (error) console.error("updateSceneWeather error:", error.message);
}

// ---------- P6: cross-device explored fog ----------

export async function fetchExploredFog(sceneId: string, userId: string): Promise<Set<string>> {
  const { data } = await supabase
    .from("explored_fog")
    .select("cells")
    .eq("scene_id", sceneId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!data?.cells || !Array.isArray(data.cells)) return new Set();
  return new Set((data.cells as unknown[]).filter((x): x is string => typeof x === "string"));
}

export async function upsertExploredFog(sceneId: string, userId: string, cells: Set<string>): Promise<void> {
  const { error } = await supabase.from("explored_fog").upsert(
    { scene_id: sceneId, user_id: userId, cells: [...cells], updated_at: new Date().toISOString() },
    { onConflict: "scene_id,user_id" },
  );
  if (error) console.error("upsertExploredFog error:", error.message);
}

export async function insertLight(sceneId: string, l: Light) {
  const { error } = await supabase.from("lights").insert({
    id: l.id, scene_id: sceneId, x: l.x, y: l.y, radius: l.radius,
    dim_radius: l.dimRadius ?? null,
    color: l.color ?? "#ffa040",
    flicker: l.flicker ?? false,
  });
  if (error) console.error("insertLight error:", error.message);
}

export async function deleteLight(id: string) {
  const { error } = await supabase.from("lights").delete().eq("id", id);
  if (error) console.error("deleteLight error:", error.message);
}

export async function clearLights(sceneId: string) {
  const { error } = await supabase.from("lights").delete().eq("scene_id", sceneId);
  if (error) console.error("clearLights error:", error.message);
}

export async function insertWall(sceneId: string, w: Wall) {
  const { error } = await supabase.from("walls").insert({
    id: w.id,
    scene_id: sceneId,
    kind: w.kind,
    x1: w.x1,
    y1: w.y1,
    x2: w.x2,
    y2: w.y2,
    open: w.open ?? false,
  });
  if (error) console.error("insertWall error:", error.message);
}

export async function updateWall(id: string, patch: Partial<Pick<Wall, "open">>) {
  const { error } = await supabase.from("walls").update(patch).eq("id", id);
  if (error) console.error("updateWall error:", error.message);
}

export async function deleteWall(id: string) {
  const { error } = await supabase.from("walls").delete().eq("id", id);
  if (error) console.error("deleteWall error:", error.message);
}

export async function clearWalls(sceneId: string) {
  const { error } = await supabase.from("walls").delete().eq("scene_id", sceneId);
  if (error) console.error("clearWalls error:", error.message);
}

// Replace all walls on a scene in one shot (used by the UVTT importer).
export async function replaceWalls(sceneId: string, walls: Wall[]) {
  await supabase.from("walls").delete().eq("scene_id", sceneId);
  if (!walls.length) return;
  const rows = walls.map((w) => ({
    id: w.id,
    scene_id: sceneId,
    kind: w.kind,
    x1: w.x1,
    y1: w.y1,
    x2: w.x2,
    y2: w.y2,
    open: w.open ?? false,
  }));
  const { error } = await supabase.from("walls").insert(rows);
  if (error) console.error("replaceWalls error:", error.message);
}

export async function replaceLights(sceneId: string, lights: Light[]) {
  await supabase.from("lights").delete().eq("scene_id", sceneId);
  if (!lights.length) return;
  const rows = lights.map((l) => ({
    id: l.id, scene_id: sceneId, x: l.x, y: l.y, radius: l.radius,
    dim_radius: l.dimRadius ?? null,
    color: l.color ?? "#ffa040",
    flicker: l.flicker ?? false,
  }));
  const { error } = await supabase.from("lights").insert(rows);
  if (error) console.error("replaceLights error:", error.message);
}
