import { useEffect, useMemo, useState } from "react";
import { useStore } from "../store";
import { abilityMod, ABILITY_KEYS } from "../types";
import { crValue, loadMonsters, type SrdMonster, type StatText } from "../data/srd";
import { useLang } from "../hooks/useLang";
import GameIcon from "./GameIcon";

interface Props {
  onClose: () => void;
}

const sgn = (n: number) => (n >= 0 ? "+" + n : String(n));

function StatList({ title, items }: { title: string; items?: StatText[] }) {
  if (!items || items.length === 0) return null;
  return (
    <div className="mt-3">
      <div className="text-[10px] tracking-wider text-maroon uppercase border-b border-borderc mb-1 pb-0.5 font-cinzel">{title}</div>
      {items.map((it, i) => (
        <div key={i} className="text-[12px] mb-1 leading-snug">
          <span className="font-semibold">{it.name}.</span>{" "}
          <span className="text-inksoft">{it.desc}</span>
        </div>
      ))}
    </div>
  );
}

export default function Bestiary({ onClose }: Props) {
  const t = useLang();
  const spawnMonster = useStore((s) => s.spawnMonster);
  const [all, setAll] = useState<SrdMonster[] | null>(null);
  const [query, setQuery] = useState("");
  const [selId, setSelId] = useState<string | null>(null);
  const [spawned, setSpawned] = useState(0);

  useEffect(() => {
    loadMonsters().then((m) => {
      setAll(m);
      setSelId(m[0]?.id ?? null);
    });
  }, []);

  const list = useMemo(() => {
    if (!all) return [];
    const q = query.trim().toLowerCase();
    return all
      .filter((m) => !q || m.name.toLowerCase().includes(q) || m.type.toLowerCase().includes(q))
      .sort((a, b) => crValue(a.cr) - crValue(b.cr) || a.name.localeCompare(b.name));
  }, [all, query]);

  const sel = all?.find((m) => m.id === selId) || null;

  const spawn = (m: SrdMonster) => {
    spawnMonster(m);
    setSpawned((n) => n + 1);
  };

  return (
    <div className="fixed inset-0 z-[300] bg-black/50 grid place-items-center p-4" onClick={onClose}>
      <div
        className="w-[820px] max-w-full h-[560px] max-h-[90vh] bg-panel border border-borderc rounded-2xl shadow-soft flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-borderc">
          <div className="font-cinzel text-maroon text-lg font-semibold flex items-center gap-2">
            📖 {t("bestiary.title")}
          </div>
          <div className="flex items-center gap-3">
            {spawned > 0 && (
              <span className="text-[11px] text-inksoft font-cinzel">{t("bestiary.spawned", { count: String(spawned) })}</span>
            )}
            <button onClick={onClose} className="text-inksoft hover:text-ink text-sm px-2">✕</button>
          </div>
        </div>

        <div className="flex-1 flex min-h-0">
          {/* List */}
          <div className="w-[280px] border-r border-borderc flex flex-col min-h-0">
            <div className="p-2.5">
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("bestiary.search")}
                className="w-full px-2.5 py-1.5 rounded-md bg-panel2 border border-borderc text-[12.5px] outline-none"
              />
            </div>
            <div className="flex-1 overflow-auto px-2 pb-2">
              {!all ? (
                <div className="text-inksoft text-[13px] italic p-2">{t("bestiary.loading")}</div>
              ) : list.length === 0 ? (
                <div className="text-inksoft text-[13px] italic p-2">{t("bestiary.noMatches")}</div>
              ) : (
                list.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setSelId(m.id)}
                    onDoubleClick={() => spawn(m)}
                    title={t("bestiary.dblClick")}
                    className={
                      "w-full text-left px-2.5 py-1.5 rounded-lg mb-0.5 flex items-center gap-2 " +
                      (m.id === selId ? "bg-orangerow text-[#43240f]" : "hover:bg-panel2")
                    }
                  >
                    <GameIcon emoji={m.emoji} size={18} />
                    <span className="font-cinzel text-[13px] flex-1 truncate">{m.name}</span>
                    <span className="text-[10px] text-muted">CR {m.cr}</span>
                  </button>
                ))
              )}
            </div>
            {all && all.length < 100 && (
              <div className="px-2.5 py-2 border-t border-borderc text-[10.5px] text-muted leading-snug">
                {t("bestiary.curatedNote", { count: String(all.length) })}
              </div>
            )}
          </div>

          {/* Statblock */}
          <div className="flex-1 min-h-0 overflow-auto p-4">
            {sel ? (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-cinzel text-xl text-ink flex items-center gap-2">
                      <GameIcon emoji={sel.emoji} size={24} /> {sel.name}
                    </h2>
                    <div className="text-[12px] text-muted italic">
                      {sel.size} {sel.type} · CR {sel.cr}
                      {sel.xp ? ` (${sel.xp} XP)` : ""}
                    </div>
                  </div>
                  <button
                    onClick={() => spawn(sel)}
                    className="px-3.5 py-2 rounded-lg bg-maroon text-[#f7e9d5] hover:bg-maroondk font-cinzel text-[12px] flex-shrink-0"
                  >
                    {t("bestiary.spawnBtn")}
                  </button>
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-[13px]">
                  <span><b>AC</b> {sel.ac}{sel.acNote ? ` (${sel.acNote})` : ""}</span>
                  <span><b>HP</b> {sel.hp}{sel.hitDice ? ` (${sel.hitDice})` : ""}</span>
                  {sel.speed && <span><b>{t("bestiary.speed")}</b> {sel.speed}</span>}
                  <span><b>{t("bestiary.prof")}</b> +{sel.prof}</span>
                </div>

                <div className="grid grid-cols-6 gap-1.5 mt-3">
                  {ABILITY_KEYS.map((k) => (
                    <div key={k} className="bg-panel2 border border-borderc rounded-lg text-center py-1.5">
                      <div className="text-[9px] uppercase text-muted">{k}</div>
                      <div className="font-cinzel text-[15px] font-semibold">{sel.scores[k]}</div>
                      <div className="text-[10px] text-inksoft">{sgn(abilityMod(sel.scores[k]))}</div>
                    </div>
                  ))}
                </div>

                <div className="mt-3 text-[12px] text-inksoft flex flex-col gap-0.5">
                  {sel.saves && sel.saves.length > 0 && (
                    <div><b className="text-muted">{t("bestiary.saves")}</b> {sel.saves.map((s) => `${s.ability.toUpperCase()} ${sgn(s.bonus)}`).join(", ")}</div>
                  )}
                  {sel.skills && sel.skills.length > 0 && (
                    <div><b className="text-muted">{t("bestiary.skills")}</b> {sel.skills.map((s) => `${s.name} ${sgn(s.bonus)}`).join(", ")}</div>
                  )}
                  {sel.vulnerabilities && <div><b className="text-muted">{t("bestiary.vulns")}</b> {sel.vulnerabilities}</div>}
                  {sel.resistances && <div><b className="text-muted">{t("bestiary.resistances")}</b> {sel.resistances}</div>}
                  {sel.immunities && <div><b className="text-muted">{t("bestiary.dmgImmunities")}</b> {sel.immunities}</div>}
                  {sel.conditionImmunities && <div><b className="text-muted">{t("bestiary.condImmunities")}</b> {sel.conditionImmunities}</div>}
                  {sel.senses && <div><b className="text-muted">{t("bestiary.senses")}</b> {sel.senses}</div>}
                  {sel.languages && <div><b className="text-muted">{t("bestiary.languages")}</b> {sel.languages}</div>}
                </div>

                <StatList title={t("bestiary.traits")} items={sel.traits} />
                <StatList title={t("bestiary.actions")} items={sel.actions} />
                <StatList title={t("bestiary.legendary")} items={sel.legendary} />
                <StatList title={t("bestiary.reactions")} items={sel.reactions} />

                {sel.attacks.length > 0 && (
                  <>
                    <div className="text-[10px] tracking-wider text-muted uppercase mt-4 mb-1">{t("bestiary.tokenAttacks")}</div>
                    {sel.attacks.map((a, i) => {
                      const toHit = abilityMod(sel.scores[a.ability]) + sel.prof;
                      const dmgBonus = abilityMod(sel.scores[a.ability]);
                      return (
                        <div key={i} className="flex items-center justify-between bg-panel2 border border-borderc rounded-lg px-2.5 py-1.5 mb-1 text-[12.5px]">
                          <span className="font-semibold">⚔️ {a.name}</span>
                          <span className="text-inksoft">
                            {sgn(toHit)} {t("bestiary.toHit")} · {a.dmg}
                            {dmgBonus ? sgn(dmgBonus) : ""} {a.dmgType}
                            {a.range ? ` · ${a.range}` : ""}
                          </span>
                        </div>
                      );
                    })}
                  </>
                )}

                <p className="text-[11px] text-muted italic mt-4">{t("bestiary.spawnNote")}</p>
              </>
            ) : (
              <div className="h-full grid place-items-center text-muted text-[13px] font-cinzel">
                {t("bestiary.select")}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
