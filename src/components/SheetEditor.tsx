import { useEffect, useMemo, useState } from "react";
import { useStore } from "../store";
import type { AbilityKey, Sheet, SheetAttack } from "../types";
import {
  ABILITY_KEYS,
  abilityMod,
  ARMOR_PROFS,
  DAMAGE_TYPES,
  emptySheet,
  LANGUAGES,
  SKILLS,
  WEAPON_PROFS,
} from "../types";
import {
  loadSpells,
  weaponToAttack,
  WEAPONS,
  type SrdSpell,
} from "../data/srd";

interface Props {
  tokenId: string;
  onClose: () => void;
}

const sgn = (n: number) => (n >= 0 ? "+" + n : String(n));

export default function SheetEditor({ tokenId, onClose }: Props) {
  const c = useStore((s) => s.combatants.find((k) => k.id === tokenId));
  const updateSheet = useStore((s) => s.updateSheet);
  const showToast = useStore((s) => s.showToast);

  const [sheet, setSheet] = useState<Sheet>(() => {
    const base = c?.sheet ?? emptySheet();
    const clone = JSON.parse(JSON.stringify(base)) as Sheet;
    clone.saveProf ??= [];
    clone.skillProf ??= [];
    clone.skillExpertise ??= [];
    return clone;
  });
  const [allSpells, setAllSpells] = useState<SrdSpell[] | null>(null);
  const [spellQuery, setSpellQuery] = useState("");
  const [weaponPick, setWeaponPick] = useState(WEAPONS[0]?.id || "");
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    loadSpells().then(setAllSpells);
  }, []);

  const knownSpells = useMemo(
    () => (allSpells || []).filter((sp) => sheet.spells.includes(sp.id)),
    [allSpells, sheet.spells]
  );

  const results = useMemo(() => {
    if (!allSpells) return [];
    const q = spellQuery.trim().toLowerCase();
    if (!q) return [];
    return allSpells
      .filter((sp) => sp.name.toLowerCase().includes(q) && !sheet.spells.includes(sp.id))
      .slice(0, 8);
  }, [allSpells, spellQuery, sheet.spells]);

  if (!c) return null;

  const setScore = (k: AbilityKey, v: number) =>
    setSheet((s) => ({ ...s, abilities: { ...s.abilities, [k]: v } }));

  const addWeapon = () => {
    const w = WEAPONS.find((x) => x.id === weaponPick);
    if (!w) return;
    const dexBetter = sheet.abilities.dex > sheet.abilities.str;
    setSheet((s) => ({ ...s, attacks: [...s.attacks, weaponToAttack(w, dexBetter)] }));
  };

  const removeAttack = (id: string) =>
    setSheet((s) => ({ ...s, attacks: s.attacks.filter((a) => a.id !== id) }));

  const toggleSave = (k: AbilityKey) =>
    setSheet((s) => {
      const cur = s.saveProf ?? [];
      return { ...s, saveProf: cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k] };
    });

  // Cycle a skill: none → proficient → expertise → none.
  const cycleSkill = (key: string) =>
    setSheet((s) => {
      const prof = s.skillProf ?? [];
      const exp = s.skillExpertise ?? [];
      if (exp.includes(key)) return { ...s, skillExpertise: exp.filter((x) => x !== key) };
      if (prof.includes(key))
        return { ...s, skillProf: prof.filter((x) => x !== key), skillExpertise: [...exp, key] };
      return { ...s, skillProf: [...prof, key] };
    });

  const addSpell = (sp: SrdSpell) => {
    setSheet((s) => ({ ...s, spells: [...s.spells, sp.id] }));
    setSpellQuery("");
  };

  const removeSpell = (id: string) =>
    setSheet((s) => ({ ...s, spells: s.spells.filter((x) => x !== id) }));

  const setSlot = (lvl: number, max: number) =>
    setSheet((s) => {
      const slots = { ...s.slots };
      if (max <= 0) delete slots[String(lvl)];
      else slots[String(lvl)] = { max, used: Math.min(slots[String(lvl)]?.used ?? 0, max) };
      return { ...s, slots };
    });

  const longRest = () =>
    setSheet((s) => ({
      ...s,
      slots: Object.fromEntries(
        Object.entries(s.slots).map(([k, v]) => [k, { ...v, used: 0 }])
      ),
    }));

  // Toggle a string in one of the list-valued sheet fields (resistances, etc.).
  const toggleIn = (
    field: "resistances" | "immunities" | "languages" | "armorProf" | "weaponProf",
    value: string,
  ) =>
    setSheet((s) => {
      const cur = (s[field] as string[] | undefined) ?? [];
      return { ...s, [field]: cur.includes(value) ? cur.filter((x) => x !== value) : [...cur, value] };
    });

  const ChipRow = ({
    field,
    options,
  }: {
    field: "resistances" | "immunities" | "languages" | "armorProf" | "weaponProf";
    options: string[];
  }) => {
    const cur = (sheet[field] as string[] | undefined) ?? [];
    return (
      <div className="flex flex-wrap gap-1 mb-3">
        {options.map((o) => {
          const on = cur.includes(o);
          return (
            <button
              key={o}
              onClick={() => toggleIn(field, o)}
              className={
                "px-2 py-0.5 rounded-md text-[11px] border " +
                (on ? "bg-orangerow border-maroon text-[#43240f]" : "bg-panel2 border-borderc text-inksoft")
              }
            >
              {o}
            </button>
          );
        })}
      </div>
    );
  };

  const save = () => {
    updateSheet(tokenId, sheet);
    showToast(`${c.name}'s sheet saved`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[300] bg-black/40 overflow-y-auto" onClick={onClose}>
      <div className="min-h-full flex items-center justify-center p-4">
      <div
        className="w-[560px] max-w-full bg-panel border border-borderc rounded-2xl shadow-soft p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-cinzel text-lg text-maroon font-semibold">{c.name} — Character Sheet</h2>
          <button onClick={onClose} className="text-muted hover:text-ink text-lg">✕</button>
        </div>

        {/* Abilities */}
        <div className="text-[10px] tracking-wider text-muted uppercase mb-1">Ability scores</div>
        <div className="grid grid-cols-6 gap-1.5 mb-3">
          {ABILITY_KEYS.map((k) => (
            <div key={k} className="bg-panel2 border border-borderc rounded-lg text-center py-1.5">
              <div className="text-[9px] uppercase text-muted">{k}</div>
              <input
                type="number"
                value={sheet.abilities[k]}
                onChange={(e) => setScore(k, Number(e.target.value) || 0)}
                className="w-full bg-transparent text-center font-cinzel text-[15px] font-semibold outline-none"
              />
              <div className="text-[10px] text-inksoft">{sgn(abilityMod(sheet.abilities[k]))}</div>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-3 mb-4">
          <label className="flex items-center gap-1.5 text-[12px] text-inksoft">
            Proficiency
            <input
              type="number"
              value={sheet.prof}
              onChange={(e) => setSheet((s) => ({ ...s, prof: Number(e.target.value) || 0 }))}
              className="w-[48px] px-1 py-1 rounded-md bg-panel2 border border-borderc text-center outline-none"
            />
          </label>
          <label className="flex items-center gap-1.5 text-[12px] text-inksoft">
            Spellcasting
            <select
              value={sheet.spellAbility || ""}
              onChange={(e) =>
                setSheet((s) => ({
                  ...s,
                  spellAbility: (e.target.value || undefined) as AbilityKey | undefined,
                }))
              }
              className="px-2 py-1 rounded-md bg-panel2 border border-borderc outline-none"
            >
              <option value="">none</option>
              <option value="int">INT</option>
              <option value="wis">WIS</option>
              <option value="cha">CHA</option>
            </select>
          </label>
        </div>

        {/* Saving throw proficiencies */}
        <div className="text-[10px] tracking-wider text-muted uppercase mb-1">Saving throw proficiencies</div>
        <div className="grid grid-cols-6 gap-1.5 mb-3">
          {ABILITY_KEYS.map((k) => {
            const on = (sheet.saveProf ?? []).includes(k);
            return (
              <button
                key={k}
                onClick={() => toggleSave(k)}
                className={
                  "rounded-lg py-1.5 text-[11px] font-cinzel border uppercase " +
                  (on ? "bg-orangerow border-maroon text-[#43240f]" : "bg-panel2 border-borderc text-inksoft")
                }
              >
                {on ? "● " : ""}
                {k}
              </button>
            );
          })}
        </div>

        {/* Skill proficiencies — click to cycle none → proficient ● → expertise ◆ */}
        <div className="text-[10px] tracking-wider text-muted uppercase mb-1">
          Skills <span className="normal-case text-muted">(click: none → ● proficient → ◆ expertise)</span>
        </div>
        <div className="grid grid-cols-2 gap-1 mb-4">
          {SKILLS.map((sk) => {
            const exp = (sheet.skillExpertise ?? []).includes(sk.key);
            const pf = (sheet.skillProf ?? []).includes(sk.key);
            return (
              <button
                key={sk.key}
                onClick={() => cycleSkill(sk.key)}
                className={
                  "flex items-center gap-1.5 px-2 py-1 rounded-md text-[12px] border " +
                  (pf || exp ? "bg-orangerow border-maroon text-[#43240f]" : "bg-panel2 border-borderc text-inksoft")
                }
              >
                <span className={pf || exp ? "text-maroon" : "text-muted"}>{exp ? "◆" : pf ? "●" : "○"}</span>
                <span className="flex-1 text-left truncate">{sk.label}</span>
                <span className="text-[9px] text-muted uppercase">{sk.ability}</span>
              </button>
            );
          })}
        </div>

        {/* Attacks */}
        <div className="text-[10px] tracking-wider text-muted uppercase mb-1">Attacks</div>
        {sheet.attacks.map((a: SheetAttack) => (
          <div key={a.id} className="flex items-center gap-2 bg-panel2 border border-borderc rounded-lg px-2.5 py-1.5 mb-1 text-[12.5px]">
            <span className="font-semibold flex-1">{a.name}</span>
            <span className="text-inksoft">
              {a.ability.toUpperCase()} · {a.dmg} {a.dmgType}
              {a.range ? " · " + a.range : ""}
            </span>
            <button onClick={() => removeAttack(a.id)} className="text-bad text-xs px-1">✕</button>
          </div>
        ))}
        <div className="flex gap-1.5 mb-4 mt-1.5">
          <select
            value={weaponPick}
            onChange={(e) => setWeaponPick(e.target.value)}
            className="flex-1 px-2 py-1.5 rounded-md bg-panel2 border border-borderc text-[12.5px] outline-none"
          >
            {WEAPONS.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} ({w.dmg} {w.dmgType})
              </option>
            ))}
          </select>
          <button
            onClick={addWeapon}
            className="px-3 py-1.5 rounded-md bg-panel2 border border-borderc font-cinzel text-[11px] hover:bg-orangerow hover:text-[#43240f]"
          >
            + Add weapon
          </button>
        </div>

        {/* Spells */}
        <div className="text-[10px] tracking-wider text-muted uppercase mb-1">
          Spells {allSpells ? `(${allSpells.length} SRD spells available)` : "(loading…)"}
        </div>
        {knownSpells
          .sort((a, b) => a.level - b.level)
          .map((sp) => (
            <div key={sp.id} className="flex items-center gap-2 bg-panel2 border border-borderc rounded-lg px-2.5 py-1.5 mb-1 text-[12.5px]">
              <span className="font-semibold flex-1">{sp.name}</span>
              <span className="text-inksoft">{sp.level === 0 ? "cantrip" : "lvl " + sp.level} · {sp.school}</span>
              <button onClick={() => removeSpell(sp.id)} className="text-bad text-xs px-1">✕</button>
            </div>
          ))}
        <div className="relative mb-1.5 mt-1.5">
          <input
            value={spellQuery}
            onChange={(e) => setSpellQuery(e.target.value)}
            placeholder="Search SRD spells to add… (e.g. fireball)"
            className="w-full px-2.5 py-1.5 rounded-md bg-panel2 border border-borderc text-[12.5px] outline-none"
          />
          {results.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1 z-10 bg-panel border border-borderc rounded-lg shadow-soft max-h-[180px] overflow-auto">
              {results.map((sp) => (
                <button
                  key={sp.id}
                  onClick={() => addSpell(sp)}
                  className="w-full text-left px-2.5 py-1.5 text-[12.5px] hover:bg-orangerow hover:text-[#43240f] flex justify-between"
                >
                  <span>{sp.name}</span>
                  <span className="text-muted">{sp.level === 0 ? "cantrip" : "lvl " + sp.level}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Slots */}
        <div className="text-[10px] tracking-wider text-muted uppercase mb-1 mt-3">Spell slots per level</div>
        <div className="flex items-center gap-1.5 mb-4 flex-wrap">
          {[1, 2, 3, 4, 5].map((lvl) => (
            <label key={lvl} className="flex items-center gap-1 text-[11px] text-inksoft">
              L{lvl}
              <input
                type="number"
                min={0}
                value={sheet.slots[String(lvl)]?.max ?? 0}
                onChange={(e) => setSlot(lvl, Number(e.target.value) || 0)}
                className="w-[40px] px-1 py-1 rounded-md bg-panel2 border border-borderc text-center outline-none"
              />
            </label>
          ))}
          <button
            onClick={longRest}
            className="ml-2 px-2.5 py-1.5 rounded-md bg-panel2 border border-borderc font-cinzel text-[11px] hover:bg-orangerow hover:text-[#43240f]"
            title="Restore all spent spell slots"
          >
            🌙 Long Rest
          </button>
        </div>

        {/* Details (Foundry-parity sheet fields) */}
        <button
          onClick={() => setShowDetails((v) => !v)}
          className="w-full flex items-center justify-between text-[10px] tracking-wider text-muted uppercase mb-2 mt-1"
        >
          <span>Details — XP, senses, resistances, languages, proficiencies</span>
          <span>{showDetails ? "▾" : "▸"}</span>
        </button>
        {showDetails && (
          <div className="mb-4">
            <div className="flex flex-wrap gap-3 mb-3">
              <label className="flex items-center gap-1.5 text-[12px] text-inksoft">
                XP
                <input
                  type="number" min={0}
                  value={sheet.xp ?? 0}
                  onChange={(e) => setSheet((s) => ({ ...s, xp: Math.max(0, Number(e.target.value) || 0) }))}
                  className="w-[80px] px-1.5 py-1 rounded-md bg-panel2 border border-borderc text-center outline-none"
                />
              </label>
              <label className="flex items-center gap-1.5 text-[12px] text-inksoft">
                Speed (ft)
                <input
                  type="number" min={0} step={5}
                  value={sheet.speed ?? 30}
                  onChange={(e) => setSheet((s) => ({ ...s, speed: Math.max(0, Number(e.target.value) || 0) }))}
                  className="w-[60px] px-1.5 py-1 rounded-md bg-panel2 border border-borderc text-center outline-none"
                />
              </label>
              <label className="flex items-center gap-1.5 text-[12px] text-inksoft">
                Darkvision (ft)
                <input
                  type="number" min={0} step={5}
                  value={sheet.senses?.darkvision ?? 0}
                  onChange={(e) => setSheet((s) => ({ ...s, senses: { ...s.senses, darkvision: Math.max(0, Number(e.target.value) || 0) } }))}
                  className="w-[60px] px-1.5 py-1 rounded-md bg-panel2 border border-borderc text-center outline-none"
                />
              </label>
            </div>

            <div className="text-[10px] tracking-wider text-muted uppercase mb-1">Resistances</div>
            <ChipRow field="resistances" options={DAMAGE_TYPES} />
            <div className="text-[10px] tracking-wider text-muted uppercase mb-1">Immunities</div>
            <ChipRow field="immunities" options={DAMAGE_TYPES} />
            <div className="text-[10px] tracking-wider text-muted uppercase mb-1">Armor proficiencies</div>
            <ChipRow field="armorProf" options={ARMOR_PROFS} />
            <div className="text-[10px] tracking-wider text-muted uppercase mb-1">Weapon proficiencies</div>
            <ChipRow field="weaponProf" options={WEAPON_PROFS} />
            <div className="text-[10px] tracking-wider text-muted uppercase mb-1">Languages</div>
            <ChipRow field="languages" options={LANGUAGES} />
          </div>
        )}

        <button
          onClick={save}
          className="w-full bg-maroon hover:bg-maroondk text-[#f7e9d5] py-2.5 rounded-lg font-cinzel text-sm"
        >
          Save Sheet
        </button>
      </div>
      </div>
    </div>
  );
}
