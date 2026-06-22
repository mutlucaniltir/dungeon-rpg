import { afterEach, describe, expect, it, vi } from "vitest";
import {
  attackConditionAdv,
  combineAdv,
  resolveAttack,
  resolveSpell,
  spellAttackMod,
  spellSaveDC,
} from "./combat";
import { emptySheet } from "../types";
import type { MessageMeta, Sheet } from "../types";
import type { SrdSpell } from "../data/srd";
import { effect, makeAttack, makeCombatant, makeSheet } from "../test/fixtures";
import { die, queueRandom } from "../test/random";

afterEach(() => vi.restoreAllMocks());

// The HP delta an action proposes (negative = damage, positive = healing).
const hpDelta = (meta?: MessageMeta): number | undefined =>
  meta && meta.type === "hp" ? meta.delta : undefined;

// A fighter with STR 16 (+3) and proficiency +2 wielding a proficient longsword.
const sheet = (over: Partial<Sheet> = {}): Sheet =>
  makeSheet({ abilities: { ...emptySheet().abilities, str: 16 }, prof: 2, ...over });

describe("resolveAttack", () => {
  it("hits when d20 + mods >= AC and applies STR to damage", () => {
    queueRandom([die(15, 20), die(5, 8)]); // to-hit 15 (+5 = 20), damage 1d8 -> 5
    const r = resolveAttack(
      makeCombatant({ sheet: sheet() }),
      makeCombatant({ id: "t", name: "Goblin", ac: 15 }),
      makeAttack(),
      null,
    );
    expect(r.text).toContain("= {20} vs AC 15");
    expect(r.text).toContain("HIT!");
    expect(r.meta).toMatchObject({ type: "hp", target: "t", delta: -8 }); // 5 + 3 STR
  });

  it("misses when the total is below AC and proposes no damage", () => {
    queueRandom([die(2, 20)]); // 2 + 5 = 7 vs AC 15
    const r = resolveAttack(
      makeCombatant({ sheet: sheet() }),
      makeCombatant({ id: "t", name: "Goblin", ac: 15 }),
      makeAttack(),
      null,
    );
    expect(r.text).toContain("miss");
    expect(r.meta).toBeUndefined();
  });

  it("crits on a natural 20, doubling the damage dice", () => {
    queueRandom([die(20, 20), die(4, 8), die(4, 8)]); // crit -> 2d8 = 8
    const r = resolveAttack(
      makeCombatant({ sheet: sheet() }),
      makeCombatant({ id: "t", name: "Goblin", ac: 99 }), // crit hits regardless of AC
      makeAttack(),
      null,
    );
    expect(r.text).toContain("CRITICAL HIT");
    expect(hpDelta(r.meta)).toBe(-(8 + 3)); // 2d8=8 + STR 3
  });

  it("always misses on a natural 1, even with a huge bonus", () => {
    queueRandom([die(1, 20)]);
    const r = resolveAttack(
      makeCombatant({ sheet: sheet({ prof: 10 }) }),
      makeCombatant({ id: "t", name: "Goblin", ac: 1 }),
      makeAttack(),
      null,
    );
    expect(r.text).toContain("natural 1, MISS");
    expect(r.meta).toBeUndefined();
  });

  it("compares against the target's effective AC (Shield effect)", () => {
    queueRandom([die(12, 20)]); // 12 + 5 = 17
    const target = makeCombatant({ id: "t", name: "Mage", ac: 15, effects: [effect({ ac: 5 })] });
    const r = resolveAttack(makeCombatant({ sheet: sheet() }), target, makeAttack(), null);
    expect(r.text).toContain("vs AC 20"); // 15 + 5
    expect(r.text).toContain("miss"); // 17 < 20
  });

  it("adds the attacker's effect bonuses to hit and damage", () => {
    queueRandom([die(10, 20), die(5, 8)]); // 10 + 5 base + 2 effect = 17
    const attacker = makeCombatant({
      sheet: sheet(),
      effects: [effect({ name: "Bless+MW", attack: 2, damage: 3 })],
    });
    const r = resolveAttack(attacker, makeCombatant({ id: "t", ac: 15 }), makeAttack(), null);
    expect(r.text).toContain("+7 = {19} vs AC 15"); // d20 10 + STR 3 + prof 2 + effect 2
    expect(hpDelta(r.meta)).toBe(-(5 + 3 + 3)); // dice + STR + effect damage
  });

  it("rolls two dice on advantage and keeps the higher", () => {
    queueRandom([die(3, 20), die(18, 20), die(5, 8)]); // adv -> 18
    const r = resolveAttack(
      makeCombatant({ sheet: sheet() }),
      makeCombatant({ id: "t", ac: 15 }),
      makeAttack(),
      "adv",
    );
    expect(r.text).toContain("= {23} vs AC 15"); // 18 + 5
    expect(r.text).toContain("↑");
  });
});

describe("attackConditionAdv", () => {
  const A = makeCombatant({ id: "a" });
  const T = makeCombatant({ id: "t" });

  it("grants advantage when the attacker is invisible", () => {
    expect(attackConditionAdv({ ...A, status: ["invisible"] }, T, false).adv).toBe(true);
  });

  it("imposes disadvantage when the attacker is prone/restrained", () => {
    expect(attackConditionAdv({ ...A, status: ["restrained"] }, T, false).dis).toBe(true);
  });

  it("gives advantage vs a prone target in melee but disadvantage at range", () => {
    expect(attackConditionAdv(A, { ...T, status: ["prone"] }, false).adv).toBe(true);
    expect(attackConditionAdv(A, { ...T, status: ["prone"] }, true).dis).toBe(true);
  });

  it("gives advantage vs blinded/restrained/stunned targets", () => {
    expect(attackConditionAdv(A, { ...T, status: ["stunned"] }, false).adv).toBe(true);
  });
});

describe("combineAdv", () => {
  it("returns adv when only advantage sources exist", () => {
    expect(combineAdv(null, { adv: true, dis: false, notes: [] }).mode).toBe("adv");
  });

  it("cancels to a straight roll when adv and dis are both present", () => {
    const r = combineAdv("adv", { adv: false, dis: true, notes: [] });
    expect(r.mode).toBeNull();
    expect(r.notes).toContain("cancel → normal");
  });

  it("respects a manual disadvantage choice", () => {
    expect(combineAdv("dis", { adv: false, dis: false, notes: [] }).mode).toBe("dis");
  });
});

describe("spell DC & attack mod", () => {
  const caster = makeSheet({
    abilities: { ...emptySheet().abilities, wis: 16 },
    prof: 3,
    spellAbility: "wis",
  });

  it("computes save DC = 8 + prof + ability mod", () => {
    expect(spellSaveDC(caster)).toBe(8 + 3 + 3);
  });

  it("computes attack mod = prof + ability mod", () => {
    expect(spellAttackMod(caster)).toBe(3 + 3);
  });
});

describe("resolveSpell", () => {
  const casterSheet = makeSheet({
    abilities: { ...emptySheet().abilities, wis: 16 },
    prof: 3,
    spellAbility: "wis",
  });

  const fireball: SrdSpell = {
    id: "fireball",
    name: "Fireball",
    level: 3,
    school: "evocation",
    classes: ["Wizard"],
    time: "1 action",
    range: "150 ft",
    components: "V,S,M",
    duration: "Instantaneous",
    desc: "",
    save: "dex",
    saveSuccess: "half",
    dmg: { type: "fire", atSlot: { "3": "8d6" } },
  };

  const firebolt: SrdSpell = {
    id: "fire-bolt",
    name: "Fire Bolt",
    level: 0,
    school: "evocation",
    classes: ["Wizard"],
    time: "1 action",
    range: "120 ft",
    components: "V,S",
    duration: "Instantaneous",
    desc: "",
    attack: "ranged",
    dmg: { type: "fire", atChar: { "1": "1d10" } },
  };

  const cureWounds: SrdSpell = {
    id: "cure-wounds",
    name: "Cure Wounds",
    level: 1,
    school: "evocation",
    classes: ["Cleric"],
    time: "1 action",
    range: "Touch",
    components: "V,S",
    duration: "Instantaneous",
    desc: "",
    heal: { "1": "1d8" },
  };

  it("rolls save-spell damage and proposes it to the target", () => {
    queueRandom([die(6, 6)]); // every d6 -> 6, so 8d6 = 48
    const r = resolveSpell(
      makeCombatant({ sheet: casterSheet }),
      fireball,
      3,
      makeCombatant({ id: "t", name: "Ogre" }),
      null,
    );
    expect(r.text).toContain("DC {14} DEX save");
    expect(r.text).toContain("half damage on success");
    expect(r.meta).toMatchObject({ type: "hp", target: "t", delta: -48 });
  });

  it("makes a spell attack roll and crits on a natural 20", () => {
    queueRandom([die(20, 20), die(7, 10), die(7, 10)]); // crit -> 2d10 = 14
    const r = resolveSpell(
      makeCombatant({ sheet: casterSheet }),
      firebolt,
      0,
      makeCombatant({ id: "t", name: "Goblin", ac: 12 }),
      null,
    );
    expect(r.text).toContain("CRITICAL HIT");
    expect(hpDelta(r.meta)).toBe(-14);
  });

  it("returns no damage when a spell attack misses", () => {
    queueRandom([die(1, 20)]); // natural 1
    const r = resolveSpell(
      makeCombatant({ sheet: casterSheet }),
      firebolt,
      0,
      makeCombatant({ id: "t", ac: 12 }),
      null,
    );
    expect(r.text).toContain("MISS");
    expect(r.meta).toBeUndefined();
  });

  it("heals for dice + casting mod (proposed as positive HP)", () => {
    queueRandom([die(5, 8)]); // 1d8 -> 5, + WIS 3
    const r = resolveSpell(
      makeCombatant({ sheet: casterSheet }),
      cureWounds,
      1,
      makeCombatant({ id: "t", name: "Ally" }),
      null,
    );
    expect(r.meta).toMatchObject({ type: "hp", target: "t", delta: 8 });
  });

  it("refuses to cast without a sheet", () => {
    const r = resolveSpell(makeCombatant({ sheet: null }), firebolt, 0, null, null);
    expect(r.text).toContain("no spellbook");
    expect(r.meta).toBeUndefined();
  });
});
