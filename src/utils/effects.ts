// Aggregate a combatant's active effects into numbers + dice the rules engine reads.
// Adv/dis from multiple effects cancel per 5e (any adv + any dis = straight roll).

import type { AdvMode, Combatant } from "../types";

export interface EffectAgg {
  ac: number;
  attack: number;
  damage: number;
  save: number;
  check: number;
  attackAdv: AdvMode;
  saveAdv: AdvMode;
  incoming: AdvMode;
  attackDice: string[];
  saveDice: string[];
  damageDice: string[];
  checkDice: string[];
}

function resolve(adv: boolean, dis: boolean): AdvMode {
  return adv && dis ? null : adv ? "adv" : dis ? "dis" : null;
}

export function aggregateEffects(c?: Combatant): EffectAgg {
  const agg: EffectAgg = {
    ac: 0, attack: 0, damage: 0, save: 0, check: 0,
    attackAdv: null, saveAdv: null, incoming: null,
    attackDice: [], saveDice: [], damageDice: [], checkDice: [],
  };
  const fx = c?.effects ?? [];
  let aAdv = false, aDis = false, sAdv = false, sDis = false, iAdv = false, iDis = false;
  for (const e of fx) {
    agg.ac += e.ac ?? 0;
    agg.attack += e.attack ?? 0;
    agg.damage += e.damage ?? 0;
    agg.save += e.save ?? 0;
    agg.check += e.check ?? 0;
    if (e.attackDice) agg.attackDice.push(e.attackDice);
    if (e.saveDice) agg.saveDice.push(e.saveDice);
    if (e.damageDice) agg.damageDice.push(e.damageDice);
    if (e.checkDice) agg.checkDice.push(e.checkDice);
    if (e.attackAdv === "adv") aAdv = true;
    if (e.attackAdv === "dis") aDis = true;
    if (e.saveAdv === "adv") sAdv = true;
    if (e.saveAdv === "dis") sDis = true;
    if (e.incoming === "adv") iAdv = true;
    if (e.incoming === "dis") iDis = true;
  }
  agg.attackAdv = resolve(aAdv, aDis);
  agg.saveAdv = resolve(sAdv, sDis);
  agg.incoming = resolve(iAdv, iDis);
  return agg;
}

export function effectiveAC(c: Combatant): number {
  return c.ac + aggregateEffects(c).ac;
}

// Returns true if the combatant's conditions cause an automatic failure on the
// given ability saving throw. 5e: paralyzed/petrified/stunned/unconscious → auto-fail STR/DEX.
export function conditionAutoFail(c: Combatant, ability: string): boolean {
  if (!["str", "dex"].includes(ability)) return false;
  return (c.status ?? []).some((s) =>
    ["paralyzed", "petrified", "stunned", "unconscious"].includes(s)
  );
}

// Returns adv/dis on saving throws imposed by conditions (restrained → dis on DEX saves).
export function conditionSaveAdv(c: Combatant, ability: string): { adv: boolean; dis: boolean; notes: string[] } {
  const st = c.status ?? [];
  const notes: string[] = [];
  let adv = false, dis = false;
  if (ability === "dex" && st.includes("restrained")) {
    dis = true;
    notes.push("restrained: dis DEX save");
  }
  return { adv, dis, notes };
}
