import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import TopBar from "./components/TopBar";
import LeftPanel from "./components/LeftPanel";
import MapBoard from "./components/MapBoard";
import InitiativeTracker from "./components/InitiativeTracker";
import ChatPanel from "./components/ChatPanel";
import Auth from "./components/Auth";
import Lobby from "./components/Lobby";
import FloatingWindow from "./components/FloatingWindow";
import AudioEngine from "./components/AudioEngine";
import Dice3D from "./components/Dice3D";
import MobileShell from "./components/MobileShell";
import CharacterSheet from "./components/CharacterSheet";
import LeftDock, { type PanelId } from "./components/LeftDock";
import Journal from "./components/Journal";
import Chronicle from "./components/Chronicle";
import NpcLibrary from "./components/NpcLibrary";
import AsiPicker from "./components/AsiPicker";
import Jukebox from "./components/Jukebox";
import Bestiary from "./components/Bestiary";
import EncounterBuilder from "./components/EncounterBuilder";
import SpellCompendium from "./components/SpellCompendium";
import { useIsMobile } from "./hooks/useIsMobile";
import { setPingChannel, setChatChannel } from "./lib/realtime";
import { useStore } from "./store";
import type { Message, Ping } from "./types";
import { supabase } from "./lib/supabase";
import {
  loadCampaign,
  fetchUsernames,
  type AnnoRow,
  type ChronicleRow,
  type FogState,
  type JournalRow,
  type LightRow,
  type MessageRow,
  type PinRow,
  type RegionRow,
  type TokenRow,
  type WallRow,
} from "./lib/db";
import type { AudioTrack, GridConfig, NowPlaying, NpcTemplate, WeatherType } from "./types";

const LS_KEY = "onlyrpg.campaign";

function Splash({ text }: { text: string }) {
  return (
    <div className="h-screen grid place-items-center bg-bg">
      <div className="font-cinzel text-inksoft tracking-wide">{text}</div>
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [campaignId, setCampaignId] = useState<string | null>(() =>
    localStorage.getItem(LS_KEY)
  );
  // null = "follow the campaign's live scene". A GM scene-switch lands here via
  // the campaigns realtime feed, which re-runs the loader for everyone.
  const [liveSceneId, setLiveSceneId] = useState<string | null>(null);

  // Bumped to remount the floating windows after a layout reset.
  const [layoutKey, setLayoutKey] = useState(0);

  // Which floating panels are shown — toggled from the left dock so the map can
  // be cleared of clutter. Persisted so it survives reloads.
  const ALL_PANELS: Record<PanelId, boolean> = { left: true, init: true, chat: true };
  const [panelOpen, setPanelOpen] = useState<Record<PanelId, boolean>>(() => {
    try {
      const v = JSON.parse(localStorage.getItem("onlyrpg.panels") || "null");
      if (v && typeof v === "object") return { ...ALL_PANELS, ...v };
    } catch {
      /* ignore bad stored value */
    }
    return ALL_PANELS;
  });
  const togglePanel = (id: PanelId) =>
    setPanelOpen((p) => {
      const next = { ...p, [id]: !p[id] };
      localStorage.setItem("onlyrpg.panels", JSON.stringify(next));
      return next;
    });

  const resetLayout = () => {
    ["left", "init", "chat"].forEach((k) => localStorage.removeItem("onlyrpg.win." + k));
    localStorage.removeItem("onlyrpg.panels");
    setPanelOpen(ALL_PANELS);
    setLayoutKey((v) => v + 1);
  };

  const isMobile = useIsMobile();

  const ready = useStore((s) => s.ready);
  const toast = useStore((s) => s.toast);
  const loadScene = useStore((s) => s.loadScene);
  const applyRemoteToken = useStore((s) => s.applyRemoteToken);
  const applyRemoteTokenDelete = useStore((s) => s.applyRemoteTokenDelete);
  const applyRemoteMessage = useStore((s) => s.applyRemoteMessage);
  const applyRemoteAnno = useStore((s) => s.applyRemoteAnno);
  const applyRemoteAnnoDelete = useStore((s) => s.applyRemoteAnnoDelete);
  const applyRemoteWall = useStore((s) => s.applyRemoteWall);
  const applyRemoteWallDelete = useStore((s) => s.applyRemoteWallDelete);
  const applyRemoteLight = useStore((s) => s.applyRemoteLight);
  const applyRemoteLightDelete = useStore((s) => s.applyRemoteLightDelete);
  const applyRemoteRegion = useStore((s) => s.applyRemoteRegion);
  const applyRemoteRegionDelete = useStore((s) => s.applyRemoteRegionDelete);
  const applyRemotePin = useStore((s) => s.applyRemotePin);
  const applyRemotePinDelete = useStore((s) => s.applyRemotePinDelete);
  const applyRemoteScene = useStore((s) => s.applyRemoteScene);
  const applyRemoteJournal = useStore((s) => s.applyRemoteJournal);
  const applyRemoteJournalDelete = useStore((s) => s.applyRemoteJournalDelete);
  const applyRemoteChronicle = useStore((s) => s.applyRemoteChronicle);
  const applyRemoteChronicleDelete = useStore((s) => s.applyRemoteChronicleDelete);
  const applyRemoteChat = useStore((s) => s.applyRemoteChat);
  const applyRemoteAudio = useStore((s) => s.applyRemoteAudio);
  const showToast = useStore((s) => s.showToast);
  const showPing = useStore((s) => s.showPing);
  const resetScene = useStore((s) => s.resetScene);
  const setOnline = useStore((s) => s.setOnline);
  const setNames = useStore((s) => s.setNames);
  const resyncScene = useStore((s) => s.resyncScene);
  const journalOpen = useStore((s) => s.journalOpen);
  const jukeboxOpen = useStore((s) => s.jukeboxOpen);
  const setJournalOpen = useStore((s) => s.setJournalOpen);
  const setJukeboxOpen = useStore((s) => s.setJukeboxOpen);
  const bestiaryOpen = useStore((s) => s.bestiaryOpen);
  const encounterOpen = useStore((s) => s.encounterOpen);
  const setBestiaryOpen = useStore((s) => s.setBestiaryOpen);
  const setEncounterOpen = useStore((s) => s.setEncounterOpen);
  const spellbookOpen = useStore((s) => s.spellbookOpen);
  const setSpellbookOpen = useStore((s) => s.setSpellbookOpen);
  const chronicleOpen = useStore((s) => s.chronicleOpen);
  const setChronicleOpen = useStore((s) => s.setChronicleOpen);
  const npcLibraryOpen = useStore((s) => s.npcLibraryOpen);
  const setNpcLibraryOpen = useStore((s) => s.setNpcLibraryOpen);
  const applyRemoteNpcs = useStore((s) => s.applyRemoteNpcs);
  const asiPendingId = useStore((s) => s.asiPendingId);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthChecked(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, sess) => setSession(sess));
    return () => sub.subscription.unsubscribe();
  }, []);

  // Load member (and own) display names once the table is loaded.
  useEffect(() => {
    if (!ready) return;
    const st = useStore.getState();
    const ids = [...st.members.map((m) => m.userId), st.userId].filter(Boolean) as string[];
    if (ids.length) fetchUsernames(ids).then(setNames);
  }, [ready, campaignId, setNames]);

  const enterCampaign = (id: string) => {
    localStorage.setItem(LS_KEY, id);
    setLiveSceneId(null);
    setCampaignId(id);
  };

  const leaveCampaign = () => {
    localStorage.removeItem(LS_KEY);
    resetScene();
    setLiveSceneId(null);
    setCampaignId(null);
  };

  // Follow the campaign's live scene: when the GM switches scenes, the
  // campaigns row updates and every client reloads that scene. This channel
  // is independent of the per-scene channel below so it survives reloads.
  useEffect(() => {
    if (!session || !campaignId) return;
    const camp = supabase
      .channel("campaign-" + campaignId)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "campaigns", filter: "id=eq." + campaignId },
        (payload) => {
          const row = payload.new as {
            active_scene_id?: string | null;
            playlist?: AudioTrack[] | null;
            now_playing?: NowPlaying | null;
            custom_npcs?: NpcTemplate[] | null;
          };
          const next = row?.active_scene_id ?? null;
          if (next && next !== useStore.getState().sceneId) setLiveSceneId(next);
          if (row && ("playlist" in row || "now_playing" in row)) {
            applyRemoteAudio({
              playlist: row.playlist ?? useStore.getState().playlist,
              nowPlaying: row.now_playing ?? { music: null, ambient: null, sfx: null },
            });
          }
          if (row && "custom_npcs" in row && Array.isArray(row.custom_npcs)) {
            applyRemoteNpcs(row.custom_npcs);
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "journal_entries", filter: "campaign_id=eq." + campaignId },
        (payload) => {
          if (payload.eventType === "DELETE") {
            const old = payload.old as Partial<JournalRow>;
            if (old?.id) applyRemoteJournalDelete(old.id);
          } else if (payload.new && Object.keys(payload.new).length) {
            applyRemoteJournal(payload.new as JournalRow);
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "chronicle_events", filter: "campaign_id=eq." + campaignId },
        (payload) => {
          if (payload.eventType === "DELETE") {
            const old = payload.old as Partial<ChronicleRow>;
            if (old?.id) applyRemoteChronicleDelete(old.id);
          } else if (payload.new && Object.keys(payload.new).length) {
            applyRemoteChronicle(payload.new as ChronicleRow);
          }
        }
      )
      // Campaign-wide chat broadcast — "General" messages reach every scene.
      .on("broadcast", { event: "msg" }, ({ payload }) => applyRemoteChat(payload as Message))
      .subscribe();
    setChatChannel(camp);
    return () => {
      setChatChannel(null);
      supabase.removeChannel(camp);
    };
  }, [session, campaignId, applyRemoteJournal, applyRemoteJournalDelete, applyRemoteChronicle, applyRemoteChronicleDelete, applyRemoteAudio, applyRemoteChat, applyRemoteNpcs]);

  useEffect(() => {
    if (!session || !campaignId) return;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let presence: ReturnType<typeof supabase.channel> | null = null;
    let ping: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;
    let subscribedOnce = false;

    // Coming back to a backgrounded/slept tab: the socket may have silently
    // died without firing a reconnect. Pull the scene's truth to be safe.
    const onVisible = () => {
      if (document.visibilityState === "visible" && subscribedOnce) resyncScene();
    };
    document.addEventListener("visibilitychange", onVisible);

    (async () => {
      try {
        const load = await loadCampaign(campaignId, liveSceneId);
        if (cancelled) return;
        loadScene(load);

        channel = supabase
          .channel("scene-" + load.sceneId)
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "tokens", filter: "scene_id=eq." + load.sceneId },
            (payload) => {
              if (payload.eventType === "DELETE") {
                const old = payload.old as Partial<TokenRow>;
                if (old?.id) applyRemoteTokenDelete(old.id);
              } else if (payload.new && Object.keys(payload.new).length) {
                applyRemoteToken(payload.new as TokenRow);
              }
            }
          )
          .on(
            "postgres_changes",
            { event: "INSERT", schema: "public", table: "messages", filter: "scene_id=eq." + load.sceneId },
            (payload) => {
              if (payload.new && Object.keys(payload.new).length)
                applyRemoteMessage(payload.new as MessageRow);
            }
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "annotations", filter: "scene_id=eq." + load.sceneId },
            (payload) => {
              if (payload.eventType === "DELETE") {
                const old = payload.old as Partial<AnnoRow>;
                if (old?.id) applyRemoteAnnoDelete(old.id);
              } else if (payload.new && Object.keys(payload.new).length) {
                applyRemoteAnno(payload.new as AnnoRow);
              }
            }
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "walls", filter: "scene_id=eq." + load.sceneId },
            (payload) => {
              if (payload.eventType === "DELETE") {
                const old = payload.old as Partial<WallRow>;
                if (old?.id) applyRemoteWallDelete(old.id);
              } else if (payload.new && Object.keys(payload.new).length) {
                applyRemoteWall(payload.new as WallRow);
              }
            }
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "lights", filter: "scene_id=eq." + load.sceneId },
            (payload) => {
              if (payload.eventType === "DELETE") {
                const old = payload.old as Partial<LightRow>;
                if (old?.id) applyRemoteLightDelete(old.id);
              } else if (payload.new && Object.keys(payload.new).length) {
                applyRemoteLight(payload.new as LightRow);
              }
            }
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "regions", filter: "scene_id=eq." + load.sceneId },
            (payload) => {
              if (payload.eventType === "DELETE") {
                const old = payload.old as Partial<RegionRow>;
                if (old?.id) applyRemoteRegionDelete(old.id);
              } else if (payload.new && Object.keys(payload.new).length) {
                applyRemoteRegion(payload.new as RegionRow);
              }
            }
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "pins", filter: "scene_id=eq." + load.sceneId },
            (payload) => {
              if (payload.eventType === "DELETE") {
                const old = payload.old as Partial<PinRow>;
                if (old?.id) applyRemotePinDelete(old.id);
              } else if (payload.new && Object.keys(payload.new).length) {
                applyRemotePin(payload.new as PinRow);
              }
            }
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "scenes", filter: "id=eq." + load.sceneId },
            (payload) => {
              const n = payload.new as {
                round?: number;
                active_id?: string | null;
                map_url?: string | null;
                fog?: FogState | null;
                grid?: GridConfig | null;
                los_enabled?: boolean | null;
                dark?: boolean | null;
                weather?: string | null;
              };
              if (n && typeof n.round === "number")
                applyRemoteScene({
                  round: n.round,
                  activeId: n.active_id ?? null,
                  mapUrl: n.map_url ?? null,
                  fog: n.fog ?? null,
                  grid: n.grid ?? null,
                  losEnabled: n.los_enabled ?? null,
                  dark: n.dark ?? null,
                  weather: (n.weather ?? null) as WeatherType | null,
                });
            }
          )
          .subscribe((status) => {
            // The first SUBSCRIBED is the initial connect (loadCampaign already
            // gave us fresh state). Any later SUBSCRIBED is a *reconnect* after
            // the socket dropped — pull the truth to catch up on missed changes.
            if (status === "SUBSCRIBED") {
              if (subscribedOnce) resyncScene();
              else subscribedOnce = true;
            }
          });

        // Presence — who is online at this table right now.
        const me = load.userId || "anon-" + Math.random().toString(36).slice(2);
        presence = supabase.channel("presence-" + load.sceneId, {
          config: { presence: { key: me } },
        });
        presence
          .on("presence", { event: "sync" }, () => {
            if (presence) setOnline(Object.keys(presence.presenceState()));
          })
          .subscribe(async (status) => {
            if (status === "SUBSCRIBED" && presence)
              await presence.track({ at: new Date().toISOString() });
          });

        // Ephemeral map pings (broadcast, not persisted).
        ping = supabase
          .channel("ping-" + load.sceneId)
          .on("broadcast", { event: "ping" }, ({ payload }) => showPing(payload as Ping))
          .subscribe();
        setPingChannel(ping);
      } catch (e: any) {
        console.error(e);
        showToast("Load failed: " + (e?.message || "did you run the latest schema SQL?"));
        localStorage.removeItem(LS_KEY);
        resetScene();
        setCampaignId(null);
      }
    })();

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      if (channel) supabase.removeChannel(channel);
      if (presence) supabase.removeChannel(presence);
      if (ping) supabase.removeChannel(ping);
      setPingChannel(null);
    };
  }, [
    session,
    campaignId,
    liveSceneId,
    loadScene,
    applyRemoteToken,
    applyRemoteTokenDelete,
    applyRemoteMessage,
    applyRemoteAnno,
    applyRemoteAnnoDelete,
    applyRemoteWall,
    applyRemoteWallDelete,
    applyRemoteLight,
    applyRemoteLightDelete,
    applyRemoteScene,
    showToast,
    showPing,
    resetScene,
    setOnline,
    resyncScene,
  ]);

  if (!authChecked) return <Splash text="Loading…" />;
  if (!session) return <Auth />;
  if (!campaignId) return <Lobby onEnter={enterCampaign} />;
  if (!ready) return <Splash text="Loading your table…" />;

  // Default window placements (used only when nothing is stored). Computed from
  // the viewport so the first-run layout mirrors the old docked one.
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const RW = 340;
  // Leave room on the left for the icon dock (~58px).
  const leftDefault = { x: 64, y: 8, w: 304, h: Math.max(360, vh - 120) };
  const initDefault = { x: Math.max(372, vw - RW - 8), y: 8, w: RW, h: 320 };
  const chatDefault = { x: Math.max(372, vw - RW - 8), y: 344, w: RW, h: Math.max(280, vh - 444) };
  const closeBtn = (id: PanelId) => (
    <button onClick={() => togglePanel(id)} title="Hide panel" className="text-inksoft hover:text-ink text-xs px-1 leading-none">✕</button>
  );

  return (
    <>
      {isMobile ? (
        <MobileShell onLeave={leaveCampaign} />
      ) : (
        <div className="h-screen flex flex-col overflow-hidden bg-bg">
          <div className="p-2.5 pb-0">
            <TopBar onLeave={leaveCampaign} onResetLayout={resetLayout} />
          </div>

          {/* Full-bleed map with floating, draggable/resizable panels on top. */}
          <div className="flex-1 relative m-2.5 min-h-0">
            <div className="absolute inset-0">
              <MapBoard />
            </div>

            <LeftDock open={panelOpen} onTogglePanel={togglePanel} />

            {panelOpen.left && (
              <FloatingWindow key={`left-${layoutKey}`} id="left" title="TOKENS & CHARACTER" defaultRect={leftDefault} minW={250} minH={260} headerRight={closeBtn("left")}>
                <LeftPanel />
              </FloatingWindow>
            )}
            {panelOpen.init && (
              <FloatingWindow key={`init-${layoutKey}`} id="init" title="INITIATIVE" defaultRect={initDefault} minW={250} minH={120} headerRight={closeBtn("init")}>
                <InitiativeTracker />
              </FloatingWindow>
            )}
            {panelOpen.chat && (
              <FloatingWindow key={`chat-${layoutKey}`} id="chat" title="CHAT & DICE" defaultRect={chatDefault} minW={260} minH={220} headerRight={closeBtn("chat")}>
                <ChatPanel />
              </FloatingWindow>
            )}
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed left-1/2 bottom-8 -translate-x-1/2 bg-maroon text-[#f7e9d5] px-4 py-2.5 rounded-lg font-cinzel text-[13px] shadow-soft z-[200] pointer-events-none">
          {toast}
        </div>
      )}

      <CharacterSheet />
      {journalOpen && <Journal onClose={() => setJournalOpen(false)} />}
      {chronicleOpen && <Chronicle onClose={() => setChronicleOpen(false)} />}
      {npcLibraryOpen && <NpcLibrary onClose={() => setNpcLibraryOpen(false)} />}
      {asiPendingId && <AsiPicker tokenId={asiPendingId} />}
      {jukeboxOpen && <Jukebox onClose={() => setJukeboxOpen(false)} />}
      {bestiaryOpen && <Bestiary onClose={() => setBestiaryOpen(false)} />}
      {encounterOpen && <EncounterBuilder onClose={() => setEncounterOpen(false)} />}
      {spellbookOpen && <SpellCompendium onClose={() => setSpellbookOpen(false)} />}
      <AudioEngine />
      <Dice3D />
    </>
  );
}
