// D&D 5e attack & spellcasting resolution (SRD rules):
// d20 + ability mod + proficiency vs target AC, nat 20 = crit (double dice),
// nat 1 = automatic miss, advantage/disadvantage, slot/cantrip damage scaling.

import type { AdvMode, Combatant, MessageMeta, Sheet, SheetAttack } from "../types";
import { abilityMod } from "../types";
import { rollDie } from "./dice";
import { aggregateEffects, effectiveAC } from "./effects";
import type { SrdSpell } from "../data/srd";

export interface ActionResult {
  text: string; // chat message body
  meta?: MessageMeta; // damage/heal to apply (proposal or direct)
}

// ---------- Condition → advantage automation (A5) ----------

export interface AdvSources {
  adv: boolean;
  dis: boolean;
  notes: string[];
}

// Which adv/dis sources the attacker's and target's conditions create for an
// attack roll. `ranged` flips prone (melee adv / ranged dis).
export function attackConditionAdv(attacker: Combatant, target: Combatant, ranged: boolean): AdvSources {
  const a = attacker.status ?? [];
  const t = target.status ?? [];
  let adv = false;
  let dis = false;
  const notes: string[] = [];

  // Attacker's own conditions affect their attack rolls.
  if (a.includes("invisible")) {
    adv = true;
    notes.push("invisible: adv");
  }
  for (const k of ["blinded", "frightened", "poisoned", "prone", "restrained"]) {
    if (a.includes(k)) {
      dis = true;
      notes.push(`${k}: dis`);
    }
  }

  // Target's conditions affect attacks made against them.
  if (t.includes("blinded")) { adv = true; notes.push("target blinded: adv"); }
  if (t.includes("restrained")) { adv = true; notes.push("target restrained: adv"); }
  if (t.includes("stunned")) { adv = true; notes.push("target stunned: adv"); }
  if (t.includes("paralyzed")) { adv = true; notes.push("target paralyzed: adv"); }
  if (t.includes("petrified")) { adv = true; notes.push("target petrified: adv"); }
  if (t.includes("unconscious")) { adv = true; notes.push("target unconscious: adv"); }
  if (t.includes("invisible")) { dis = true; notes.push("target invisible: dis"); }
  if (t.includes("prone")) {
    if (ranged) { dis = true; notes.push("prone target (ranged): dis"); }
    else { adv = true; notes.push("prone target (melee): adv"); }
  }

  return { adv, dis, notes };
}

// Fold a manual adv/dis choice into condition sources. In 5e any advantage plus
// any disadvantage cancels to a straight roll.
export function combineAdv(manual: AdvMode, cond: AdvSources): { mode: AdvMode; notes: string[] } {
  const adv = cond.adv || manual === "adv";
  const dis = cond.dis || manual === "dis";
  const mode: AdvMode = adv && dis ? null : adv ? "adv" : dis ? "dis" : null;
  const notes = [...cond.notes];
  if (adv && dis) notes.push("cancel → normal");
  return { mode, notes };
}

function rollD20(adv: AdvMode): { value: number; detail: string } {
  const a = rollDie(20);
  if (!adv) return { value: a, detail: `d20[${a}]` };
  const b = rollDie(20);
  const value = adv === "adv" ? Math.max(a, b) : Math.min(a, b);
  return { value, detail: `d20[${a},${b}]${adv === "adv" ? "↑" : "↓"}` };
}

// Roll dice like "8d6", doubling the number of dice on a crit.
export function rollDiceExpr(expr: string, crit = false): { total: number; detail: string } {
  const m = expr.trim().match(/^(\d*)d(\d+)$/i);
  if (!m) {
    const flat = Number(expr) || 0;
    return { total: flat, detail: String(flat) };
  }
  let n = Number(m[1] || 1);
  const sides = Number(m[2]);
  if (crit) n *= 2;
  const rolls: number[] = [];
  for (let i = 0; i < n; i++) rolls.push(rollDie(sides));
  return {
    total: rolls.reduce((x, y) => x + y, 0),
    detail: `${n}d${sides}[${rolls.join(",")}]`,
  };
}

const sgn = (n: number) => (n >= 0 ? "+" + n : String(n));

// ---------- Weapon / custom attack ----------

export function resolveAttack(
  attacker: Combatant,
  target: Combatant,
  atk: SheetAttack,
  adv: AdvMode
): ActionResult {
  const sheet = attacker.sheet;
  const fxA = aggregateEffects(attacker);
  const ac = effectiveAC(target);

  // Roll attack dice riders (e.g. Bless +1d4) before computing the total.
  const atkDiceRolls = fxA.attackDice.map((e) => rollDiceExpr(e));
  const atkDiceBonus = atkDiceRolls.reduce((s, r) => s + r.total, 0);
  const atkDiceDetail = atkDiceRolls.map((r) => "+" + r.detail).join("");

  const flatMod =
    (sheet ? abilityMod(sheet.abilities[atk.ability]) : 0) +
    (atk.proficient && sheet ? sheet.prof : 0) +
    fxA.attack;
  const mod = flatMod + atkDiceBonus;
  const d20 = rollD20(adv);
  const total = d20.value + mod;
  const crit = d20.value === 20;
  const fumble = d20.value === 1;
  const hit = !fumble && (crit || total >= ac);

  let text = `attacks ${target.name} with ${atk.name}: ${d20.detail}${sgn(flatMod)}${atkDiceDetail} = {${total}} vs AC ${ac}`;

  if (!hit) {
    text += fumble ? " — natural 1, MISS!" : " — miss.";
    return { text };
  }

  // Roll damage and dice riders (crits double dice count for both).
  const dmgAbility = sheet && atk.addAbilityToDmg ? abilityMod(sheet.abilities[atk.ability]) : 0;
  const dice = rollDiceExpr(atk.dmg, crit);
  const dmgDiceRolls = fxA.damageDice.map((e) => rollDiceExpr(e, crit));
  const dmgDiceBonus = dmgDiceRolls.reduce((s, r) => s + r.total, 0);
  const dmgDiceDetail = dmgDiceRolls.map((r) => "+" + r.detail).join("");
  const dmgTotal = Math.max(1, dice.total + dmgAbility + fxA.damage + dmgDiceBonus);
  text += crit ? " — CRITICAL HIT! " : " — HIT! ";
  text += `${dice.detail}${dmgAbility ? sgn(dmgAbility) : ""}${dmgDiceDetail}${fxA.damage ? sgn(fxA.damage) : ""} = {${dmgTotal}} ${atk.dmgType} damage`;

  return {
    text,
    meta: { type: "hp", target: target.id, targetName: target.name, delta: -dmgTotal },
  };
}

// ---------- Spells ----------

// Cantrip damage tier from proficiency bonus (proxy for character level).
function cantripCharLevel(prof: number): number {
  if (prof >= 5) return 17;
  if (prof >= 4) return 11;
  if (prof >= 3) return 5;
  return 1;
}

function scaledDice(table: Record<string, string>, key: number): string | null {
  // pick the highest table key <= key
  const keys = Object.keys(table).map(Number).filter((k) => k <= key);
  if (!keys.length) return null;
  return table[String(Math.max(...keys))];
}

export function spellSaveDC(sheet: Sheet): number {
  const ab = sheet.spellAbility || "int";
  return 8 + sheet.prof + abilityMod(sheet.abilities[ab]);
}

export function spellAttackMod(sheet: Sheet): number {
  const ab = sheet.spellAbility || "int";
  return sheet.prof + abilityMod(sheet.abilities[ab]);
}

export function resolveSpell(
  caster: Combatant,
  spell: SrdSpell,
  slot: number, // 0 for cantrips
  target: Combatant | null,
  adv: AdvMode
): ActionResult {
  const sheet = caster.sheet;
  if (!sheet) return { text: `tries to cast ${spell.name} but has no spellbook (no sheet).` };

  const slotTxt = spell.level === 0 ? "cantrip" : `slot ${slot}`;
  const atTarget = target ? ` at ${target.name}` : "";
  let text = `casts ${spell.name} (${slotTxt})${atTarget}`;
  let crit = false;
  let hit = true;

  // Spell attack roll vs AC
  if (spell.attack && target) {
    const fxC = aggregateEffects(caster);
    const atkDiceRolls = fxC.attackDice.map((e) => rollDiceExpr(e));
    const atkDiceBonus = atkDiceRolls.reduce((s, r) => s + r.total, 0);
    const atkDiceDetail = atkDiceRolls.map((r) => "+" + r.detail).join("");
    const flatMod = spellAttackMod(sheet) + fxC.attack;
    const mod = flatMod + atkDiceBonus;
    const ac = effectiveAC(target);
    const d20 = rollD20(adv);
    const total = d20.value + mod;
    crit = d20.value === 20;
    const fumble = d20.value === 1;
    hit = !fumble && (crit || total >= ac);
    text += `: ${d20.detail}${sgn(flatMod)}${atkDiceDetail} = {${total}} vs AC ${ac}`;
    text += hit ? (crit ? " — CRITICAL HIT!" : " — HIT!") : fumble ? " — natural 1, MISS!" : " — miss.";
    if (!hit) return { text };
  }

  // Saving throw spells
  if (spell.save) {
    const dc = spellSaveDC(sheet);
    text += `: DC {${dc}} ${spell.save.toUpperCase()} save`;
    if (spell.saveSuccess === "half") text += " (half damage on success)";
    else if (spell.saveSuccess === "none") text += " (no effect on success)";
  }

  // Damage
  if (spell.dmg) {
    let dice: string | null = null;
    if (spell.level === 0 && spell.dmg.atChar) {
      dice = scaledDice(spell.dmg.atChar, cantripCharLevel(sheet.prof));
    } else if (spell.dmg.atSlot) {
      dice = scaledDice(spell.dmg.atSlot, Math.max(slot, spell.level));
    }
    if (dice) {
      const r = rollDiceExpr(dice, crit);
      text += ` — ${r.detail} = {${r.total}} ${spell.dmg.type || ""} damage`;
      if (target) {
        return {
          text,
          meta: { type: "hp", target: target.id, targetName: target.name, delta: -r.total },
        };
      }
      return { text };
    }
  }

  // Healing
  if (spell.heal && target) {
    const dice = scaledDice(spell.heal, Math.max(slot, spell.level));
    if (dice) {
      const ab = sheet.spellAbility || "wis";
      const bonus = abilityMod(sheet.abilities[ab]);
      const r = rollDiceExpr(dice.replace(/\s*\+\s*MOD$/i, ""), false);
      const total = Math.max(1, r.total + bonus);
      text += ` — ${r.detail}${sgn(bonus)} = {${total}} healing`;
      return {
        text,
        meta: { type: "hp", target: target.id, targetName: target.name, delta: total },
      };
    }
  }

  // Utility spell — no numbers to roll, just announce + duration/range info.
  text += ` (${spell.range}, ${spell.duration}${spell.concentration ? ", concentration" : ""})`;
  return { text };
}
