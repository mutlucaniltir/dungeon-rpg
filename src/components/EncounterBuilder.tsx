import { useEffect, useMemo, useState } from "react";
import { useStore } from "../store";
import { useLang } from "../hooks/useLang";
import { crValue, loadMonsters, type SrdMonster } from "../data/srd";
import {
  difficulty,
  encounterMultiplier,
  partyThresholds,
  type Difficulty,
} from "../utils/encounter";
import GameIcon from "./GameIcon";

interface Props {
  onClose: () => void;
}

const DIFF_CLASS: Record<Difficulty, string> = {
  Trivial: "bg-panel2 text-muted",
  Easy: "bg-good/20 text-good",
  Medium: "bg-orangerow text-[#43240f]",
  Hard: "bg-maroon text-[#f7e9d5]",
  Deadly: "bg-bad text-white",
};

export default function EncounterBuilder({ onClose }: Props) {
  const t = useLang();
  const combatants = useStore((s) => s.combatants);
  const spawnMonster = useStore((s) => s.spawnMonster);
  const rollInitiativeAll = useStore((s) => s.rollInitiativeAll);
  const showToast = useStore((s) => s.showToast);

  const [all, setAll] = useState<SrdMonster[] | null>(null);
  const [query, setQuery] = useState("");
  const [entries, setEntries] = useState<Record<string, number>>({});
  const [rollInit, setRollInit] = useState(true);

  useEffect(() => { loadMonsters().then(setAll); }, []);

  const byId = (id: string) => all?.find((m) => m.id === id);

  const list = useMemo(() => {
    if (!all) return [];
    const q = query.trim().toLowerCase();
    return all
      .filter((m) => !q || m.name.toLowerCase().includes(q) || m.type.toLowerCase().includes(q))
      .sort((a, b) => crValue(a.cr) - crValue(b.cr) || a.name.localeCompare(b.name));
  }, [all, query]);

  const party = combatants.filter((c) => c.player);
  const partyLevels = party.map((c) => c.sheet?.level ?? 1);
  const thr = partyThresholds(partyLevels);

  const entryList = Object.entries(entries).filter(([, n]) => n > 0);
  const monsterCount = entryList.reduce((s, [, n]) => s + n, 0);
  const rawXp = entryList.reduce((s, [id, n]) => s + (byId(id)?.xp ?? 0) * n, 0);
  const mult = encounterMultiplier(monsterCount);
  const adjXp = Math.round(rawXp * mult);
  const diff = difficulty(adjXp, thr);

  const diffLabel: Record<Difficulty, string> = {
    Trivial: t("encounter.trivial"),
    Easy: t("encounter.easy"),
    Medium: t("encounter.medium"),
    Hard: t("encounter.hard"),
    Deadly: t("encounter.deadly"),
  };

  const add = (id: string) => setEntries((e) => ({ ...e, [id]: (e[id] ?? 0) + 1 }));
  const sub = (id: string) => setEntries((e) => ({ ...e, [id]: Math.max(0, (e[id] ?? 0) - 1) }));

  const deploy = () => {
    for (const [id, n] of entryList) {
      const m = byId(id);
      if (!m) continue;
      for (let i = 0; i < n; i++) spawnMonster(m);
    }
    if (rollInit) rollInitiativeAll();
    showToast(t("encounter.toast", { count: String(monsterCount), init: rollInit ? t("encounter.initSuffix") : "" }));
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[300] bg-black/50 grid place-items-center p-4" onClick={onClose}>
      <div
        className="w-[820px] max-w-full h-[560px] max-h-[90vh] bg-panel border border-borderc rounded-2xl shadow-soft flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-borderc">
          <div className="font-cinzel text-maroon text-lg font-semibold flex items-center gap-2">⚔️ {t("encounter.title")}</div>
          <button onClick={onClose} className="text-inksoft hover:text-ink text-sm px-2">✕</button>
        </div>

        <div className="flex-1 flex min-h-0">
          {/* Monster picker */}
          <div className="w-[300px] border-r border-borderc flex flex-col min-h-0">
            <div className="p-2.5">
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("encounter.search")}
                className="w-full px-2.5 py-1.5 rounded-md bg-panel2 border border-borderc text-[12.5px] outline-none"
              />
            </div>
            <div className="flex-1 overflow-auto px-2 pb-2">
              {!all ? (
                <div className="text-inksoft text-[13px] italic p-2">{t("encounter.loading")}</div>
              ) : (
                list.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => add(m.id)}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg mb-0.5 flex items-center gap-2 hover:bg-panel2"
                  >
                    <GameIcon emoji={m.emoji} size={18} />
                    <span className="font-cinzel text-[13px] flex-1 truncate">{m.name}</span>
                    <span className="text-[10px] text-muted">CR {m.cr}</span>
                    {entries[m.id] > 0 && (
                      <span className="text-[10px] bg-maroon text-[#f7e9d5] rounded-full px-1.5">{entries[m.id]}</span>
                    )}
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Encounter + budget */}
          <div className="flex-1 min-h-0 flex flex-col">
            <div className="flex-1 overflow-auto p-4">
              <div className="text-[10px] tracking-wider text-muted uppercase mb-1">{t("encounter.party")}</div>
              {party.length === 0 ? (
                <div className="text-[12px] text-muted italic mb-3">{t("encounter.noParty")}</div>
              ) : (
                <div className="text-[13px] mb-1">
                  {party.length === 1
                    ? t("encounter.pc", { n: String(party.length), levels: partyLevels.join(", ") })
                    : t("encounter.pcs", { n: String(party.length), levels: partyLevels.join(", ") })}
                </div>
              )}
              <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-inksoft mb-3">
                <span><b className="text-muted">{t("encounter.easy")}</b> {thr.easy}</span>
                <span><b className="text-muted">{t("encounter.medium")}</b> {thr.medium}</span>
                <span><b className="text-muted">{t("encounter.hard")}</b> {thr.hard}</span>
                <span><b className="text-muted">{t("encounter.deadly")}</b> {t("encounter.xpDeadly", { xp: String(thr.deadly) })}</span>
              </div>

              <div className="text-[10px] tracking-wider text-muted uppercase mb-1">{t("encounter.list")}</div>
              {entryList.length === 0 ? (
                <div className="text-[12px] text-muted italic">{t("encounter.noMonsters")}</div>
              ) : (
                entryList.map(([id, n]) => {
                  const m = byId(id);
                  if (!m) return null;
                  return (
                    <div key={id} className="flex items-center gap-2 bg-panel2 border border-borderc rounded-lg px-2.5 py-1.5 mb-1 text-[12.5px]">
                      <GameIcon emoji={m.emoji} size={18} />
                      <span className="flex-1 truncate">{m.name}</span>
                      <span className="text-[11px] text-muted">{m.xp ?? 0} XP</span>
                      <div className="flex items-center gap-0.5">
                        <button onClick={() => sub(id)} className="w-5 h-5 rounded bg-panel border border-borderc text-[11px]">−</button>
                        <span className="w-5 text-center">{n}</span>
                        <button onClick={() => add(id)} className="w-5 h-5 rounded bg-panel border border-borderc text-[11px]">+</button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="border-t border-borderc p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between text-[12px]">
                <span className="text-inksoft">
                  {monsterCount} · {rawXp} XP
                  {mult !== 1 && <span className="text-muted"> ×{mult} = {adjXp}</span>}
                </span>
                <span className={"px-2.5 py-1 rounded-md font-cinzel text-[12px] " + DIFF_CLASS[diff]}>
                  {diffLabel[diff]}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1.5 text-[12px] text-inksoft flex-1">
                  <input type="checkbox" checked={rollInit} onChange={(e) => setRollInit(e.target.checked)} />
                  {t("encounter.rollInit")}
                </label>
                <button
                  onClick={deploy}
                  disabled={monsterCount === 0}
                  className="px-4 py-2 rounded-lg bg-maroon text-[#f7e9d5] hover:bg-maroondk font-cinzel text-[12px] disabled:opacity-50"
                >
                  {monsterCount > 0 ? t("encounter.deployBtn", { count: String(monsterCount) }) : t("encounter.deployBtnEmpty")}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
