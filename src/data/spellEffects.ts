import type { ActiveEffect } from "../types";

// S6 — pre-wired spell effects. When one of these spells is cast, the engine
// auto-applies the effect to the target (single) or posts a picker card (multi).
export interface SpellAutoEffect {
  effect: Omit<ActiveEffect, "id">;
  concentration: boolean;
  // "single" = apply immediately to the cast target.
  // "multi"  = post a chat card so the caster picks any number of tokens.
  targeting: "single" | "multi";
}

export const SPELL_AUTO_EFFECTS: Record<string, SpellAutoEffect> = {
  bless: {
    effect: { name: "Bless", rounds: 100, attackDice: "1d4", saveDice: "1d4", concentration: true },
    concentration: true,
    targeting: "multi",
  },
  bane: {
    effect: { name: "Bane", rounds: 100, attack: -2, save: -2, concentration: true },
    concentration: true,
    targeting: "multi",
  },
  haste: {
    effect: { name: "Haste", rounds: 10, ac: 2, saveAdv: "adv", concentration: true },
    concentration: true,
    targeting: "single",
  },
  slow: {
    effect: { name: "Slow", rounds: 10, ac: -2, attackAdv: "dis", concentration: true },
    concentration: true,
    targeting: "single",
  },
  "hold-person": {
    effect: { name: "Hold Person", rounds: 10, incoming: "adv", grantConditions: ["paralyzed"], concentration: true },
    concentration: true,
    targeting: "single",
  },
  "hold-monster": {
    effect: { name: "Hold Monster", rounds: 10, incoming: "adv", grantConditions: ["paralyzed"], concentration: true },
    concentration: true,
    targeting: "single",
  },
  "faerie-fire": {
    effect: { name: "Faerie Fire", rounds: 10, incoming: "adv", concentration: true },
    concentration: true,
    targeting: "multi",
  },
  "hex": {
    effect: { name: "Hex", rounds: 10, damageDice: "1d6", concentration: true },
    concentration: true,
    targeting: "single",
  },
  "hunters-mark": {
    effect: { name: "Hunter's Mark", rounds: 10, damageDice: "1d6", concentration: true },
    concentration: true,
    targeting: "single",
  },
  "entangle": {
    effect: { name: "Entangle", rounds: 10, attackAdv: "dis", concentration: true },
    concentration: true,
    targeting: "multi",
  },
};
