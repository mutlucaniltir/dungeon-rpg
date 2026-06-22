// Small builders for the rules-engine tests.

import type { ActiveEffect, Combatant, Sheet, SheetAttack } from "../types";
import { emptySheet } from "../types";

export function makeSheet(over: Partial<Sheet> = {}): Sheet {
  return { ...emptySheet(), ...over };
}

export function makeCombatant(over: Partial<Combatant> = {}): Combatant {
  return {
    id: over.id ?? "c1",
    name: over.name ?? "Tester",
    emoji: "🧝",
    ac: 15,
    hp: 20,
    max: 20,
    cr: "1",
    init: 0,
    color: "#888",
    status: [],
    effects: [],
    ...over,
  };
}

export function makeAttack(over: Partial<SheetAttack> = {}): SheetAttack {
  return {
    id: "a1",
    name: "Longsword",
    ability: "str",
    proficient: true,
    dmg: "1d8",
    dmgType: "slashing",
    addAbilityToDmg: true,
    ...over,
  };
}

export function effect(over: Partial<ActiveEffect> = {}): ActiveEffect {
  return { id: "e" + Math.random().toString(36).slice(2), name: "Test", rounds: null, ...over };
}
