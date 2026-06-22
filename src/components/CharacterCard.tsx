import { useEffect, useMemo, useState } from "react";
import { useStore } from "../store";
import { MODS } from "../data/seed";
import { abilityMod, ABILITY_KEYS, ABILITY_NAME, EFFECT_PRESETS, EMPTY_CURRENCY, emptySheet, SKILLS, sheetMods } from "../types";
import { effectiveAC } from "../utils/effects";
import type { InvItem, Sheet, SheetAttack } from "../types";
import {
  armorToInvItem,
  CLASS_LIST,
  gearInvItem,
  loadSpells,
  SRD_ARMOR,
  weaponToInvItem,
  WEAPONS,
  type SrdSpell,
} from "../data/srd";
import SheetEditor from "./SheetEditor";
import GameIcon from "./GameIcon";

const sgn = (n: number) => (n >= 0 ? "+" : "") + n;

export default function CharacterCard({ full = false }: { full?: boolean } = {}) {
  const c = useStore((s) => s.selected());
  const combatants = useStore((s) => s.combatants);
  const changeHP = useStore((s) => s.changeHP);
  const canEdit = useStore((s) => s.canEdit);
  const performAttack = useStore((s) => s.performAttack);
  const castSpell = useStore((s) => s.castSpell);
  const rollCheck = useStore((s) => s.rollCheck);
  const rollDeathSave = useStore((s) => s.rollDeathSave);
  const addEffect = useStore((s) => s.addEffect);
  const removeEffect = useStore((s) => s.removeEffect);
  const updateSheet = useStore((s) => s.updateSheet);
  const levelUp = useStore((s) => s.levelUp);
  const levelDown = useStore((s) => s.levelDown);
  const openSheet = useStore((s) => s.openSheet);
  const advMode = useStore((s) => s.advMode);
  const setAdv = useStore((s) => s.setAdv);

  const [amt, setAmt] = useState(5);
  const [addClass, setAddClass] = useState("");
  const [tab, setTab] = useState<"char" | "actions" | "inv">("char");
  const [targetId, setTargetId] = useState("");
  const [editing, setEditing] = useState(false);
  const [allSpells, setAllSpells] = useState<SrdSpell[] | null>(null);
  const [weaponPick, setWeaponPick] = useState(WEAPONS[0]?.id || "");
  const [armorPick, setArmorPick] = useState(SRD_ARMOR[0]?.id || "");
  const [gearName, setGearName] = useState("");

  const sheet = c?.sheet;

  useEffect(() => {
    if (tab === "actions" && sheet && sheet.spells.length > 0 && !allSpells)
      loadSpells().then(setAllSpells);
  }, [tab, sheet, allSpells]);

  const targets = useMemo(
    () => combatants.filter((x) => x.id !== c?.id),
    [combatants, c?.id]
  );

  const knownSpells = useMemo(() => {
    if (!sheet || !allSpells) return [];
    return allSpells
      .filter((sp) => sheet.spells.includes(sp.id))
      .sort((a, b) => a.level - b.level);
  }, [sheet, allSpells]);

  if (!c) return null;

  const mods = sheet
    ? sheetMods(sheet)
    : ((MODS[c.id] || { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0, prof: 2 }) as unknown as Record<string, number>);
  const pct = Math.max(0, Math.round((c.hp / c.max) * 100));
  const target = targets.find((t) => t.id === targetId) || targets[0];
  const editable = canEdit(c.id);

  // ---------- inventory (A3) ----------
  const patchSheet = (fn: (s: Sheet) => Sheet) => updateSheet(c.id, fn(sheet ?? emptySheet()));
  const inv = sheet?.inventory ?? [];
  const coins = sheet?.currency ?? EMPTY_CURRENCY;
  const totalWeight = inv.reduce((sum, it) => sum + it.qty * (it.weight ?? 0), 0);
  const capacity = (sheet ? sheet.abilities.str : 10) * 15;

  // Equipped weapons become rollable attacks in the Actions tab.
  const invAttacks: SheetAttack[] = inv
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

  const addInvWeapon = () => {
    const w = WEAPONS.find((x) => x.id === weaponPick);
    if (!w) return;
    const dexBetter = (sheet?.abilities.dex ?? 10) > (sheet?.abilities.str ?? 10);
    patchSheet((s) => ({ ...s, inventory: [...(s.inventory ?? []), weaponToInvItem(w, dexBetter)] }));
  };
  const addInvArmor = () => {
    const a = SRD_ARMOR.find((x) => x.id === armorPick);
    if (!a) return;
    patchSheet((s) => ({ ...s, inventory: [...(s.inventory ?? []), armorToInvItem(a)] }));
  };
  const addInvGear = () => {
    if (!gearName.trim()) return;
    patchSheet((s) => ({ ...s, inventory: [...(s.inventory ?? []), gearInvItem(gearName, 1)] }));
    setGearName("");
  };
  const updateItem = (id: string, patch: Partial<InvItem>) =>
    patchSheet((s) => ({
      ...s,
      inventory: (s.inventory ?? []).map((it) => (it.id === id ? { ...it, ...patch } : it)),
    }));
  const removeItem = (id: string) =>
    patchSheet((s) => ({ ...s, inventory: (s.inventory ?? []).filter((it) => it.id !== id) }));
  const setCoin = (k: keyof typeof coins, v: number) =>
    patchSheet((s) => ({
      ...s,
      currency: { ...EMPTY_CURRENCY, ...(s.currency ?? {}), [k]: Math.max(0, Math.round(v) || 0) },
    }));

  const lowestSlotFor = (sp: SrdSpell): number => {
    if (!sheet || sp.level === 0) return 0;
    for (let l = sp.level; l <= 9; l++) {
      const s = sheet.slots[String(l)];
      if (s && s.used < s.max) return l;
    }
    return -1; // none available
  };

  const needsTarget = (sp: SrdSpell) => !!(sp.attack || sp.dmg || sp.heal);

  return (
    <div
      className={
        "bg-panel3 p-3.5 " +
        (full ? "" : "border-t border-borderc rounded-b-xl max-h-[58%] overflow-y-auto flex-shrink-0")
      }
    >
      <div className="flex items-center gap-3">
        <div
          className="w-[46px] h-[46px] rounded-[10px] grid place-items-center text-2xl border border-borderc bg-cover bg-center"
          style={{
            backgroundImage: c.img ? `url(${c.img})` : undefined,
            background: c.img ? undefined : "linear-gradient(135deg,#caa6c9,#8a6da0)",
          }}
        >
          {c.img ? "" : <GameIcon emoji={c.emoji} size={28} />}
        </div>
        <div className="flex-1 min-w-0">
          <div className="font-cinzel text-xl text-maroon font-semibold truncate">{c.name}</div>
          <div className="text-inksoft text-[12px]">
            {effectiveAC(c)}AC{effectiveAC(c) !== c.ac ? "*" : ""} {c.hp}/{c.max}HP {c.race || ""}
          </div>
        </div>
        <button
          onClick={() => openSheet(c.id)}
          title="Open full character sheet"
          className="w-[30px] h-[30px] rounded-lg bg-panel2 border border-borderc text-inksoft grid place-items-center hover:bg-orangerow hover:text-[#43240f]"
        >
          ⤢
        </button>
        {editable && (
          <button
            onClick={() => setEditing(true)}
            title="Edit character sheet"
            className="w-[30px] h-[30px] rounded-lg bg-maroon text-[#f0c79a] grid place-items-center hover:bg-maroondk"
          >
            ✎
          </button>
        )}
      </div>

      <div className="flex gap-1.5 items-center mt-3">
        {(["char", "actions", "inv"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={
              "px-3 py-1.5 rounded-lg font-cinzel text-xs border border-borderc " +
              (tab === t ? "bg-orangerow text-[#43240f] font-semibold" : "bg-panel2 text-inksoft")
            }
          >
            {t === "char" ? "Character" : t === "actions" ? "Actions" : "Inventory"}
          </button>
        ))}
      </div>

      {tab === "char" && (
        <>
          <div className="grid grid-cols-3 gap-1.5 mt-3">
            {ABILITY_KEYS.map((k) => (
              <button
                key={k}
                disabled={!editable}
                onClick={() => rollCheck(c.id, "ability", k)}
                title={editable ? `Roll ${ABILITY_NAME[k]} check` : ABILITY_NAME[k]}
                className="bg-panel border border-borderc rounded-lg text-center py-1.5 enabled:hover:bg-orangerow enabled:hover:border-maroon disabled:cursor-default"
              >
                <div className="text-[10px] tracking-wider text-muted uppercase">{k}</div>
                <div className="font-cinzel text-[17px] font-semibold">
                  {sheet ? sheet.abilities[k] : 10 + (mods[k] || 0) * 2}
                </div>
                <div className="text-[11px] text-inksoft">{sgn(mods[k] || 0)}</div>
              </button>
            ))}
          </div>

          {/* Level & class progression (A4 + multiclass) */}
          {sheet && c.player && (() => {
            const classes = sheet.classes?.length
              ? sheet.classes
              : sheet.className
              ? [{ name: sheet.className, level: sheet.level ?? 1 }]
              : [];
            const total = classes.reduce((n, cl) => n + cl.level, 0) || (sheet.level ?? 1);
            const pick = addClass || classes[0]?.name || CLASS_LIST[0];
            return (
              <div className="mt-3 bg-panel2 border border-borderc rounded-lg px-2.5 py-2 text-[12px]">
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="font-cinzel whitespace-nowrap">Lv {total}</span>
                  <span className="text-inksoft truncate flex-1">
                    {classes.length ? classes.map((cl) => `${cl.name} ${cl.level}`).join(" / ") : "no class yet"}
                  </span>
                  <span className="text-muted whitespace-nowrap">PB +{sheet.prof}</span>
                </div>
                {editable && (
                  <>
                    <div className="flex items-center gap-1.5">
                      <select
                        value={pick}
                        onChange={(e) => setAddClass(e.target.value)}
                        className="flex-1 min-w-0 px-1.5 py-1 rounded-md bg-panel border border-borderc text-[11px] outline-none"
                        title="Pick a class, then add a level in it (multiclass)"
                      >
                        {CLASS_LIST.map((cl) => (
                          <option key={cl} value={cl}>{cl}</option>
                        ))}
                      </select>
                      <button
                        disabled={total >= 20}
                        onClick={() => levelUp(c.id, pick)}
                        className="px-2.5 h-7 rounded-md bg-maroon text-[#f7e9d5] font-cinzel text-[11px] hover:bg-maroondk disabled:opacity-50 whitespace-nowrap"
                      >
                        ＋ Level
                      </button>
                    </div>
                    {classes.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {classes.map((cl) => (
                          <span key={cl.name} className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-panel border border-borderc text-[11px]">
                            {cl.name} {cl.level}
                            <button onClick={() => levelDown(c.id, cl.name)} title="Remove a level" className="hover:text-bad leading-none">−</button>
                          </span>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })()}

          <div className="mt-3">
            <div className="h-2.5 rounded-md bg-panel2 border border-borderc overflow-hidden">
              <div className="h-full bg-[linear-gradient(90deg,#cf5a4d,#e0934a)]" style={{ width: pct + "%" }} />
            </div>
            <div className="flex justify-between text-xs text-inksoft mt-1">
              <span>Hit Points</span>
              <span>
                {c.hp} / {c.max}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 mt-3">
            <input
              type="number"
              value={amt}
              onChange={(e) => setAmt(Number(e.target.value))}
              className="w-[54px] p-1.5 border border-borderc rounded-md text-center bg-panel outline-none"
            />
            <button
              onClick={() => changeHP(c.id, -Math.abs(amt))}
              className="px-2.5 py-1.5 rounded-md font-cinzel text-[11px] text-white bg-bad"
            >
              Damage
            </button>
            <button
              onClick={() => changeHP(c.id, Math.abs(amt))}
              className="px-2.5 py-1.5 rounded-md font-cinzel text-[11px] text-white bg-good"
            >
              Heal
            </button>
          </div>

          {/* Death saves (E3) — when down at 0 HP */}
          {c.hp === 0 && (c.player || c.death || c.dead) && (
            <div className="mt-3 bg-panel2 border border-borderc rounded-lg p-2.5">
              {c.dead ? (
                <div className="text-bad font-cinzel text-sm text-center">💀 Dead</div>
              ) : (
                <>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] font-cinzel text-inksoft">Death Saves</span>
                    <button
                      disabled={!editable}
                      onClick={() => rollDeathSave(c.id)}
                      className="px-2.5 py-1 rounded-md bg-maroon text-[#f7e9d5] font-cinzel text-[11px] disabled:opacity-50"
                    >
                      🎲 Roll
                    </button>
                  </div>
                  <div className="flex items-center gap-4 text-[14px] tracking-widest">
                    <span className="text-good">
                      {"●".repeat(Math.min(3, c.death?.s ?? 0))}
                      {"○".repeat(Math.max(0, 3 - (c.death?.s ?? 0)))}
                    </span>
                    <span className="text-bad">
                      {"✕".repeat(Math.min(3, c.death?.f ?? 0))}
                      {"○".repeat(Math.max(0, 3 - (c.death?.f ?? 0)))}
                    </span>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Active effects (Fix #1) */}
          <div className="mt-3">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] tracking-wider text-muted uppercase">Effects</span>
              {editable && (
                <select
                  value=""
                  onChange={(e) => {
                    const p = EFFECT_PRESETS.find((x) => x.name === e.target.value);
                    if (p) addEffect(c.id, p);
                  }}
                  className="text-[10.5px] px-1.5 py-0.5 rounded-md bg-panel2 border border-borderc outline-none"
                >
                  <option value="">＋ Add…</option>
                  {EFFECT_PRESETS.map((p) => (
                    <option key={p.name} value={p.name}>{p.name}</option>
                  ))}
                </select>
              )}
            </div>
            {(c.effects ?? []).length === 0 ? (
              <div className="text-[11px] text-muted italic">None.</div>
            ) : (
              <div className="flex flex-wrap gap-1">
                {(c.effects ?? []).map((e) => (
                  <span key={e.id} className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-orangerow text-[#43240f] text-[11px]">
                    {e.name}
                    {e.rounds != null ? ` ${e.rounds}r` : ""}
                    {editable && (
                      <button onClick={() => removeEffect(c.id, e.id)} className="hover:text-bad leading-none">×</button>
                    )}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Roll mode for checks / saves / skills */}
          <div className="flex gap-1.5 mt-3">
            {([
              ["normal", "Normal", null],
              ["adv", "Adv", "adv"],
              ["dis", "Dis", "dis"],
            ] as const).map(([id, label, mode]) => {
              const on = advMode === mode;
              return (
                <button
                  key={id}
                  onClick={() => setAdv(mode)}
                  className={
                    "flex-1 py-1 rounded-md font-cinzel text-[10.5px] border " +
                    (on
                      ? mode === "adv"
                        ? "bg-good text-white border-good"
                        : mode === "dis"
                        ? "bg-bad text-white border-bad"
                        : "bg-orangerow text-[#43240f] border-maroon"
                      : "bg-panel2 text-inksoft border-borderc")
                  }
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Saving throws */}
          <div className="text-[10px] tracking-wider text-muted uppercase mt-3 mb-1">Saving Throws</div>
          <div className="grid grid-cols-3 gap-1.5">
            {ABILITY_KEYS.map((k) => {
              const pf = (sheet?.saveProf ?? []).includes(k);
              const m = (mods[k] || 0) + (pf ? mods.prof || 0 : 0);
              return (
                <button
                  key={k}
                  disabled={!editable}
                  onClick={() => rollCheck(c.id, "save", k)}
                  className="flex items-center justify-center gap-1 bg-panel border border-borderc rounded-md py-1 text-[12px] enabled:hover:bg-orangerow enabled:hover:border-maroon disabled:opacity-50"
                >
                  <span className={pf ? "text-maroon" : "text-muted"}>{pf ? "●" : "○"}</span>
                  <span className="uppercase">{k}</span>
                  <span className="text-inksoft">{sgn(m)}</span>
                </button>
              );
            })}
          </div>

          {/* Skills */}
          <div className="text-[10px] tracking-wider text-muted uppercase mt-3 mb-1">Skills</div>
          <div className="flex flex-col gap-0.5">
            {SKILLS.map((sk) => {
              const exp = (sheet?.skillExpertise ?? []).includes(sk.key);
              const pf = (sheet?.skillProf ?? []).includes(sk.key);
              const m = (mods[sk.ability] || 0) + (exp ? 2 * (mods.prof || 0) : pf ? mods.prof || 0 : 0);
              return (
                <button
                  key={sk.key}
                  disabled={!editable}
                  onClick={() => rollCheck(c.id, "skill", sk.key)}
                  title={exp ? "Expertise" : pf ? "Proficient" : "Not proficient"}
                  className="flex items-center gap-2 px-2 py-1 rounded-md text-[12.5px] enabled:hover:bg-orangerow enabled:hover:text-[#43240f] disabled:opacity-60"
                >
                  <span className={exp ? "text-maroon" : pf ? "text-maroon" : "text-muted"}>
                    {exp ? "◆" : pf ? "●" : "○"}
                  </span>
                  <span className="flex-1 text-left">{sk.label}</span>
                  <span className="text-[10px] text-muted uppercase">{sk.ability}</span>
                  <span className="text-inksoft w-7 text-right">{sgn(m)}</span>
                </button>
              );
            })}
          </div>
        </>
      )}

      {tab === "actions" && (
        <div className="mt-3">
          {!editable && (
            <div className="text-[11px] text-muted italic mb-2">
              You can only act with your own character.
            </div>
          )}

          {/* Target row, then roll-mode row — stacked so nothing clips at narrow widths */}
          <div className="mb-1.5">
            <div className="text-[10px] tracking-wider text-muted uppercase mb-1">Target</div>
            <select
              value={target?.id || ""}
              onChange={(e) => setTargetId(e.target.value)}
              className="w-full min-w-0 px-2 py-1.5 rounded-md bg-panel2 border border-borderc text-[12px] outline-none"
            >
              {targets.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} (AC {t.ac})
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap gap-1.5 mb-2.5">
            <button
              onClick={() => setAdv(advMode === "adv" ? null : "adv")}
              title="Advantage on attack rolls"
              className={
                "flex-1 px-2 py-1.5 rounded-md font-cinzel text-[11px] border " +
                (advMode === "adv" ? "bg-good text-white border-good" : "bg-panel2 text-inksoft border-borderc")
              }
            >
              ADVANTAGE
            </button>
            <button
              onClick={() => setAdv(advMode === "dis" ? null : "dis")}
              title="Disadvantage on attack rolls"
              className={
                "flex-1 px-2 py-1.5 rounded-md font-cinzel text-[11px] border " +
                (advMode === "dis" ? "bg-bad text-white border-bad" : "bg-panel2 text-inksoft border-borderc")
              }
            >
              DISADVANTAGE
            </button>
          </div>

          {/* Weapon attacks */}
          {(sheet?.attacks || []).map((a) => (
            <button
              key={a.id}
              disabled={!editable || !target}
              onClick={() => target && performAttack(c.id, target.id, a)}
              className="w-full flex items-center justify-between px-2.5 py-2 mb-1 rounded-lg bg-panel border border-borderc text-[12.5px] hover:bg-orangerow hover:text-[#43240f] disabled:opacity-40"
            >
              <span className="font-semibold">⚔️ {a.name}</span>
              <span className="text-inksoft">
                {sgn((sheet ? abilityMod(sheet.abilities[a.ability]) : 0) + (a.proficient && sheet ? sheet.prof : 0))} · {a.dmg} {a.dmgType}
              </span>
            </button>
          ))}

          {/* Equipped weapons from inventory */}
          {invAttacks.map((a) => (
            <button
              key={a.id}
              disabled={!editable || !target}
              onClick={() => target && performAttack(c.id, target.id, a)}
              className="w-full flex items-center justify-between px-2.5 py-2 mb-1 rounded-lg bg-panel border border-borderc text-[12.5px] hover:bg-orangerow hover:text-[#43240f] disabled:opacity-40"
            >
              <span className="font-semibold">⚔️ {a.name} <span className="text-[10px] text-muted font-normal">equipped</span></span>
              <span className="text-inksoft">
                {sgn((sheet ? abilityMod(sheet.abilities[a.ability]) : 0) + (sheet ? sheet.prof : 0))} · {a.dmg} {a.dmgType}
              </span>
            </button>
          ))}

          {editable && sheet && sheet.attacks.length === 0 && invAttacks.length === 0 && (
            <button
              onClick={() => setEditing(true)}
              className="w-full px-2.5 py-2 mb-1 rounded-lg bg-panel2 border border-dashed border-borderc text-[12px] text-inksoft hover:bg-orangerow hover:text-[#43240f]"
            >
              ⚔️ No weapons yet — add from the SRD armory
            </button>
          )}

          {/* Spells */}
          {sheet && sheet.spells.length > 0 && !allSpells && (
            <div className="text-[11px] text-muted italic my-1">Loading spellbook…</div>
          )}
          {editable && sheet && sheet.spells.length === 0 && (
            <button
              onClick={() => setEditing(true)}
              className="w-full px-2.5 py-2 mb-1 rounded-lg bg-panel2 border border-dashed border-borderc text-[12px] text-inksoft hover:bg-orangerow hover:text-[#43240f]"
            >
              ✨ No spells known — pick from all 319 SRD spells
            </button>
          )}
          {knownSpells.map((sp) => {
            const slot = lowestSlotFor(sp);
            const noSlots = slot === -1;
            const tgtOk = !needsTarget(sp) || !!target;
            return (
              <button
                key={sp.id}
                disabled={!editable || noSlots || !tgtOk}
                title={sp.desc.slice(0, 300)}
                onClick={() =>
                  castSpell(c.id, sp, slot, needsTarget(sp) && target ? target.id : null)
                }
                className="w-full flex items-center justify-between px-2.5 py-2 mb-1 rounded-lg bg-panel border border-borderc text-[12.5px] hover:bg-orangerow hover:text-[#43240f] disabled:opacity-40"
              >
                <span className="font-semibold">✨ {sp.name}</span>
                <span className="text-inksoft">
                  {sp.level === 0 ? "cantrip" : noSlots ? "no slots!" : "slot " + slot}
                </span>
              </button>
            );
          })}

          {/* Slot pips */}
          {sheet && Object.keys(sheet.slots).length > 0 && (
            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
              {Object.entries(sheet.slots)
                .sort(([a], [b]) => Number(a) - Number(b))
                .map(([lvl, s]) => (
                  <span key={lvl} className="text-[11px] text-inksoft">
                    L{lvl}:{" "}
                    {Array.from({ length: s.max }, (_, i) => (i < s.max - s.used ? "●" : "○")).join("")}
                  </span>
                ))}
            </div>
          )}

          {editable && !sheet && (
            <button
              onClick={() => setEditing(true)}
              className="w-full mt-1 py-2 rounded-lg bg-maroon text-[#f7e9d5] font-cinzel text-[12px] hover:bg-maroondk"
            >
              Set up character sheet
            </button>
          )}
        </div>
      )}

      {tab === "inv" && (
        <div className="mt-3">
          {!sheet ? (
            <button
              onClick={() => setEditing(true)}
              className="w-full py-2 rounded-lg bg-maroon text-[#f7e9d5] font-cinzel text-[12px] hover:bg-maroondk"
            >
              Set up character sheet
            </button>
          ) : (
            <>
              {/* Currency */}
              <div className="grid grid-cols-5 gap-1.5 mb-3">
                {(["pp", "gp", "ep", "sp", "cp"] as const).map((k) => (
                  <label key={k} className="bg-panel border border-borderc rounded-lg text-center py-1">
                    <div className="text-[9px] uppercase text-muted">{k}</div>
                    <input
                      type="number"
                      min={0}
                      disabled={!editable}
                      value={coins[k]}
                      onChange={(e) => setCoin(k, Number(e.target.value))}
                      className="w-full bg-transparent text-center font-cinzel text-[13px] outline-none disabled:opacity-60"
                    />
                  </label>
                ))}
              </div>

              {/* Items */}
              {inv.length === 0 && <div className="text-[12px] text-muted italic mb-2">No items yet.</div>}
              {inv.map((it) => (
                <div key={it.id} className="flex items-center gap-1.5 bg-panel border border-borderc rounded-lg px-2 py-1.5 mb-1 text-[12.5px]">
                  {it.kind !== "gear" ? (
                    <button
                      disabled={!editable}
                      onClick={() => updateItem(it.id, { equipped: !it.equipped })}
                      title={it.equipped ? "Equipped" : "Click to equip"}
                      className={
                        "w-5 h-5 rounded grid place-items-center text-[11px] border flex-shrink-0 " +
                        (it.equipped ? "bg-orangerow border-maroon text-[#43240f]" : "bg-panel2 border-borderc text-muted")
                      }
                    >
                      {it.equipped ? "✓" : ""}
                    </button>
                  ) : (
                    <span className="w-5 flex-shrink-0" />
                  )}
                  <span className="flex-1 min-w-0 truncate">
                    {it.name}
                    {it.kind === "weapon" && it.dmg && (
                      <span className="text-muted text-[10px]"> {it.dmg} {it.dmgType}</span>
                    )}
                    {it.kind === "armor" && it.acText && (
                      <span className="text-muted text-[10px]"> AC {it.acText}</span>
                    )}
                  </span>
                  <div className="flex items-center gap-0.5 flex-shrink-0">
                    <button disabled={!editable} onClick={() => updateItem(it.id, { qty: Math.max(1, it.qty - 1) })} className="w-5 h-5 rounded bg-panel2 border border-borderc text-[11px] disabled:opacity-50">−</button>
                    <span className="w-5 text-center">{it.qty}</span>
                    <button disabled={!editable} onClick={() => updateItem(it.id, { qty: it.qty + 1 })} className="w-5 h-5 rounded bg-panel2 border border-borderc text-[11px] disabled:opacity-50">+</button>
                  </div>
                  <button disabled={!editable} onClick={() => removeItem(it.id)} className="text-bad text-xs px-1 disabled:opacity-50 flex-shrink-0">✕</button>
                </div>
              ))}

              <div className="flex justify-between text-[11px] text-inksoft mt-1.5 mb-2">
                <span>Weight carried</span>
                <span className={totalWeight > capacity ? "text-bad" : ""}>
                  {totalWeight} / {capacity} lb
                </span>
              </div>

              {/* Add controls */}
              {editable && (
                <div className="flex flex-col gap-1.5 border-t border-borderc pt-2">
                  <div className="flex gap-1.5">
                    <select value={weaponPick} onChange={(e) => setWeaponPick(e.target.value)} className="flex-1 min-w-0 px-2 py-1.5 rounded-md bg-panel2 border border-borderc text-[12px] outline-none">
                      {WEAPONS.map((w) => (
                        <option key={w.id} value={w.id}>{w.name}</option>
                      ))}
                    </select>
                    <button onClick={addInvWeapon} className="px-2.5 py-1.5 rounded-md bg-panel2 border border-borderc font-cinzel text-[11px] hover:bg-orangerow hover:text-[#43240f]">+ Weapon</button>
                  </div>
                  <div className="flex gap-1.5">
                    <select value={armorPick} onChange={(e) => setArmorPick(e.target.value)} className="flex-1 min-w-0 px-2 py-1.5 rounded-md bg-panel2 border border-borderc text-[12px] outline-none">
                      {SRD_ARMOR.map((a) => (
                        <option key={a.id} value={a.id}>{a.name}</option>
                      ))}
                    </select>
                    <button onClick={addInvArmor} className="px-2.5 py-1.5 rounded-md bg-panel2 border border-borderc font-cinzel text-[11px] hover:bg-orangerow hover:text-[#43240f]">+ Armor</button>
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      value={gearName}
                      onChange={(e) => setGearName(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && addInvGear()}
                      placeholder="Gear (e.g. Rope, 50 ft)"
                      className="flex-1 min-w-0 px-2 py-1.5 rounded-md bg-panel2 border border-borderc text-[12px] outline-none"
                    />
                    <button onClick={addInvGear} className="px-2.5 py-1.5 rounded-md bg-panel2 border border-borderc font-cinzel text-[11px] hover:bg-orangerow hover:text-[#43240f]">+ Gear</button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {editing && <SheetEditor tokenId={c.id} onClose={() => setEditing(false)} />}
    </div>
  );
}
