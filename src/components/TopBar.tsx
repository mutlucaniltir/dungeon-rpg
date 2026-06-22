import { supabase } from "../lib/supabase";
import { useStore } from "../store";
import { useLang } from "../hooks/useLang";
import SceneSwitcher from "./SceneSwitcher";
import GameIcon from "./GameIcon";
import Logo from "./Logo";

interface Props {
  onLeave: () => void;
  onResetLayout: () => void;
}

export default function TopBar({ onLeave, onResetLayout }: Props) {
  const isGm = useStore((s) => s.isGm);
  const campaignName = useStore((s) => s.campaignName);
  const joinCode = useStore((s) => s.joinCode);
  const combatants = useStore((s) => s.combatants);
  const showToast = useStore((s) => s.showToast);
  const onlineIds = useStore((s) => s.onlineIds);
  const names = useStore((s) => s.names);
  const userId = useStore((s) => s.userId);
  const journalCount = useStore((s) => s.journal.length);
  const nowPlaying = useStore((s) => s.nowPlaying);
  const audioEnabled = useStore((s) => s.audioEnabled);
  const setJournalOpen = useStore((s) => s.setJournalOpen);
  const setJukeboxOpen = useStore((s) => s.setJukeboxOpen);
  const lang = useStore((s) => s.lang);
  const setLang = useStore((s) => s.setLang);
  const t = useLang();

  const audioActive = !!(nowPlaying.music || nowPlaying.ambient);
  const needsEnable = audioActive && !audioEnabled;

  const party = combatants.filter((c) => c.player).slice(0, 5);

  const copyCode = async () => {
    if (!joinCode) return;
    try {
      await navigator.clipboard.writeText(joinCode);
      showToast(t("toast.codeCopied"));
    } catch {
      showToast(t("toast.codeShow") + joinCode);
    }
  };

  return (
    <div className="flex items-center gap-5 bg-panel border border-borderc rounded-xl px-4 py-2 shadow-soft">
      <div className="flex items-center gap-2.5 font-cinzel font-bold text-[19px] tracking-wide">
        <Logo size={32} />
        ONLYRPG
      </div>
      <div className="flex items-center gap-2 font-cinzel text-[12.5px] tracking-wide text-inksoft">
        <button onClick={onLeave} className="hover:text-ink" title={t("nav.title.tables")}>
          {t("nav.tables")}
        </button>
        <span className="text-muted">›</span>
        <span className="uppercase truncate max-w-[200px] inline-block align-bottom" title={campaignName}>
          {campaignName || "—"}
        </span>
        <span className="text-muted">›</span>
        <SceneSwitcher />
      </div>
      <div className="flex gap-1 items-center">
        {party.map((p) => {
          const online = !!p.owner && onlineIds.includes(p.owner);
          return (
            <span key={p.id} className="relative" title={p.name + (online ? " (online)" : "")}>
              <span
                className="w-[30px] h-[30px] rounded-full grid place-items-center text-[15px] border-2 border-panel ring-1 ring-borderc bg-cover bg-center"
                style={{
                  background: p.img ? undefined : p.color,
                  backgroundImage: p.img ? `url(${p.img})` : undefined,
                }}
              >
                {p.img ? "" : <GameIcon emoji={p.emoji || "🧑"} size={18} />}
              </span>
              {online && (
                <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-good border-2 border-panel" />
              )}
            </span>
          );
        })}
        {onlineIds.length > 0 && (
          <span
            className="ml-1.5 font-cinzel text-[11px] text-inksoft"
            title={"Online: " + onlineIds.map((id) => names[id] || "Guest").join(", ")}
          >
            {onlineIds.length} {t("nav.online")}
          </span>
        )}
      </div>
      <div className="flex-1" />

      <button
        onClick={() => setLang(lang === "en" ? "tr" : "en")}
        title={t("nav.title.lang")}
        className="font-cinzel text-[11px] px-2.5 py-1 rounded-md border border-borderc bg-panel2 text-inksoft hover:bg-orangerow hover:text-[#43240f] tracking-widest"
      >
        {t("nav.lang")}
      </button>

      <button
        onClick={onResetLayout}
        title={t("nav.title.layout")}
        className="font-cinzel text-[11px] px-2.5 py-1 rounded-md border border-borderc bg-panel2 text-inksoft hover:bg-orangerow hover:text-[#43240f]"
      >
        {t("nav.layout")}
      </button>

      <button
        onClick={() => setJukeboxOpen(true)}
        title={needsEnable ? t("nav.title.jukeboxEnable") : t("nav.title.jukebox")}
        className={
          "font-cinzel text-[11px] px-2.5 py-1 rounded-md border flex items-center gap-1.5 " +
          (needsEnable
            ? "bg-maroon text-[#f7e9d5] border-maroon animate-pulse"
            : "border-borderc bg-panel2 text-inksoft hover:bg-orangerow hover:text-[#43240f]")
        }
      >
        {needsEnable ? t("nav.enable") : audioActive ? "🎵 ♪" : "🎵"}
      </button>

      <button
        onClick={() => setJournalOpen(true)}
        title={t("nav.title.journal")}
        className="font-cinzel text-[11px] px-2.5 py-1 rounded-md border border-borderc bg-panel2 text-inksoft hover:bg-orangerow hover:text-[#43240f] flex items-center gap-1.5"
      >
        {t("nav.journal")}
        {journalCount > 0 && (
          <span className="bg-maroon text-[#f7e9d5] rounded-full px-1.5 text-[10px] leading-tight">
            {journalCount}
          </span>
        )}
      </button>

      {isGm && joinCode && (
        <button
          onClick={copyCode}
          title={t("nav.title.joinCode")}
          className="font-cinzel text-[11px] px-2.5 py-1 rounded-md border border-borderc bg-panel2 text-inksoft hover:bg-orangerow hover:text-[#43240f] tracking-widest font-mono"
        >
          CODE: {joinCode} ⧉
        </button>
      )}

      <span
        className={
          "font-cinzel text-[11px] px-2.5 py-1 rounded-md border " +
          (isGm
            ? "bg-maroon text-[#f7e9d5] border-maroon"
            : "bg-panel2 text-inksoft border-borderc")
        }
        title={isGm ? t("nav.title.gm") : t("nav.title.player")}
      >
        {isGm ? t("nav.gm") : t("nav.player")}
      </span>
      {userId && names[userId] && (
        <span className="font-cinzel text-[11px] text-inksoft hidden sm:inline" title="Signed in as">
          {names[userId]}
        </span>
      )}
      <button
        onClick={() => supabase.auth.signOut()}
        title={t("nav.title.signOut")}
        className="flex items-center gap-2 font-cinzel text-xs tracking-wide text-inksoft hover:text-ink"
      >
        {t("nav.signOut")}
        <span className="w-[30px] h-[30px] rounded-full bg-panel2 border border-borderc grid place-items-center text-inksoft text-sm">
          🗡️
        </span>
      </button>
    </div>
  );
}
