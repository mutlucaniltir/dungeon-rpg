// 5e encounter-difficulty math (DMG p.82): per-character XP thresholds by level,
// the encounter-size multiplier, and a difficulty verdict.

export interface Thresholds {
  easy: number;
  medium: number;
  hard: number;
  deadly: number;
}

// [easy, medium, hard, deadly] per character, indexed by level (1..20).
const TABLE: [number, number, number, number][] = [
  [0, 0, 0, 0], // index 0 unused
  [25, 50, 75, 100],
  [50, 100, 150, 200],
  [75, 150, 225, 400],
  [125, 250, 375, 500],
  [250, 500, 750, 1100],
  [300, 600, 900, 1400],
  [350, 750, 1100, 1700],
  [450, 900, 1400, 2100],
  [550, 1100, 1600, 2400],
  [600, 1200, 1900, 2800],
  [800, 1600, 2400, 3600],
  [1000, 2000, 3000, 4500],
  [1100, 2200, 3400, 5100],
  [1250, 2500, 3800, 5700],
  [1400, 2800, 4300, 6400],
  [1600, 3200, 4800, 7200],
  [2000, 3900, 5900, 8800],
  [2100, 4200, 6300, 9500],
  [2400, 4900, 7300, 10900],
  [2800, 5700, 8500, 12700],
];

export function partyThresholds(levels: number[]): Thresholds {
  const t: Thresholds = { easy: 0, medium: 0, hard: 0, deadly: 0 };
  for (const lvl of levels) {
    const row = TABLE[Math.max(1, Math.min(20, Math.round(lvl)))];
    t.easy += row[0];
    t.medium += row[1];
    t.hard += row[2];
    t.deadly += row[3];
  }
  return t;
}

export function encounterMultiplier(monsterCount: number): number {
  if (monsterCount <= 1) return 1;
  if (monsterCount === 2) return 1.5;
  if (monsterCount <= 6) return 2;
  if (monsterCount <= 10) return 2.5;
  if (monsterCount <= 14) return 3;
  return 4;
}

export type Difficulty = "Trivial" | "Easy" | "Medium" | "Hard" | "Deadly";

export function difficulty(adjustedXp: number, t: Thresholds): Difficulty {
  if (t.deadly === 0) return "Trivial"; // no party to gauge against
  if (adjustedXp >= t.deadly) return "Deadly";
  if (adjustedXp >= t.hard) return "Hard";
  if (adjustedXp >= t.medium) return "Medium";
  if (adjustedXp >= t.easy) return "Easy";
  return "Trivial";
}
