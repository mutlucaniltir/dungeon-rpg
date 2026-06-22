// Deterministic dice for tests. The rules engine rolls via `rollDie`, which is
// `Math.floor(Math.random() * sides) + 1`, so by controlling Math.random we can
// force exact die results and assert on the engine's arithmetic & branching.

import { vi } from "vitest";

// Queue the values Math.random() will return, one per call (the last value
// repeats once the queue is exhausted). Returns the spy for restore.
export function queueRandom(values: number[]) {
  let i = 0;
  return vi.spyOn(Math, "random").mockImplementation(() => {
    const v = values[Math.min(i, values.length - 1)];
    i += 1;
    return v;
  });
}

// The Math.random() fraction that makes rollDie(sides) return exactly `value`.
// e.g. die(20, 20) => a natural 20; die(1, 20) => a natural 1.
export const die = (value: number, sides: number): number => (value - 0.5) / sides;
