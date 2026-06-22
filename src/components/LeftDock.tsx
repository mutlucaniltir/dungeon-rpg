import { useStore } from "../store";
import { useLang } from "../hooks/useLang";
import GameIcon from "./GameIcon";

export type PanelId = "left" | "init" | "chat";

interface Props {
  open: Record<PanelId, boolean>;
  onTogglePanel: (id: PanelId) => void;
}

// Foundry-style vertical icon dock on the left edge. Each button shows/hides a
// floating panel (or opens a modal), so the map stays uncluttered — toggle a
// panel off when you don't need it instead of dragging it out of the way.
export default function LeftDock({ open, onTogglePanel }: Props) {
  const isGm = useStore((s) => s.isGm);
  const selectedId = useStore((s) => s.selectedId);
  const myCharacter = useStore((s) => s.myCharacter);
  const openSheet = useStore((s) => s.openSheet);
  const closeSheet = useStore((s) => s.closeSheet);
  const sheetOpenId = useStore((s) => s.sheetOpenId);
  const showToast = useStore((s) => s.showToast);
  const journalOpen = useStore((s) => s.journalOpen);
  const jukeboxOpen = useStore((s) => s.jukeboxOpen);
  const setJournalOpen = useStore((s) => s.setJournalOpen);
  const setJukeboxOpen = useStore((s) => s.setJukeboxOpen);
  const chronicleOpen = useStore((s) => s.chronicleOpen);
  const setChronicleOpen = useStore((s) => s.setChronicleOpen);
  const chronicleCount = useStore((s) => s.chronicle.length);
  const npcLibraryOpen = useStore((s) => s.npcLibraryOpen);
  const setNpcLibraryOpen = useStore((s) => s.setNpcLibraryOpen);
  const bestiaryOpen = useStore((s) => s.bestiaryOpen);
  const encounterOpen = useStore((s) => s.encounterOpen);
  const setBestiaryOpen = useStore((s) => s.setBestiaryOpen);
  const setEncounterOpen = useStore((s) => s.setEncounterOpen);
  const spellbookOpen = useStore((s) => s.spellbookOpen);
  const setSpellbookOpen = useStore((s) => s.setSpellbookOpen);
  const journalCount = useStore((s) => s.journal.length);
  const nowPlaying = useStore((s) => s.nowPlaying);

  const t = useLang();
  const audioActive = !!(nowPlaying.music || nowPlaying.ambient);

  const handleSheet = () => {
    const id = selectedId || myCharacter()?.id;
    if (!id) {
      showToast(t("dock.toast.selectToken"));
      return;
    }
    if (sheetOpenId) closeSheet(); // toggle: close if already open
    else openSheet(id);
  };

  const Btn = ({
    icon,
    label,
    active,
    onClick,
    badge,
  }: {
    icon: string;
    label: string;
    active: boolean;
    onClick: () => void;
    badge?: number;
  }) => (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={
        "relative w-10 h-10 rounded-lg grid place-items-center border transition-colors " +
        (active
          ? "bg-maroon text-[#f7e9d5] border-maroon"
          : "bg-panel2 text-inksoft border-borderc hover:bg-orangerow hover:text-[#43240f]")
      }
    >
      <GameIcon iconKey={icon} size={21} color="currentColor" />
      {badge ? (
        <span className="absolute -top-1 -right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-maroon text-[#f7e9d5] text-[9px] leading-[15px] text-center border border-panel">
          {badge}
        </span>
      ) : null}
    </button>
  );

  return (
    <div className="absolute left-2 top-1/2 -translate-y-1/2 z-30 flex flex-col gap-1.5 bg-panel/95 border border-borderc rounded-xl shadow-soft p-1.5">
      <Btn icon="guard" label={t("dock.tokens")} active={open.left} onClick={() => onTogglePanel("left")} />
      <Btn icon="scroll" label={t("dock.sheet")} active={!!sheetOpenId} onClick={handleSheet} />
      <Btn icon="swords" label={t("dock.initiative")} active={open.init} onClick={() => onTogglePanel("init")} />
      <Btn icon="d20" label={t("dock.chat")} active={open.chat} onClick={() => onTogglePanel("chat")} />
      <div className="h-px bg-borderc mx-1 my-0.5" />
      <Btn icon="orb" label={t("dock.spells")} active={spellbookOpen} onClick={() => setSpellbookOpen(!spellbookOpen)} />
      <Btn icon="book" label={t("dock.journal")} active={journalOpen} onClick={() => setJournalOpen(!journalOpen)} badge={journalCount || undefined} />
      <Btn icon="scroll" label={t("dock.chronicle")} active={chronicleOpen} onClick={() => setChronicleOpen(!chronicleOpen)} badge={chronicleCount || undefined} />
      <Btn icon="music" label={t("dock.jukebox")} active={jukeboxOpen || audioActive} onClick={() => setJukeboxOpen(!jukeboxOpen)} />
      {isGm && (
        <>
          <div className="h-px bg-borderc mx-1 my-0.5" />
          <Btn icon="cowled" label={t("dock.npcLib")} active={npcLibraryOpen} onClick={() => setNpcLibraryOpen(!npcLibraryOpen)} />
          <Btn icon="dragon" label={t("dock.bestiary")} active={bestiaryOpen} onClick={() => setBestiaryOpen(!bestiaryOpen)} />
          <Btn icon="skull" label={t("dock.encounter")} active={encounterOpen} onClick={() => setEncounterOpen(!encounterOpen)} />
        </>
      )}
    </div>
  );
}
