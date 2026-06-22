import { useEffect, useMemo, useState } from "react";
import { loadSpells, type SrdSpell } from "../data/srd";
import { useLang } from "../hooks/useLang";

interface Props {
  onClose: () => void;
}

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const LEVELS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

const ordinal = (n: number) => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

function Scaling({
  title,
  table,
  unit,
}: {
  title: string;
  table: Record<string, string>;
  unit: "slot" | "char";
}) {
  const rows = Object.entries(table).sort(([a], [b]) => Number(a) - Number(b));
  if (rows.length === 0) return null;
  return (
    <div className="mt-3">
      <div className="text-[10px] tracking-wider text-muted uppercase mb-1">{title}</div>
      <div className="flex flex-wrap gap-1">
        {rows.map(([lvl, dice]) => (
          <span key={lvl} className="inline-flex items-baseline gap-1 px-2 py-0.5 rounded-md bg-panel2 border border-borderc text-[12px]">
            <span className="text-[9px] text-muted uppercase">{unit === "char" ? `Lv ${lvl}` : ordinal(Number(lvl))}</span>
            <span className="font-cinzel">{dice.replace(/\s*\+\s*MOD/i, " + mod")}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

export default function SpellCompendium({ onClose }: Props) {
  const t = useLang();
  const [all, setAll] = useState<SrdSpell[] | null>(null);
  const [query, setQuery] = useState("");
  const [lvl, setLvl] = useState<number | null>(null);
  const [selId, setSelId] = useState<string | null>(null);

  useEffect(() => {
    loadSpells().then((s) => {
      const sorted = [...s].sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
      setAll(sorted);
      setSelId(sorted[0]?.id ?? null);
    });
  }, []);

  const list = useMemo(() => {
    if (!all) return [];
    const q = query.trim().toLowerCase();
    return all.filter(
      (sp) =>
        (lvl === null || sp.level === lvl) &&
        (!q ||
          sp.name.toLowerCase().includes(q) ||
          sp.school.toLowerCase().includes(q) ||
          sp.classes.some((c) => c.toLowerCase().includes(q))),
    );
  }, [all, query, lvl]);

  const sel = all?.find((sp) => sp.id === selId) || null;

  const levelLabel = (n: number) => n === 0 ? t("spell.cantrip") : t("spell.level", { n: String(n) });

  return (
    <div className="fixed inset-0 z-[300] bg-black/50 grid place-items-center p-4" onClick={onClose}>
      <div
        className="w-[820px] max-w-full h-[560px] max-h-[90vh] bg-panel border border-borderc rounded-2xl shadow-soft flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-borderc">
          <div className="font-cinzel text-maroon text-lg font-semibold flex items-center gap-2">✨ {t("spell.title")}</div>
          <button onClick={onClose} className="text-inksoft hover:text-ink text-sm px-2">✕</button>
        </div>

        <div className="flex-1 flex min-h-0">
          {/* List */}
          <div className="w-[300px] border-r border-borderc flex flex-col min-h-0">
            <div className="p-2.5 flex flex-col gap-2">
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("spell.search")}
                className="w-full px-2.5 py-1.5 rounded-md bg-panel2 border border-borderc text-[12.5px] outline-none"
              />
              <div className="flex flex-wrap gap-1">
                <button
                  onClick={() => setLvl(null)}
                  className={"px-2 py-0.5 rounded-md text-[11px] font-cinzel border " + (lvl === null ? "bg-maroon text-[#f7e9d5] border-maroon" : "bg-panel2 border-borderc text-inksoft")}
                >
                  {t("spell.all")}
                </button>
                {LEVELS.map((n) => (
                  <button
                    key={n}
                    onClick={() => setLvl(n)}
                    title={levelLabel(n)}
                    className={"w-6 py-0.5 rounded-md text-[11px] font-cinzel border " + (lvl === n ? "bg-maroon text-[#f7e9d5] border-maroon" : "bg-panel2 border-borderc text-inksoft")}
                  >
                    {n === 0 ? "C" : n}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex-1 overflow-auto px-2 pb-2">
              {!all ? (
                <div className="text-inksoft text-[13px] italic p-2">{t("spell.loading")}</div>
              ) : list.length === 0 ? (
                <div className="text-inksoft text-[13px] italic p-2">{t("spell.noMatches")}</div>
              ) : (
                list.map((sp) => (
                  <button
                    key={sp.id}
                    onClick={() => setSelId(sp.id)}
                    className={
                      "w-full text-left px-2.5 py-1.5 rounded-lg mb-0.5 flex items-center gap-2 " +
                      (sp.id === selId ? "bg-orangerow text-[#43240f]" : "hover:bg-panel2")
                    }
                  >
                    <span className="font-cinzel text-[13px] flex-1 truncate">{sp.name}</span>
                    {sp.concentration && <span title="Concentration" className="text-[9px] text-muted">C</span>}
                    {sp.ritual && <span title={t("spell.ritualLabel")} className="text-[9px] text-muted">R</span>}
                    <span className="text-[10px] text-muted">
                      {sp.level === 0 ? t("spell.cantripLabel") : t("spell.lvlLabel", { n: String(sp.level) })}
                    </span>
                  </button>
                ))
              )}
            </div>
            {all && <div className="px-2.5 py-1.5 border-t border-borderc text-[10.5px] text-muted">{t("spell.count", { count: String(all.length) })}</div>}
          </div>

          {/* Detail */}
          <div className="flex-1 min-h-0 overflow-auto p-4">
            {sel ? (
              <>
                <h2 className="font-cinzel text-xl text-ink">{sel.name}</h2>
                <div className="text-[12px] text-muted italic">
                  {sel.level === 0
                    ? `${cap(sel.school)} ${t("spell.cantripLabel")}`
                    : `${levelLabel(sel.level)} · ${cap(sel.school)}`}
                  {sel.ritual ? ` · ${t("spell.ritualLabel")}` : ""}
                </div>

                <div className="grid grid-cols-2 gap-x-4 gap-y-1 mt-3 text-[12.5px]">
                  <span><b className="text-muted">{t("spell.castingTime")}</b> {sel.time}</span>
                  <span><b className="text-muted">{t("spell.range")}</b> {sel.range}</span>
                  <span><b className="text-muted">{t("spell.components")}</b> {sel.components}</span>
                  <span><b className="text-muted">{t("spell.duration")}</b> {sel.concentration ? `${t("spell.conc")} ` : ""}{sel.duration}</span>
                  {sel.aoe && <span><b className="text-muted">{t("spell.area")}</b> {sel.aoe}</span>}
                </div>
                {sel.material && <div className="text-[11px] text-muted mt-1">{t("spell.material")} {sel.material}</div>}

                {(sel.attack || sel.save || sel.dmg?.type) && (
                  <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-[12.5px] bg-panel2 border border-borderc rounded-lg p-2.5">
                    {sel.attack && <span><b className="text-muted">{t("spell.attack")}</b> {cap(sel.attack)} {t("spell.spellAttack")}</span>}
                    {sel.save && <span><b className="text-muted">{t("spell.save")}</b> {sel.save.toUpperCase()}{sel.saveSuccess ? ` (${sel.saveSuccess} ${t("spell.onSuccess")})` : ""}</span>}
                    {sel.dmg?.type && <span><b className="text-muted">{t("spell.dmgType")}</b> {sel.dmg.type}</span>}
                  </div>
                )}

                {sel.dmg?.atSlot && <Scaling title={t("spell.dmgBySlot")} table={sel.dmg.atSlot} unit="slot" />}
                {sel.dmg?.atChar && <Scaling title={t("spell.dmgByChar")} table={sel.dmg.atChar} unit="char" />}
                {sel.heal && <Scaling title={t("spell.healBySlot")} table={sel.heal} unit="slot" />}

                <p className="text-[13px] text-ink leading-relaxed mt-3 whitespace-pre-wrap">{sel.desc}</p>

                {sel.higher && (
                  <p className="text-[12.5px] text-inksoft leading-relaxed mt-2 whitespace-pre-wrap">
                    <b className="text-maroon font-cinzel">{t("spell.atHigher")}</b> {sel.higher}
                  </p>
                )}

                <div className="text-[11px] text-muted mt-4 border-t border-borderc pt-2">
                  <b>{t("spell.classes")}</b> {sel.classes.length ? sel.classes.join(", ") : "—"}
                </div>
              </>
            ) : (
              <div className="h-full grid place-items-center text-muted text-[13px] font-cinzel">{t("spell.select")}</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
