import { useEffect, useState } from "react";
import { useStore } from "../store";
import { useLang } from "../hooks/useLang";
import {
  ABILITY_KEYS,
  ABILITY_NAME,
  abilityMod,
  EFFECT_PRESETS,
  passiveScore,
  sheetMods,
  SKILLS,
  STATUSES,
} from "../types";
import type { ActiveEffect, AdvMode, SheetAttack } from "../types";
import { effectiveAC } from "../utils/effects";
import { CLASS_LIST, hitDieSize, XP_FOR_LEVEL } from "../data/srd";
import GameIcon from "./GameIcon";
import SheetEditor from "./SheetEditor";

const sgn = (n: number) => (n >= 0 ? "+" : "") + n;
const fmt = (n: number) => n.toLocaleString();

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-panel2 border border-borderc rounded-lg p-2.5">
      <div className="text-[10px] tracking-wider text-muted uppercase mb-1.5">{title}</div>
      {children}
    </div>
  );
}

function Chips({ items, empty }: { items: string[]; empty?: string }) {
  if (!items.length) return <div className="text-[11px] text-muted italic">{empty ?? "—"}</div>;
  return (
    <div className="flex flex-wrap gap-1">
      {items.map((x) => (
        <span key={x} className="px-2 py-0.5 rounded-md bg-good/15 border border-good/40 text-good text-[11px] uppercase tracking-wide">
          {x}
        </span>
      ))}
    </div>
  );
}

export default function CharacterSheet() {
  const id = useStore((s) => s.sheetOpenId);
  const c = useStore((s) => s.combatants.find((x) => x.id === id));
  const combatants = useStore((s) => s.combatants);
  const closeSheet = useStore((s) => s.closeSheet);
  const canEdit = useStore((s) => s.canEdit);
  const changeHP = useStore((s) => s.changeHP);
  const rollCheck = useStore((s) => s.rollCheck);
  const rollDeathSave = useStore((s) => s.rollDeathSave);
  const performAttack = useStore((s) => s.performAttack);
  const addEffect = useStore((s) => s.addEffect);
  const removeEffect = useStore((s) => s.removeEffect);
  const updateSheet = useStore((s) => s.updateSheet);
  const levelUp = useStore((s) => s.levelUp);
  const levelDown = useStore((s) => s.levelDown);
  const spendHitDie = useStore((s) => s.spendHitDie);
  const advMode = useStore((s) => s.advMode);
  const setAdv = useStore((s) => s.setAdv);

  const t = useLang();

  const [amt, setAmt] = useState(5);
  const [editing, setEditing] = useState(false);
  const [targetId, setTargetId] = useState("");
  const [addClass, setAddClass] = useState("");

  const EMPTY_CUSTOM = {
    name: "", rounds: "10", perm: false,
    ac: 0, attack: 0, damage: 0, save: 0, check: 0,
    attackDice: "", saveDice: "", damageDice: "", checkDice: "",
    attackAdv: null as AdvMode, saveAdv: null as AdvMode, incoming: null as AdvMode,
    grantConditions: [] as string[],
  };
  const [customOpen, setCustomOpen] = useState(false);
  const [custom, setCustom] = useState(EMPTY_CUSTOM);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !editing && closeSheet();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editing, closeSheet]);

  if (!id || !c) return null;

  const sheet = c.sheet;
  const editable = canEdit(c.id);
  const mods = sheetMods(sheet);
  const eac = effectiveAC(c);
  const hpPct = Math.max(0, Math.min(100, Math.round((c.hp / Math.max(1, c.max)) * 100)));

  const targets = combatants.filter((x) => x.id !== c.id);
  const target = targets.find((t) => t.id === targetId) || targets[0];

  // Equipped weapons (inventory) + sheet attacks become favorite quick-actions.
  const invAttacks: SheetAttack[] = (sheet?.inventory ?? [])
    .filter((it) => it.kind === "weapon" && it.equipped && it.dmg)
    .map((it) => ({
      id: "eq-" + it.id,
      name: it.name,
      ability: it.ability ?? "str",
      proficient: true,
      dmg: it.dmg!,
      dmgType: it.dmgType ?? "",
      addAbilityToDmg: true,
      range: it.range,
    }));
  const attacks = [...(sheet?.attacks ?? []), ...invAttacks];

  const lvl = sheet?.level ?? 1;
  const prevXp = XP_FOR_LEVEL[lvl] ?? 0;
  const nextXp = XP_FOR_LEVEL[Math.min(20, lvl + 1)] ?? prevXp;
  const xp = sheet?.xp ?? prevXp;
  const xpPct = nextXp > prevXp ? Math.max(0, Math.min(100, Math.round(((xp - prevXp) / (nextXp - prevXp)) * 100))) : 100;

  const maxHd = lvl;
  const hdUsed = Math.min(maxHd, sheet?.hdUsed ?? 0);
  const hdLeft = maxHd - hdUsed;
  const spendHd = (delta: number) =>
    sheet && updateSheet(c.id, { ...sheet, hdUsed: Math.max(0, Math.min(maxHd, hdUsed + delta)) });

  const senses = sheet?.senses ?? {};
  const sensesList = [
    senses.darkvision ? `Darkvision ${senses.darkvision}` : "",
    senses.blindsight ? `Blindsight ${senses.blindsight}` : "",
    senses.tremorsense ? `Tremorsense ${senses.tremorsense}` : "",
    senses.truesight ? `Truesight ${senses.truesight}` : "",
  ].filter(Boolean);

  const HexStat = ({ label, value }: { label: string; value: string }) => (
    <div className="flex-1 text-center bg-panel border border-borderc rounded-lg py-1.5">
      <div className="font-cinzel text-[18px] font-semibold text-ink leading-none">{value}</div>
      <div className="text-[9px] tracking-wider text-muted uppercase mt-1">{label}</div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-[300] bg-black/50 overflow-y-auto" onClick={closeSheet}>
      <div className="min-h-full flex items-start justify-center p-4">
        <div
          className="w-[960px] max-w-full bg-panel3 border border-borderc rounded-2xl shadow-soft overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* ---- Banner header ---- */}
          <div className="relative bg-gradient-to-r from-maroondk to-maroon text-[#f3e0c8] px-5 py-4">
            <div className="flex items-start gap-4">
              <div className="flex-1 min-w-0">
                <div className="font-cinzel text-[28px] font-bold leading-none truncate">{c.name}</div>
                <div className="text-[12px] uppercase tracking-widest text-[#e7c9a8] mt-1">
                  {sheet?.className || c.race || t("sheet.adventurer")} {sheet ? lvl : ""}
                </div>
              </div>
              {/* AC shield */}
              <div className="relative w-[58px] h-[58px] grid place-items-center flex-none">
                <div className="absolute inset-0 rounded-full bg-[#2a1410] border-[3px] border-[#e7c9a8]" />
                <div className="relative text-center">
                  <div className="font-cinzel text-[22px] font-bold leading-none">{eac}</div>
                  <div className="text-[7px] tracking-widest text-[#e7c9a8] uppercase">AC</div>
                </div>
              </div>
              <div className="flex gap-1 flex-none">
                {editable && (
                  <button onClick={() => setEditing(true)} title={t("sheet.editSheet")} className="w-8 h-8 rounded-lg bg-black/25 hover:bg-black/40 grid place-items-center">✎</button>
                )}
                <button onClick={closeSheet} title={t("sheet.close")} className="w-8 h-8 rounded-lg bg-black/25 hover:bg-black/40 grid place-items-center">✕</button>
              </div>
            </div>
            {/* XP bar */}
            {sheet && c.player && (
              <div className="mt-3">
                <div className="h-1.5 rounded-full bg-black/30 overflow-hidden">
                  <div className="h-full bg-[#e7a767]" style={{ width: xpPct + "%" }} />
                </div>
                <div className="text-[10px] text-[#e7c9a8] mt-0.5 text-right">{fmt(xp)} / {fmt(nextXp)} XP</div>
              </div>
            )}
          </div>

          {/* ---- Ability score row ---- */}
          <div className="grid grid-cols-6 gap-1.5 px-4 pt-3">
            {ABILITY_KEYS.map((k) => (
              <button
                key={k}
                disabled={!editable}
                onClick={() => rollCheck(c.id, "ability", k)}
                title={editable ? `Roll ${ABILITY_NAME[k]} check` : ABILITY_NAME[k]}
                className="bg-panel border border-borderc rounded-lg py-1.5 text-center enabled:hover:bg-orangerow enabled:hover:border-maroon disabled:cursor-default"
              >
                <div className="text-[9px] tracking-wider text-muted uppercase">{k}</div>
                <div className="font-cinzel text-[17px] font-bold text-maroon leading-tight">{sgn(mods[k] || 0)}</div>
                <div className="text-[11px] text-inksoft">{sheet ? sheet.abilities[k] : 10}</div>
              </button>
            ))}
          </div>

          {!sheet ? (
            <div className="p-6 text-center">
              <div className="text-inksoft text-[13px] mb-3">{t("sheet.noSheet")}</div>
              {editable && (
                <button onClick={() => setEditing(true)} className="px-4 py-2 rounded-lg bg-maroon text-[#f7e9d5] font-cinzel text-sm hover:bg-maroondk">
                  {t("sheet.setupSheet")}
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-[280px_1fr_300px] gap-3 p-4">
              {/* ===== LEFT COLUMN ===== */}
              <div className="flex flex-col gap-3">
                {/* portrait */}
                <div
                  className="aspect-square w-full rounded-xl border border-borderc grid place-items-center text-5xl bg-cover bg-center bg-[#241a12]"
                  style={{ backgroundImage: c.img ? `url(${c.img})` : undefined }}
                >
                  {c.img ? "" : <GameIcon emoji={c.emoji} size={84} />}
                </div>

                <div className="flex gap-1.5">
                  <HexStat label={t("sheet.initiative")} value={sgn(mods.dex || 0)} />
                  <HexStat label={t("sheet.speed")} value={String(sheet.speed ?? 30)} />
                  <HexStat label={t("sheet.prof")} value={sgn(sheet.prof)} />
                </div>

                {/* Level row (multiclass) */}
                {c.player && (() => {
                  const classes = sheet.classes?.length
                    ? sheet.classes
                    : sheet.className
                    ? [{ name: sheet.className, level: lvl }]
                    : [];
                  const pick = addClass || classes[0]?.name || CLASS_LIST[0];
                  return (
                    <div className="bg-panel2 border border-borderc rounded-lg px-2.5 py-2 text-[12px]">
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="font-cinzel">{t("sheet.lvl")} {lvl}</span>
                        <span className="text-muted truncate flex-1">
                          {classes.length ? classes.map((cl) => `${cl.name} ${cl.level}`).join(" / ") : "—"}
                        </span>
                      </div>
                      {editable && (
                        <>
                          <div className="flex items-center gap-1.5">
                            <select
                              value={pick}
                              onChange={(e) => setAddClass(e.target.value)}
                              className="flex-1 min-w-0 px-1.5 py-1 rounded-md bg-panel border border-borderc text-[11px] outline-none"
                            >
                              {CLASS_LIST.map((cl) => (
                                <option key={cl} value={cl}>{cl}</option>
                              ))}
                            </select>
                            <button
                              disabled={lvl >= 20}
                              onClick={() => levelUp(c.id, pick)}
                              className="px-2.5 h-7 rounded-md bg-maroon text-[#f7e9d5] font-cinzel text-[11px] hover:bg-maroondk disabled:opacity-40 whitespace-nowrap"
                            >{t("sheet.addLevel")}</button>
                          </div>
                          {classes.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1.5">
                              {classes.map((cl) => (
                                <span key={cl.name} className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-panel border border-borderc text-[11px]">
                                  {cl.name} {cl.level}
                                  <button onClick={() => levelDown(c.id, cl.name)} title={t("sheet.removeLevel")} className="hover:text-bad leading-none">−</button>
                                </span>
                              ))}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  );
                })()}

                {/* HP */}
                <div className="bg-panel2 border border-borderc rounded-lg p-2.5">
                  <div className="flex justify-between text-[10px] tracking-wider text-muted uppercase mb-1">
                    <span>{t("sheet.hitPoints")}</span>
                    <span>{c.hp} / {c.max}{c.tempHp ? ` +${c.tempHp}` : ""}</span>
                  </div>
                  <div className="h-2.5 rounded-md bg-panel border border-borderc overflow-hidden">
                    <div className="h-full bg-[linear-gradient(90deg,#cf5a4d,#e0934a)]" style={{ width: hpPct + "%" }} />
                  </div>
                  <div className="flex items-center gap-1.5 mt-2">
                    <input type="number" value={amt} onChange={(e) => setAmt(Number(e.target.value))} className="w-[48px] p-1 border border-borderc rounded-md text-center bg-panel outline-none text-[12px]" />
                    <button onClick={() => changeHP(c.id, -Math.abs(amt))} className="flex-1 py-1.5 rounded-md font-cinzel text-[11px] text-white bg-bad">{t("sheet.damage")}</button>
                    <button onClick={() => changeHP(c.id, Math.abs(amt))} className="flex-1 py-1.5 rounded-md font-cinzel text-[11px] text-white bg-good">{t("sheet.heal")}</button>
                  </div>
                </div>

                {/* Hit dice */}
                <div className="flex items-center gap-2 bg-panel2 border border-borderc rounded-lg px-2.5 py-1.5 text-[12px]">
                  <span className="text-[10px] tracking-wider text-muted uppercase">{t("sheet.hitDice")}</span>
                  <span className="font-cinzel">{hdLeft} / {maxHd}<span className="text-muted text-[10px]"> d{hitDieSize(sheet.className || "")}</span></span>
                  {editable && (
                    <div className="ml-auto flex gap-1">
                      <button
                        disabled={hdLeft <= 0}
                        onClick={() => spendHitDie(c.id)}
                        title={`Roll 1d${hitDieSize(sheet.className || "")} + CON mod and heal`}
                        className="px-2 py-0.5 rounded-md bg-maroon text-[#f7e9d5] text-[10px] font-cinzel disabled:opacity-40"
                      >
                        {t("sheet.rollHeal")}
                      </button>
                      <button disabled={hdLeft <= 0} onClick={() => spendHd(1)} title={t("sheet.spendHd")} className="w-6 h-6 rounded-md bg-panel border border-borderc disabled:opacity-40">−</button>
                      <button disabled={hdUsed <= 0} onClick={() => spendHd(-1)} title={t("sheet.recoverHd")} className="w-6 h-6 rounded-md bg-panel border border-borderc disabled:opacity-40">+</button>
                    </div>
                  )}
                </div>

                {/* Death saves */}
                {c.hp === 0 && (c.player || c.death || c.dead) && (
                  <div className="bg-panel2 border border-borderc rounded-lg p-2.5">
                    {c.dead ? (
                      <div className="text-bad font-cinzel text-sm text-center">{t("sheet.dead")}</div>
                    ) : (
                      <>
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-[10px] tracking-wider text-muted uppercase">{t("sheet.deathSaves")}</span>
                          <button disabled={!editable} onClick={() => rollDeathSave(c.id)} className="px-2 py-0.5 rounded-md bg-maroon text-[#f7e9d5] font-cinzel text-[11px] disabled:opacity-50">{t("sheet.rollDeath")}</button>
                        </div>
                        <div className="flex items-center gap-4 text-[14px] tracking-widest">
                          <span className="text-good">{"●".repeat(Math.min(3, c.death?.s ?? 0))}{"○".repeat(Math.max(0, 3 - (c.death?.s ?? 0)))}</span>
                          <span className="text-bad">{"✕".repeat(Math.min(3, c.death?.f ?? 0))}{"○".repeat(Math.max(0, 3 - (c.death?.f ?? 0)))}</span>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* Favorites / quick attacks */}
                <Panel title={t("sheet.favorites")}>
                  {attacks.length > 0 && (
                    <div className="flex items-center gap-1 mb-1.5">
                      <select value={target?.id || ""} onChange={(e) => setTargetId(e.target.value)} className="flex-1 min-w-0 px-1.5 py-1 rounded-md bg-panel border border-borderc text-[11px] outline-none">
                        {targets.map((tgt) => <option key={tgt.id} value={tgt.id}>{tgt.name} (AC {tgt.ac})</option>)}
                      </select>
                      <button onClick={() => setAdv(advMode === "adv" ? null : "adv")} className={"px-1.5 py-1 rounded-md text-[10px] font-cinzel border " + (advMode === "adv" ? "bg-good text-white border-good" : "bg-panel border-borderc text-inksoft")}>{t("sheet.adv").toUpperCase()}</button>
                      <button onClick={() => setAdv(advMode === "dis" ? null : "dis")} className={"px-1.5 py-1 rounded-md text-[10px] font-cinzel border " + (advMode === "dis" ? "bg-bad text-white border-bad" : "bg-panel border-borderc text-inksoft")}>{t("sheet.dis").toUpperCase()}</button>
                    </div>
                  )}
                  {attacks.length === 0 && <div className="text-[11px] text-muted italic">{t("sheet.noWeapons")}</div>}
                  {attacks.map((a) => (
                    <button
                      key={a.id}
                      disabled={!editable || !target}
                      onClick={() => target && performAttack(c.id, target.id, a)}
                      className="w-full flex items-center justify-between px-2 py-1.5 mb-1 rounded-md bg-panel border border-borderc text-[12px] hover:bg-orangerow hover:text-[#43240f] disabled:opacity-40"
                    >
                      <span className="font-semibold truncate">⚔️ {a.name}</span>
                      <span className="text-inksoft flex-none ml-1">{sgn((abilityMod(sheet.abilities[a.ability])) + (a.proficient ? sheet.prof : 0))} · {a.dmg}</span>
                    </button>
                  ))}
                  {Object.keys(sheet.slots).length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-1.5">
                      {Object.entries(sheet.slots).sort(([a], [b]) => Number(a) - Number(b)).map(([l, s]) => (
                        <span key={l} className="text-[11px] text-inksoft">L{l}: {Array.from({ length: s.max }, (_, i) => (i < s.max - s.used ? "●" : "○")).join("")}</span>
                      ))}
                    </div>
                  )}
                </Panel>
              </div>

              {/* ===== CENTER COLUMN ===== */}
              <div className="flex flex-col gap-3">
                <Panel title={t("sheet.skills")}>
                  <div className="flex flex-col gap-0.5">
                    {SKILLS.map((sk) => {
                      const exp = (sheet.skillExpertise ?? []).includes(sk.key);
                      const pf = (sheet.skillProf ?? []).includes(sk.key);
                      const m = (mods[sk.ability] || 0) + (exp ? 2 * (mods.prof || 0) : pf ? mods.prof || 0 : 0);
                      return (
                        <button
                          key={sk.key}
                          disabled={!editable}
                          onClick={() => rollCheck(c.id, "skill", sk.key)}
                          title={exp ? t("sheet.expertise") : pf ? t("sheet.proficient") : t("sheet.notProficient")}
                          className="flex items-center gap-2 px-2 py-1 rounded-md text-[12.5px] enabled:hover:bg-orangerow enabled:hover:text-[#43240f] disabled:opacity-70"
                        >
                          <span className={exp || pf ? "text-maroon" : "text-muted"}>{exp ? "◆" : pf ? "●" : "○"}</span>
                          <span className="text-[9px] text-muted uppercase w-7">{sk.ability}</span>
                          <span className="flex-1 text-left">{sk.label}</span>
                          <span className="text-inksoft w-7 text-right">{sgn(m)}</span>
                          <span className="text-muted w-6 text-right text-[11px]" title={t("sheet.passive")}>{passiveScore(m)}</span>
                        </button>
                      );
                    })}
                  </div>
                </Panel>
                <Panel title={t("sheet.tools")}>
                  <Chips items={sheet.toolProf ?? []} empty={t("sheet.noToolProf")} />
                </Panel>
              </div>

              {/* ===== RIGHT COLUMN ===== */}
              <div className="flex flex-col gap-3">
                <Panel title={t("sheet.savingThrows")}>
                  <div className="grid grid-cols-2 gap-1.5">
                    {ABILITY_KEYS.map((k) => {
                      const pf = (sheet.saveProf ?? []).includes(k);
                      const m = (mods[k] || 0) + (pf ? mods.prof || 0 : 0);
                      return (
                        <button
                          key={k}
                          disabled={!editable}
                          onClick={() => rollCheck(c.id, "save", k)}
                          className="flex items-center justify-center gap-1 bg-panel border border-borderc rounded-md py-1 text-[12px] enabled:hover:bg-orangerow enabled:hover:border-maroon disabled:opacity-60"
                        >
                          <span className={pf ? "text-maroon" : "text-muted"}>{pf ? "●" : "○"}</span>
                          <span className="uppercase">{k}</span>
                          <span className="text-inksoft">{sgn(m)}</span>
                        </button>
                      );
                    })}
                  </div>
                </Panel>

                {/* Active effects */}
                <Panel title={t("sheet.effects")}>
                  {editable && (
                    <div className="flex gap-1.5 mb-1.5">
                      <select
                        value=""
                        onChange={(e) => { const p = EFFECT_PRESETS.find((x) => x.name === e.target.value); if (p) addEffect(c.id, p); }}
                        className="flex-1 text-[11px] px-1.5 py-1 rounded-md bg-panel border border-borderc outline-none"
                      >
                        <option value="">{t("sheet.addPreset")}</option>
                        {EFFECT_PRESETS.map((p) => <option key={p.name} value={p.name}>{p.name}</option>)}
                      </select>
                      <button
                        onClick={() => setCustomOpen((v) => !v)}
                        className="px-2 py-1 rounded-md text-[11px] border border-borderc bg-panel hover:bg-panel2"
                      >{customOpen ? t("sheet.cancel") : t("sheet.custom")}</button>
                    </div>
                  )}

                  {editable && customOpen && (
                    <div className="mb-2 p-2 bg-panel border border-borderc rounded-md text-[11px] space-y-1.5">
                      <div className="flex gap-1.5 items-center">
                        <input
                          placeholder={t("sheet.customEffectName")}
                          value={custom.name}
                          onChange={(e) => setCustom((c) => ({ ...c, name: e.target.value }))}
                          className="flex-1 px-1.5 py-0.5 rounded bg-panel2 border border-borderc outline-none"
                        />
                        <label className="flex items-center gap-1 whitespace-nowrap">
                          <input type="checkbox" checked={custom.perm} onChange={(e) => setCustom((c) => ({ ...c, perm: e.target.checked }))} />
                          <span className="text-muted">{t("sheet.customPerm")}</span>
                        </label>
                        {!custom.perm && (
                          <input
                            type="number" min={1} value={custom.rounds}
                            onChange={(e) => setCustom((c) => ({ ...c, rounds: e.target.value }))}
                            className="w-12 px-1 py-0.5 rounded bg-panel2 border border-borderc outline-none text-center"
                          />
                        )}
                      </div>
                      <div className="grid grid-cols-5 gap-1 text-center">
                        {(["ac", "attack", "damage", "save", "check"] as const).map((k) => (
                          <div key={k} className="flex flex-col gap-0.5">
                            <span className="text-[10px] text-muted uppercase">{k === "attack" ? "Atk" : k === "damage" ? "Dmg" : k === "check" ? "Chk" : k === "save" ? "Sv" : "AC"}</span>
                            <input
                              type="number" value={(custom as Record<string, unknown>)[k] as number}
                              onChange={(e) => setCustom((c) => ({ ...c, [k]: Number(e.target.value) }))}
                              className="px-0.5 py-0.5 rounded bg-panel2 border border-borderc outline-none text-center"
                            />
                          </div>
                        ))}
                      </div>
                      <div className="grid grid-cols-4 gap-1 text-center">
                        {([["attackDice", "Atk+dice"], ["saveDice", "Sv+dice"], ["damageDice", "Dmg+dice"], ["checkDice", "Chk+dice"]] as const).map(([k, label]) => (
                          <div key={k} className="flex flex-col gap-0.5">
                            <span className="text-[10px] text-muted">{label}</span>
                            <input
                              type="text" placeholder="1d4"
                              value={(custom as Record<string, unknown>)[k] as string}
                              onChange={(e) => setCustom((c) => ({ ...c, [k]: e.target.value }))}
                              className="px-0.5 py-0.5 rounded bg-panel2 border border-borderc outline-none text-center"
                            />
                          </div>
                        ))}
                      </div>
                      <div className="grid grid-cols-3 gap-1 text-center">
                        {([["attackAdv", "customAtk"], ["saveAdv", "customSv"], ["incoming", "customIncoming"]] as const).map(([k, labelKey]) => (
                          <div key={k} className="flex flex-col gap-0.5">
                            <span className="text-[10px] text-muted">{t(("sheet." + labelKey) as Parameters<typeof t>[0])}</span>
                            <select
                              value={(custom as Record<string, unknown>)[k] as string ?? ""}
                              onChange={(e) => setCustom((c) => ({ ...c, [k]: (e.target.value || null) as AdvMode }))}
                              className="px-0.5 py-0.5 rounded bg-panel2 border border-borderc outline-none text-[10px]"
                            >
                              <option value="">—</option>
                              <option value="adv">{t("sheet.adv")}</option>
                              <option value="dis">{t("sheet.dis")}</option>
                            </select>
                          </div>
                        ))}
                      </div>
                      <div>
                        <span className="text-[10px] text-muted block mb-0.5">{t("sheet.customGrantCond")}</span>
                        <div className="flex flex-wrap gap-1">
                          {STATUSES.filter((s) => s.key !== "concentrating").map((s) => {
                            const on = custom.grantConditions.includes(s.key);
                            return (
                              <label key={s.key} className={`cursor-pointer px-1.5 py-0.5 rounded text-[10px] border select-none ${on ? "bg-maroon/30 border-maroon/60 text-ink" : "border-borderc text-muted"}`}>
                                <input type="checkbox" className="sr-only" checked={on}
                                  onChange={(e) => setCustom((c) => ({
                                    ...c,
                                    grantConditions: e.target.checked
                                      ? [...c.grantConditions, s.key]
                                      : c.grantConditions.filter((k) => k !== s.key),
                                  }))} />
                                {s.emoji} {s.label}
                              </label>
                            );
                          })}
                        </div>
                      </div>
                      <button
                        disabled={!custom.name}
                        onClick={() => {
                          const eff: Omit<ActiveEffect, "id"> = {
                            name: custom.name,
                            rounds: custom.perm ? null : Math.max(1, Number(custom.rounds) || 10),
                            ...(custom.ac ? { ac: custom.ac } : {}),
                            ...(custom.attack ? { attack: custom.attack } : {}),
                            ...(custom.damage ? { damage: custom.damage } : {}),
                            ...(custom.save ? { save: custom.save } : {}),
                            ...(custom.check ? { check: custom.check } : {}),
                            ...(custom.attackDice ? { attackDice: custom.attackDice } : {}),
                            ...(custom.saveDice ? { saveDice: custom.saveDice } : {}),
                            ...(custom.damageDice ? { damageDice: custom.damageDice } : {}),
                            ...(custom.checkDice ? { checkDice: custom.checkDice } : {}),
                            ...(custom.attackAdv ? { attackAdv: custom.attackAdv } : {}),
                            ...(custom.saveAdv ? { saveAdv: custom.saveAdv } : {}),
                            ...(custom.incoming ? { incoming: custom.incoming } : {}),
                            ...(custom.grantConditions.length ? { grantConditions: custom.grantConditions } : {}),
                          };
                          addEffect(c.id, eff);
                          setCustomOpen(false);
                          setCustom(EMPTY_CUSTOM);
                        }}
                        className="w-full py-0.5 rounded text-[11px] bg-maroon/80 hover:bg-maroon text-white/90 disabled:opacity-40"
                      >{t("sheet.applyCustom")}</button>
                    </div>
                  )}

                  {(c.effects ?? []).length === 0 ? (
                    <div className="text-[11px] text-muted italic">{t("sheet.noEffects")}</div>
                  ) : (
                    <div className="flex flex-wrap gap-1">
                      {(c.effects ?? []).map((e) => {
                        const dice = [
                          e.attackDice && `atk+${e.attackDice}`,
                          e.saveDice && `sv+${e.saveDice}`,
                          e.damageDice && `dmg+${e.damageDice}`,
                          e.checkDice && `chk+${e.checkDice}`,
                        ].filter(Boolean).join(" ");
                        const label = `${e.name}${dice ? ` (${dice})` : ""}${e.rounds != null ? ` ${e.rounds}r` : ""}`;
                        return (
                          <span key={e.id} className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-orangerow text-[#43240f] text-[11px]">
                            {label}
                            {editable && <button onClick={() => removeEffect(c.id, e.id)} className="hover:text-bad leading-none">×</button>}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </Panel>

                <Panel title={t("sheet.details")}>
                  <div className="grid grid-cols-2 gap-y-1 gap-x-2 text-[11.5px]">
                    <span className="text-muted">{t("sheet.race")}</span><span className="text-right">{c.race || "—"}</span>
                    <span className="text-muted">{t("sheet.type")}</span><span className="text-right">{c.player ? t("sheet.typePlayer") : t("sheet.typeNpc")}</span>
                    <span className="text-muted">{t("sheet.speed")}</span><span className="text-right">{sheet.speed ?? 30} ft</span>
                  </div>
                </Panel>

                <Panel title={t("sheet.senses")}><Chips items={sensesList} empty={t("sheet.normalVision")} /></Panel>
                <Panel title={t("sheet.resistances")}><Chips items={sheet.resistances ?? []} /></Panel>
                <Panel title={t("sheet.immunities")}><Chips items={[...(sheet.immunities ?? []), ...(sheet.conditionImmunities ?? [])]} /></Panel>
                <Panel title={t("sheet.armorWeapons")}><Chips items={[...(sheet.armorProf ?? []), ...(sheet.weaponProf ?? [])]} empty={t("sheet.noProficiency")} /></Panel>
                <Panel title={t("sheet.languages")}><Chips items={sheet.languages ?? []} empty={t("sheet.noProficiency")} /></Panel>
              </div>
            </div>
          )}
        </div>
      </div>

      {editing && <SheetEditor tokenId={c.id} onClose={() => setEditing(false)} />}
    </div>
  );
}
