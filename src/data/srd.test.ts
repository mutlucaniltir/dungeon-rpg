import { describe, expect, it } from "vitest";
import {
  hitDieAvg,
  hitDieSize,
  hpForClasses,
  multiclassSlots,
  profForLevel,
  slotsForClasses,
  slotsForClassLevel,
  totalLevel,
  XP_FOR_LEVEL,
} from "./srd";
import { abilityMod, passiveScore } from "../types";

describe("abilityMod", () => {
  it("matches the 5e score-to-modifier table", () => {
    expect(abilityMod(10)).toBe(0);
    expect(abilityMod(11)).toBe(0);
    expect(abilityMod(8)).toBe(-1);
    expect(abilityMod(7)).toBe(-2);
    expect(abilityMod(15)).toBe(2);
    expect(abilityMod(20)).toBe(5);
    expect(abilityMod(1)).toBe(-5);
  });
});

describe("profForLevel", () => {
  it("steps up every four levels per SRD", () => {
    expect([1, 2, 3, 4].map(profForLevel)).toEqual([2, 2, 2, 2]);
    expect([5, 8].map(profForLevel)).toEqual([3, 3]);
    expect([9, 12].map(profForLevel)).toEqual([4, 4]);
    expect([13, 16].map(profForLevel)).toEqual([5, 5]);
    expect([17, 20].map(profForLevel)).toEqual([6, 6]);
  });

  it("never drops below +2 for sub-1 input", () => {
    expect(profForLevel(0)).toBe(2);
  });
});

describe("hitDieAvg", () => {
  it("returns the per-class average HP after level 1", () => {
    expect(hitDieAvg("Barbarian")).toBe(7); // d12
    expect(hitDieAvg("Fighter")).toBe(6); // d10
    expect(hitDieAvg("Paladin")).toBe(6);
    expect(hitDieAvg("Wizard")).toBe(4); // d6
    expect(hitDieAvg("Rogue")).toBe(5); // d8 default
  });
});

describe("hitDieSize", () => {
  it("returns the hit-die faces per class", () => {
    expect(hitDieSize("Barbarian")).toBe(12);
    expect(hitDieSize("Fighter")).toBe(10);
    expect(hitDieSize("Ranger")).toBe(10);
    expect(hitDieSize("Wizard")).toBe(6);
    expect(hitDieSize("Cleric")).toBe(8); // default
  });
});

describe("passiveScore", () => {
  it("is 10 plus the modifier", () => {
    expect(passiveScore(0)).toBe(10);
    expect(passiveScore(5)).toBe(15);
    expect(passiveScore(-2)).toBe(8);
  });
});

describe("XP_FOR_LEVEL", () => {
  it("matches the 5e milestone table at key levels", () => {
    expect(XP_FOR_LEVEL[1]).toBe(0);
    expect(XP_FOR_LEVEL[5]).toBe(6500);
    expect(XP_FOR_LEVEL[16]).toBe(195000);
    expect(XP_FOR_LEVEL[20]).toBe(355000);
  });

  it("increases monotonically", () => {
    for (let l = 2; l <= 20; l++) expect(XP_FOR_LEVEL[l]).toBeGreaterThanOrEqual(XP_FOR_LEVEL[l - 1]);
  });
});

describe("multiclass", () => {
  it("sums total level across classes", () => {
    expect(totalLevel([{ name: "Barbarian", level: 3 }, { name: "Wizard", level: 1 }])).toBe(4);
  });

  it("single class delegates to its own table (half caster keeps progression)", () => {
    expect(slotsForClasses([{ name: "Paladin", level: 5 }])).toEqual({ "1": { max: 4 }, "2": { max: 2 } });
  });

  it("combines caster levels for spell slots (full + full)", () => {
    // Wizard 2 + Cleric 2 = caster level 4 -> full table row [4,3]
    expect(multiclassSlots([{ name: "Wizard", level: 2 }, { name: "Cleric", level: 2 }])).toEqual({
      "1": { max: 4 },
      "2": { max: 3 },
    });
  });

  it("counts half casters as floor(level/2) toward the caster level", () => {
    // Paladin 2 (->1) + Sorcerer 4 = caster level 5 -> [4,3,2]
    expect(multiclassSlots([{ name: "Paladin", level: 2 }, { name: "Sorcerer", level: 4 }])).toEqual({
      "1": { max: 4 },
      "2": { max: 3 },
      "3": { max: 2 },
    });
  });

  it("totals HP: max hit die on the first level, averages after, + CON each level", () => {
    // Barbarian 1 (d12 max 12) + Wizard 1 (avg d6 = 4), CON 0
    expect(hpForClasses([{ name: "Barbarian", level: 1 }, { name: "Wizard", level: 1 }], 0)).toBe(16);
    // +2 CON over 2 levels => +4
    expect(hpForClasses([{ name: "Barbarian", level: 1 }, { name: "Wizard", level: 1 }], 2)).toBe(20);
  });
});

describe("slotsForClassLevel", () => {
  it("gives a full caster its SRD slots", () => {
    expect(slotsForClassLevel("Wizard", 1)).toEqual({ "1": { max: 2 } });
    expect(slotsForClassLevel("Wizard", 5)).toEqual({
      "1": { max: 4 },
      "2": { max: 3 },
      "3": { max: 2 },
    });
  });

  it("gives a half caster nothing at level 1, slots from level 2", () => {
    expect(slotsForClassLevel("Paladin", 1)).toEqual({});
    expect(slotsForClassLevel("Paladin", 5)).toEqual({ "1": { max: 4 }, "2": { max: 2 } });
  });

  it("models warlock pact magic (few slots at the highest known level)", () => {
    expect(slotsForClassLevel("Warlock", 1)).toEqual({ "1": { max: 1 } });
    expect(slotsForClassLevel("Warlock", 5)).toEqual({ "3": { max: 2 } });
    expect(slotsForClassLevel("Warlock", 11)).toEqual({ "5": { max: 3 } });
  });

  it("gives non-casters no slots", () => {
    expect(slotsForClassLevel("Fighter", 20)).toEqual({});
  });
});
