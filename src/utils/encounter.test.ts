import { describe, expect, it } from "vitest";
import { difficulty, encounterMultiplier, partyThresholds } from "./encounter";

describe("partyThresholds", () => {
  it("matches the DMG table for a single level-1 character", () => {
    expect(partyThresholds([1])).toEqual({ easy: 25, medium: 50, hard: 75, deadly: 100 });
  });

  it("sums per-character thresholds across the party", () => {
    // Four level-5 PCs: row [250, 500, 750, 1100] x4.
    expect(partyThresholds([5, 5, 5, 5])).toEqual({
      easy: 1000,
      medium: 2000,
      hard: 3000,
      deadly: 4400,
    });
  });

  it("clamps levels into the 1..20 range", () => {
    expect(partyThresholds([0])).toEqual(partyThresholds([1]));
    expect(partyThresholds([99])).toEqual(partyThresholds([20]));
  });
});

describe("encounterMultiplier", () => {
  it("follows the DMG count breakpoints", () => {
    expect(encounterMultiplier(1)).toBe(1);
    expect(encounterMultiplier(2)).toBe(1.5);
    expect(encounterMultiplier(3)).toBe(2);
    expect(encounterMultiplier(6)).toBe(2);
    expect(encounterMultiplier(7)).toBe(2.5);
    expect(encounterMultiplier(11)).toBe(3);
    expect(encounterMultiplier(15)).toBe(4);
  });

  it("treats an empty group as a single-monster multiplier", () => {
    expect(encounterMultiplier(0)).toBe(1);
  });
});

describe("difficulty", () => {
  const t = partyThresholds([3, 3, 3, 3]); // easy 300, medium 600, hard 900, deadly 1600

  it("returns Trivial when there is no party", () => {
    expect(difficulty(5000, { easy: 0, medium: 0, hard: 0, deadly: 0 })).toBe("Trivial");
  });

  it("classifies by the highest threshold met", () => {
    expect(difficulty(100, t)).toBe("Trivial");
    expect(difficulty(300, t)).toBe("Easy");
    expect(difficulty(700, t)).toBe("Medium");
    expect(difficulty(900, t)).toBe("Hard");
    expect(difficulty(1600, t)).toBe("Deadly");
    expect(difficulty(99999, t)).toBe("Deadly");
  });
});
