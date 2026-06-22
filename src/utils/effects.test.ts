import { describe, expect, it } from "vitest";
import { aggregateEffects, effectiveAC } from "./effects";
import { effect, makeCombatant } from "../test/fixtures";

describe("aggregateEffects", () => {
  it("returns zeros for a combatant with no effects", () => {
    const agg = aggregateEffects(makeCombatant());
    expect(agg).toMatchObject({ ac: 0, attack: 0, damage: 0, save: 0, check: 0 });
    expect(agg.attackAdv).toBeNull();
  });

  it("sums numeric bonuses across effects", () => {
    const c = makeCombatant({
      effects: [
        effect({ name: "Shield", ac: 5 }),
        effect({ name: "Bless", attack: 2, save: 2 }),
        effect({ name: "Magic Weapon", attack: 1, damage: 1 }),
      ],
    });
    const agg = aggregateEffects(c);
    expect(agg.ac).toBe(5);
    expect(agg.attack).toBe(3);
    expect(agg.damage).toBe(1);
    expect(agg.save).toBe(2);
  });

  it("grants advantage from a single source", () => {
    const c = makeCombatant({ effects: [effect({ attackAdv: "adv" })] });
    expect(aggregateEffects(c).attackAdv).toBe("adv");
  });

  it("cancels advantage and disadvantage to a straight roll (5e rule)", () => {
    const c = makeCombatant({
      effects: [effect({ attackAdv: "adv" }), effect({ attackAdv: "dis" })],
    });
    expect(aggregateEffects(c).attackAdv).toBeNull();
  });

  it("keeps the adv/dis channels independent", () => {
    const c = makeCombatant({
      effects: [effect({ attackAdv: "adv", saveAdv: "dis", incoming: "adv" })],
    });
    const agg = aggregateEffects(c);
    expect(agg.attackAdv).toBe("adv");
    expect(agg.saveAdv).toBe("dis");
    expect(agg.incoming).toBe("adv");
  });
});

describe("effectiveAC", () => {
  it("adds the AC effect bonus to base AC", () => {
    const c = makeCombatant({ ac: 15, effects: [effect({ name: "Shield", ac: 5 })] });
    expect(effectiveAC(c)).toBe(20);
  });

  it("equals base AC with no effects", () => {
    expect(effectiveAC(makeCombatant({ ac: 13 }))).toBe(13);
  });
});
