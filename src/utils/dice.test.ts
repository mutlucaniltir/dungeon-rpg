import { afterEach, describe, expect, it, vi } from "vitest";
import { evalExpr, rollDie } from "./dice";
import { die, queueRandom } from "../test/random";

afterEach(() => vi.restoreAllMocks());

describe("rollDie", () => {
  it("stays within [1, sides]", () => {
    for (let i = 0; i < 500; i++) {
      const r = rollDie(20);
      expect(r).toBeGreaterThanOrEqual(1);
      expect(r).toBeLessThanOrEqual(20);
    }
  });

  it("hits both extremes for the given Math.random bounds", () => {
    queueRandom([0]); // -> 1
    expect(rollDie(6)).toBe(1);
    vi.restoreAllMocks();
    queueRandom([0.999999]); // -> sides
    expect(rollDie(6)).toBe(6);
  });
});

describe("evalExpr", () => {
  it("adds flat literals", () => {
    expect(evalExpr("2 + 3", {}).total).toBe(5);
  });

  it("resolves named modifiers case-insensitively", () => {
    expect(evalExpr("1 + DEX + prof", { dex: 3, prof: 2 }).total).toBe(6);
  });

  it("treats unknown modifiers as zero", () => {
    const r = evalExpr("5 + mystery", {});
    expect(r.total).toBe(5);
    expect(r.detail).toContain("mystery(0)");
  });

  it("handles subtraction", () => {
    expect(evalExpr("10 - 4 - dex", { dex: 2 }).total).toBe(4);
  });

  it("rolls dice deterministically and reports each die", () => {
    queueRandom([die(4, 6), die(5, 6)]); // 2d6 -> 4, 5
    const r = evalExpr("2d6 + 1", {});
    expect(r.total).toBe(10);
    expect(r.detail).toContain("[4,5]");
  });

  it("defaults the dice count to 1 (d20 == 1d20)", () => {
    queueRandom([die(17, 20)]);
    expect(evalExpr("d20", {}).total).toBe(17);
  });
});
