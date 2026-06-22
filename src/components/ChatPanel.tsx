import { useEffect, useRef, useState } from "react";
import { useStore } from "../store";
import { useLang } from "../hooks/useLang";
import type { Channel, RollMeta, SpellEffectMeta } from "../types";
import DiceRoller from "./DiceRoller";
import MacroTablesManager from "./MacroTablesManager";
import GameIcon from "./GameIcon";
import { loadMacros, loadTables, saveMacros, saveTables, type Macro, type RollTable } from "../lib/macros";

// Channel display labels keyed to Channel type values
const CHANNELS: Channel[] = ["Scene", "Private", "General"];
const CHAN_KEYS = {
  Scene: "chat.scene",
  Private: "chat.private",
  General: "chat.general",
} as const;

function SpellEffectCard({ meta }: { meta: SpellEffectMeta }) {
  const combatants = useStore((s) => s.combatants);
  const applySpellEffect = useStore((s) => s.applySpellEffect);
  const t = useLang();
  const [applied, setApplied] = useState<Set<string>>(new Set());
  return (
    <div className="mt-1">
      <div className="text-[11px] font-cinzel text-maroon mb-1.5">
        ✨ {meta.spellName} — {t("chat.apply").toLowerCase()}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {combatants.filter((c) => !c.hidden).map((c) => (
          <button
            key={c.id}
            onClick={() => {
              if (applied.has(c.id)) return;
              applySpellEffect(meta.casterId, meta.effectDef, c.id, meta.concentration);
              setApplied((prev) => new Set([...prev, c.id]));
            }}
            className={
              "px-2 py-1 rounded-md text-[11px] font-cinzel border transition-colors " +
              (applied.has(c.id)
                ? "bg-panel2 border-borderc text-muted cursor-default"
                : "bg-maroon/20 border-maroon/40 text-ink hover:bg-maroon hover:text-[#f7e9d5]")
            }
          >
            {c.emoji} {c.name}
            {applied.has(c.id) && " ✓"}
          </button>
        ))}
      </div>
    </div>
  );
}

function RollCard({ meta }: { meta: RollMeta }) {
  const t = useLang();
  const tone = meta.crit ? "text-good" : meta.fumble ? "text-bad" : "text-ink";
  const accent = meta.crit ? "border-good" : meta.fumble ? "border-bad" : "border-maroon";
  return (
    <div className={"min-w-[168px] border-l-2 pl-2 " + accent}>
      <div className="flex items-center gap-1.5">
        <span className="text-maroon flex-none"><GameIcon iconKey="d20" size={14} color="currentColor" /></span>
        <span className="font-cinzel text-[12px] text-maroon flex-1 truncate">{meta.title}</span>
        {meta.adv && (
          <span
            className={
              "text-[9px] font-cinzel px-1.5 rounded-full flex-none " +
              (meta.adv === "adv" ? "bg-good/20 text-good" : "bg-bad/20 text-bad")
            }
          >
            {meta.adv === "adv" ? t("chat.adv") : t("chat.dis")}
          </span>
        )}
      </div>
      <div className="flex items-center gap-2 mt-1">
        <span className={"font-cinzel text-[24px] font-bold leading-none " + tone}>{meta.total}</span>
        <div className="flex items-center gap-1">
          {meta.rolls.map((r, i) => (
            <span
              key={i}
              title={r === meta.kept ? "kept" : "dropped"}
              className={
                "inline-grid place-items-center w-[18px] h-[18px] rounded border text-[10px] font-cinzel " +
                (r === meta.kept
                  ? (meta.crit ? "bg-good text-white border-good" : meta.fumble ? "bg-bad text-white border-bad" : "bg-maroon text-[#f7e9d5] border-maroon")
                  : "bg-panel2 text-muted border-borderc line-through opacity-60")
              }
            >
              {r}
            </span>
          ))}
          {meta.mod !== 0 && <span className="text-[11px] text-inksoft">{meta.mod >= 0 ? "+" : ""}{meta.mod}</span>}
        </div>
      </div>
      {meta.detail && <div className="text-[10px] text-muted mt-0.5">{meta.detail}</div>}
      {meta.crit && <div className="text-[10px] text-good font-cinzel mt-0.5">{t("chat.crit")}</div>}
      {meta.fumble && <div className="text-[10px] text-bad font-cinzel mt-0.5">{t("chat.fumble")}</div>}
    </div>
  );
}

function ChipText({ text }: { text: string }) {
  const parts = text.split(/(\{[^}]+\})/g);
  return (
    <>
      {parts.map((p, i) =>
        /^\{[^}]+\}$/.test(p) ? (
          <span
            key={i}
            className="bg-chip text-[#5a3410] font-semibold rounded px-1.5 font-cinzel text-xs"
          >
            {p.slice(1, -1)}
          </span>
        ) : (
          <span key={i}>{p}</span>
        )
      )}
    </>
  );
}

export default function ChatPanel() {
  const messages = useStore((s) => s.messages);
  const channel = useStore((s) => s.channel);
  const setChannel = useStore((s) => s.setChannel);
  const combatants = useStore((s) => s.combatants);
  const isGm = useStore((s) => s.isGm);
  const appliedIds = useStore((s) => s.appliedIds);
  const applyProposal = useStore((s) => s.applyProposal);
  const send = useStore((s) => s.send);
  const userId = useStore((s) => s.userId);
  const names = useStore((s) => s.names);
  const dmTarget = useStore((s) => s.dmTarget);
  const setDmTarget = useStore((s) => s.setDmTarget);
  const logRef = useRef<HTMLDivElement>(null);
  const t = useLang();

  const dmPlayers = Array.from(
    new Map(
      combatants
        .filter((c) => c.player && c.owner && c.owner !== userId)
        .map((c) => [c.owner as string, names[c.owner as string] || c.name]),
    ).entries(),
  ).map(([uid, label]) => ({ uid, label }));
  const nameFor = (uid?: string) => (uid ? names[uid] || "player" : "player");

  const [macros, setMacrosState] = useState<Macro[]>(() => loadMacros(userId));
  const [tables, setTablesState] = useState<RollTable[]>(() => loadTables(userId));
  const [showManager, setShowManager] = useState(false);
  useEffect(() => {
    setMacrosState(loadMacros(userId));
    setTablesState(loadTables(userId));
  }, [userId]);
  const setMacros = (m: Macro[]) => {
    setMacrosState(m);
    saveMacros(userId, m);
  };
  const setTables = (tbl: RollTable[]) => {
    setTablesState(tbl);
    saveTables(userId, tbl);
  };

  const visible = messages.filter((m) => m.chan === channel);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [visible.length, channel]);

  return (
    <div className="flex flex-col min-h-0 flex-1">
      <div className="flex gap-1.5 px-2 pt-2">
        {CHANNELS.map((c) => (
          <div
            key={c}
            onClick={() => setChannel(c)}
            className={
              "px-3.5 py-1.5 rounded-t-lg font-cinzel text-xs border border-borderc border-b-0 cursor-pointer " +
              (c === channel ? "bg-orangerow text-[#43240f] font-semibold" : "bg-panel2 text-inksoft")
            }
          >
            {t(CHAN_KEYS[c])}
          </div>
        ))}
      </div>

      <div ref={logRef} className="flex-1 overflow-auto p-2.5 flex flex-col gap-2.5">
        {visible.map((m, i) => {
          if (m.sys)
            return (
              <div key={i} className="text-center text-muted text-xs italic">
                ✨ {m.text}
              </div>
            );
          const c = combatants.find((x) => x.name === m.who);
          return (
            <div key={i} className={"flex gap-2 items-start " + (m.mine ? "flex-row-reverse" : "")}>
              <div
                className="w-[26px] h-[26px] rounded-full grid place-items-center text-sm flex-shrink-0 border border-borderc bg-cover bg-center"
                style={{
                  background: c?.img ? undefined : c?.color || "#ccc",
                  backgroundImage: c?.img ? `url(${c.img})` : undefined,
                }}
              >
                {c?.img ? "" : m.emoji || "❔"}
              </div>
              <div>
                <div className="text-[11px] text-muted mb-0.5">
                  {m.who}
                  {m.chan === "Private" && (
                    <span className="text-maroon ml-1">🔒 {m.mine ? t("chat.to") + " " + nameFor(m.to) : t("chat.whisper")}</span>
                  )}
                </div>
                <div
                  className={
                    "rounded-[10px] px-2.5 py-1.5 text-[13px] leading-snug max-w-[85%] border " +
                    (m.mine ? "bg-maroon/15 border-maroon/40" : "bg-panel2 border-borderc")
                  }
                >
                  {m.meta?.type === "roll" ? <RollCard meta={m.meta} /> : <ChipText text={m.text} />}
                  {m.meta?.type === "spell_effect" && <SpellEffectCard meta={m.meta} />}
                  {m.meta?.type === "hp" && isGm && (
                    <button
                      onClick={() => applyProposal(m)}
                      disabled={!!m.id && appliedIds.includes(m.id)}
                      className={
                        "block mt-1.5 px-2.5 py-1 rounded-md font-cinzel text-[11px] " +
                        (m.id && appliedIds.includes(m.id)
                          ? "bg-panel2 text-muted border border-borderc cursor-default"
                          : "bg-maroon text-[#f7e9d5] hover:bg-maroondk")
                      }
                    >
                      {m.id && appliedIds.includes(m.id) ? t("chat.applied") : t("chat.apply")}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-1 px-2 pt-1.5 overflow-x-auto">
        {macros.map((m) => (
          <button
            key={m.id}
            onClick={() => send(m.text)}
            title={m.text}
            className="flex-shrink-0 px-2 py-1 rounded-md bg-panel2 border border-borderc font-cinzel text-[10.5px] text-inksoft hover:bg-orangerow hover:text-[#43240f]"
          >
            {m.label}
          </button>
        ))}
        <button
          onClick={() => setShowManager(true)}
          title="Macros & rollable tables"
          className="flex-shrink-0 ml-auto px-2 py-1 rounded-md bg-panel2 border border-borderc text-[11px] text-inksoft hover:bg-orangerow hover:text-[#43240f]"
        >
          🎲 ⚙
        </button>
      </div>

      {channel === "Private" && (
        <div className="px-2 pt-1.5">
          <select
            value={dmTarget}
            onChange={(e) => setDmTarget(e.target.value)}
            className="w-full px-2 py-1.5 rounded-md bg-panel2 border border-borderc text-[12px] outline-none"
          >
            <option value="">{t("chat.whisperTo")}</option>
            {dmPlayers.map((p) => (
              <option key={p.uid} value={p.uid}>{p.label}</option>
            ))}
          </select>
          {dmPlayers.length === 0 && (
            <div className="text-[11px] text-muted italic mt-1">{t("chat.noPlayers")}</div>
          )}
        </div>
      )}

      <DiceRoller />

      {showManager && (
        <MacroTablesManager
          macros={macros}
          tables={tables}
          setMacros={setMacros}
          setTables={setTables}
          onClose={() => setShowManager(false)}
        />
      )}
    </div>
  );
}
