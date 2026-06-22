import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { useStore } from "../store";
import MapBoard from "./MapBoard";
import ChatPanel from "./ChatPanel";
import InitiativeTracker from "./InitiativeTracker";
import CharacterCard from "./CharacterCard";
import CharacterBuilder from "./CharacterBuilder";
import Journal from "./Journal";
import Jukebox from "./Jukebox";

type Tab = "map" | "sheet" | "chat" | "turns";

interface Props {
  onLeave: () => void;
}

// Touch-friendly player shell for phones / small tablets: a full-screen map and
// a bottom tab bar swapping between Map, Sheet, Chat and Turns.
export default function MobileShell({ onLeave }: Props) {
  const isGm = useStore((s) => s.isGm);
  const sceneName = useStore((s) => s.scenes.find((x) => x.id === s.sceneId)?.name) || "Scene";
  const myCharacter = useStore((s) => s.myCharacter);
  const selectedId = useStore((s) => s.selectedId);
  const select = useStore((s) => s.select);
  const onlineIds = useStore((s) => s.onlineIds);
  const nowPlaying = useStore((s) => s.nowPlaying);
  const audioEnabled = useStore((s) => s.audioEnabled);

  const [tab, setTab] = useState<Tab>("map");
  const [showJournal, setShowJournal] = useState(false);
  const [showJukebox, setShowJukebox] = useState(false);
  const [showBuilder, setShowBuilder] = useState(false);

  const mine = myCharacter();

  // On the Sheet tab, focus the player's own character.
  useEffect(() => {
    if (tab === "sheet" && mine && selectedId !== mine.id) select(mine.id);
  }, [tab, mine, selectedId, select]);

  const audioActive = !!(nowPlaying.music || nowPlaying.ambient);
  const needsEnable = audioActive && !audioEnabled;

  const TabBtn = ({ id, icon, label }: { id: Tab; icon: string; label: string }) => (
    <button
      onClick={() => setTab(id)}
      className={
        "flex-1 flex flex-col items-center gap-0.5 py-2 font-cinzel text-[10px] " +
        (tab === id ? "text-maroon" : "text-inksoft")
      }
    >
      <span className="text-lg leading-none">{icon}</span>
      {label}
    </button>
  );

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-bg">
      {/* compact header */}
      <div className="flex items-center gap-2 px-3 py-2 bg-panel border-b border-borderc flex-shrink-0">
        <button onClick={onLeave} title="Your tables" className="font-cinzel text-[12px] text-inksoft">‹</button>
        <span className="font-cinzel text-[13px] truncate flex-1 uppercase tracking-wide">{sceneName}</span>
        {onlineIds.length > 0 && <span className="text-[10px] text-muted">{onlineIds.length}🟢</span>}
        <span className={"font-cinzel text-[10px] px-1.5 py-0.5 rounded " + (isGm ? "bg-maroon text-[#f7e9d5]" : "bg-panel2 text-inksoft")}>
          {isGm ? "GM" : "PLAYER"}
        </span>
        <button
          onClick={() => setShowJukebox(true)}
          className={"text-[15px] " + (needsEnable ? "animate-pulse" : "")}
          title="Audio"
        >
          {needsEnable ? "🔇" : "🎵"}
        </button>
        <button onClick={() => setShowJournal(true)} className="text-[15px]" title="Journal">📜</button>
        <button onClick={() => supabase.auth.signOut()} className="text-[15px]" title="Sign out">🚪</button>
      </div>

      {/* content */}
      <div className="flex-1 min-h-0 relative">
        {/* Map stays mounted (keeps zoom/pan + realtime); other tabs overlay it. */}
        <div className={"absolute inset-0 " + (tab === "map" ? "" : "hidden")}>
          <MapBoard mobile />
        </div>

        {tab === "sheet" && (
          <div className="absolute inset-0 overflow-auto bg-panel">
            {mine || selectedId ? (
              <CharacterCard full />
            ) : (
              <div className="p-6 text-center text-inksoft">
                <p className="mb-3 text-sm">You don't have a character yet.</p>
                <button
                  onClick={() => setShowBuilder(true)}
                  className="px-4 py-2 rounded-lg bg-maroon text-[#f7e9d5] font-cinzel text-sm"
                >
                  🧙 Create Character
                </button>
              </div>
            )}
          </div>
        )}

        {tab === "chat" && (
          <div className="absolute inset-0 flex flex-col bg-panel">
            <ChatPanel />
          </div>
        )}

        {tab === "turns" && (
          <div className="absolute inset-0 flex flex-col bg-panel">
            <InitiativeTracker />
          </div>
        )}
      </div>

      {/* bottom tab bar */}
      <div className="flex items-stretch border-t border-borderc bg-panel flex-shrink-0">
        <TabBtn id="map" icon="🗺️" label="Map" />
        <TabBtn id="sheet" icon="🧙" label="Sheet" />
        <TabBtn id="chat" icon="💬" label="Chat" />
        <TabBtn id="turns" icon="⚔️" label="Turns" />
      </div>

      {showJournal && <Journal onClose={() => setShowJournal(false)} />}
      {showJukebox && <Jukebox onClose={() => setShowJukebox(false)} />}
      {showBuilder && <CharacterBuilder onClose={() => setShowBuilder(false)} />}
    </div>
  );
}
