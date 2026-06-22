import { useRef, useState } from "react";
import { useStore } from "../store";
import { supabase } from "../lib/supabase";
import { uploadAsset } from "../lib/storage";
import { parseUvtt } from "../lib/uvtt";
import CharacterCard from "./CharacterCard";
import CharacterBuilder from "./CharacterBuilder";
import RegionPanel from "./RegionPanel";
import { THEMES } from "../lib/theme";
import { useLang } from "../hooks/useLang";
import GameIcon from "./GameIcon";

export default function LeftPanel() {
  const selectedId = useStore((s) => s.selectedId);
  const combatants = useStore((s) => s.combatants);
  const isGm = useStore((s) => s.isGm);
  const select = useStore((s) => s.select);
  const openSheet = useStore((s) => s.openSheet);
  const setSceneMap = useStore((s) => s.setSceneMap);
  const importMap = useStore((s) => s.importMap);
  const addToken = useStore((s) => s.addToken);
  const showToast = useStore((s) => s.showToast);
  const gridVisible = useStore((s) => s.gridVisible);
  const toggleGrid = useStore((s) => s.toggleGrid);
  const hudEnabled = useStore((s) => s.hudEnabled);
  const setHudEnabled = useStore((s) => s.setHudEnabled);
  const sceneName =
    useStore((s) => s.scenes.find((sc) => sc.id === s.sceneId)?.name) || "Main Scene";
  const mapInput = useRef<HTMLInputElement>(null);
  const tokInput = useRef<HTMLInputElement>(null);
  const uvttInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const [showBuilder, setShowBuilder] = useState(false);
  const theme = useStore((s) => s.theme);
  const setTheme = useStore((s) => s.setTheme);
  const [tab, setTab] = useState<"tokens" | "regions" | "settings">("tokens");
  const t = useLang();

  const handleMap = async (f: File) => {
    setBusy(true);
    try {
      setSceneMap(await uploadAsset(f));
    } catch (e: any) {
      showToast(t("toast.uploadFailed") + (e?.message || "check storage setup"));
    } finally {
      setBusy(false);
    }
  };

  // Universal VTT import: map image + walls + doors + lights + grid in one go.
  const handleUvtt = async (f: File) => {
    setBusy(true);
    try {
      const r = parseUvtt(JSON.parse(await f.text()));
      const mapUrl = r.imageFile ? await uploadAsset(r.imageFile) : null;
      importMap({ mapUrl, gridSize: r.gridSize, walls: r.walls, lights: r.lights });
    } catch (e: any) {
      showToast(t("toast.importFailed") + (e?.message || "not a valid .uvtt file"));
    } finally {
      setBusy(false);
    }
  };

  const handleToken = async (f: File) => {
    setBusy(true);
    try {
      const url = await uploadAsset(f);
      const name = prompt(t("panel.tokenNamePrompt"), t("panel.tokenNameDefault")) || t("panel.tokenNameDefault");
      addToken(name, url);
    } catch (e: any) {
      showToast(t("toast.uploadFailed") + (e?.message || "check storage setup"));
    } finally {
      setBusy(false);
    }
  };

  const Tab = ({ id, label }: { id: "tokens" | "regions" | "settings"; label: string }) => (
    <button
      onClick={() => setTab(id)}
      className={
        "px-3 py-1.5 rounded-t-lg font-cinzel text-[12.5px] border border-borderc border-b-0 " +
        (tab === id ? "bg-orangerow text-[#43240f] font-semibold" : "bg-panel2 text-inksoft")
      }
    >
      {label}
    </button>
  );

  return (
    <div className="h-full w-full flex flex-col min-h-0">
      <div className="flex gap-1.5 px-2.5 pt-2.5">
        <Tab id="tokens" label={t("panel.tab.tokens")} />
        <Tab id="regions" label={t("panel.tab.regions")} />
        <Tab id="settings" label={t("panel.tab.settings")} />
      </div>

      {tab === "tokens" ? (
        <>
          <div className="flex items-center gap-2 mx-2.5 my-2 px-2.5 py-1.5 bg-panel2 border border-borderc rounded-lg">
            <span>🔍</span>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("panel.search")}
              className="flex-1 bg-transparent outline-none text-[13px]"
            />
          </div>

          <div className="mx-2.5 mb-1.5">
            <button
              onClick={() => setShowBuilder(true)}
              className="w-full py-2 rounded-lg bg-maroon text-[#f7e9d5] hover:bg-maroondk font-cinzel text-[12px] flex items-center justify-center gap-1.5"
            >
              {t("panel.createChar")}
            </button>
          </div>

          {isGm && (
            <div className="flex gap-1.5 mx-2.5 mb-1.5">
              <button
                onClick={() => mapInput.current?.click()}
                disabled={busy}
                className="flex-1 py-2 rounded-lg bg-panel2 border border-borderc font-cinzel text-[11px] text-inksoft hover:bg-orangerow hover:text-[#43240f] flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {busy ? "…" : t("panel.uploadMap")}
              </button>
              <button
                onClick={() => tokInput.current?.click()}
                disabled={busy}
                className="flex-1 py-2 rounded-lg bg-panel2 border border-borderc font-cinzel text-[11px] text-inksoft hover:bg-orangerow hover:text-[#43240f] flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {t("panel.addToken")}
              </button>
              <input ref={mapInput} type="file" accept="image/*,video/webm,video/mp4" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) handleMap(f); e.target.value = ""; }} />
              <input ref={tokInput} type="file" accept="image/*,video/webm,video/mp4" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) handleToken(f); e.target.value = ""; }} />
            </div>
          )}

          {isGm && (
            <div className="mx-2.5 mb-1.5">
              <button
                onClick={() => uvttInput.current?.click()}
                disabled={busy}
                title="Import a Universal VTT file (Dungeondraft, Dungeon Alchemist, etc.) — brings the map image with walls, doors, lights and grid"
                className="w-full py-2 rounded-lg bg-panel2 border border-borderc font-cinzel text-[11px] text-inksoft hover:bg-orangerow hover:text-[#43240f] flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {busy ? "…" : t("panel.importVtt")}
              </button>
              <input
                ref={uvttInput}
                type="file"
                accept=".uvtt,.dd2vtt,.df2vtt,application/json"
                hidden
                onChange={(e) => { const f = e.target.files?.[0]; if (f) handleUvtt(f); e.target.value = ""; }}
              />
            </div>
          )}


          <div className="overflow-auto px-2 pb-2 flex-1">
            <div className="text-[10px] tracking-wider text-muted uppercase px-2.5 pt-1 pb-1">
              {t("panel.sceneTokens")}
            </div>
            {(() => {
              const list = combatants.filter(
                (c) => !q.trim() || c.name.toLowerCase().includes(q.trim().toLowerCase())
              );
              if (combatants.length === 0)
                return (
                  <div className="px-2.5 py-3 text-[12px] text-muted italic leading-relaxed">
                    {t("panel.noTokens")}{isGm ? t("panel.noTokensGm") : ""}.
                  </div>
                );
              if (list.length === 0)
                return <div className="px-2.5 py-2 text-[12px] text-muted italic">{t("panel.noMatches")}</div>;
              return list.map((c) => (
                <div
                  key={c.id}
                  onClick={() => select(c.id)}
                  onDoubleClick={() => openSheet(c.id)}
                  title={t("panel.dblClickHint")}
                  className={
                    "flex items-center gap-2 px-2.5 py-1.5 rounded-lg select-none cursor-pointer " +
                    (c.id === selectedId ? "bg-orangerow text-[#43240f] font-semibold" : "hover:bg-panel2")
                  }
                >
                  <span
                    className="w-6 h-6 rounded-full grid place-items-center text-[13px] flex-shrink-0 border border-borderc bg-cover bg-center"
                    style={{ background: c.img ? undefined : c.color, backgroundImage: c.img ? `url(${c.img})` : undefined }}
                  >
                    {c.img ? "" : <GameIcon emoji={c.emoji} size={15} color="#2a1c14" />}
                  </span>
                  <span className="flex-1 truncate text-[13.5px]">{c.name}</span>
                  {c.hidden && <span title={t("panel.hiddenBadge")} className="text-[11px]">🙈</span>}
                  {c.player && <span className="text-[9px] text-muted font-cinzel">PC</span>}
                </div>
              ));
            })()}
          </div>

          <CharacterCard />
        </>
      ) : tab === "regions" ? (
        <div className="flex-1 overflow-auto">
          <RegionPanel />
        </div>
      ) : (
        <div className="flex-1 overflow-auto p-3.5">
          <div className="font-cinzel text-maroon text-lg font-semibold mb-3">{t("settings.title")}</div>

          <div className="bg-panel2 border border-borderc rounded-lg p-3 mb-3">
            <div className="flex justify-between text-[13px] mb-1.5">
              <span className="text-muted">{t("settings.scene")}</span>
              <span className="font-cinzel">{sceneName}</span>
            </div>
            <div className="flex justify-between text-[13px]">
              <span className="text-muted">{t("settings.role")}</span>
              <span className={"font-cinzel " + (isGm ? "text-maroon" : "text-inksoft")}>{isGm ? t("settings.gameMaster") : t("settings.player")}</span>
            </div>
          </div>

          <div className="bg-panel2 border border-borderc rounded-lg p-3 mb-3">
            <div className="text-[10px] tracking-wider text-muted uppercase mb-2">{t("settings.theme")}</div>
            <div className="grid grid-cols-2 gap-1.5">
              {THEMES.map((th) => (
                <button
                  key={th.id}
                  onClick={() => setTheme(th.id)}
                  className={
                    "px-2 py-1.5 rounded-md text-[12px] font-cinzel border text-left " +
                    (theme === th.id
                      ? "bg-maroon text-[#f7e9d5] border-maroon"
                      : "bg-panel border-borderc text-inksoft hover:bg-orangerow hover:text-[#43240f]")
                  }
                >
                  {th.label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between bg-panel2 border border-borderc rounded-lg p-3 mb-3 cursor-pointer">
            <span className="text-[13px]">{t("settings.showGrid")}</span>
            <button
              onClick={toggleGrid}
              className={"w-11 h-6 rounded-full relative transition " + (gridVisible ? "bg-good" : "bg-borderc")}
            >
              <span className={"absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all " + (gridVisible ? "left-[22px]" : "left-0.5")} />
            </button>
          </label>

          <label className="flex items-center justify-between bg-panel2 border border-borderc rounded-lg p-3 mb-3 cursor-pointer">
            <span className="text-[13px]">{t("settings.tokenHud")} <span className="text-muted text-[11px]">{t("settings.tokenHudSub")}</span></span>
            <button
              onClick={() => setHudEnabled(!hudEnabled)}
              className={"w-11 h-6 rounded-full relative transition " + (hudEnabled ? "bg-good" : "bg-borderc")}
            >
              <span className={"absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all " + (hudEnabled ? "left-[22px]" : "left-0.5")} />
            </button>
          </label>

          <p className="text-[12px] text-muted leading-relaxed mb-3">{t("settings.toolbarHint")}</p>

          <button
            onClick={() => supabase.auth.signOut()}
            className="w-full py-2 rounded-lg bg-panel2 border border-borderc font-cinzel text-[12px] text-inksoft hover:bg-maroon hover:text-[#f7e9d5]"
          >
            {t("settings.signOut")}
          </button>

          <div className="text-center text-[11px] text-muted mt-4 font-cinzel">OnlyRPG · v0.6</div>
          <div className="text-center text-[10px] text-muted mt-1">
            {t("settings.attribution")}{" "}
            <a href="https://game-icons.net" target="_blank" rel="noreferrer" className="underline hover:text-inksoft">
              game-icons.net
            </a>{" "}
            (CC BY 3.0)
          </div>
        </div>
      )}

      {showBuilder && <CharacterBuilder onClose={() => setShowBuilder(false)} />}
    </div>
  );
}
