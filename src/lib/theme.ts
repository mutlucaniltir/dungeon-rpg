// Theme system (Phase 2). Palettes live as CSS variable triplets in index.css,
// keyed by a `data-theme` attribute on <html>. This module just owns the list,
// the persisted choice, and applying it. Default is the dark Obsidian Arcane.

export const THEMES = [
  { id: "obsidian", label: "Obsidian Arcane", dark: true },
  { id: "parchment", label: "Old Tome", dark: false },
  { id: "astral", label: "Astral Codex", dark: true },
  { id: "emerald", label: "Emerald Grimoire", dark: true },
  { id: "blood", label: "Blood & Iron", dark: true },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];

// Colors for the Konva map canvas, which can't read CSS variables. Grid lines
// must stay readable over the (now dark) bare map background per theme.
export const CANVAS: Record<ThemeId, { grid: string }> = {
  obsidian: { grid: "rgba(165,150,200,0.20)" },
  parchment: { grid: "rgba(70,60,48,0.18)" },
  astral: { grid: "rgba(150,172,212,0.20)" },
  emerald: { grid: "rgba(165,194,176,0.18)" },
  blood: { grid: "rgba(195,172,168,0.18)" },
};

const KEY = "onlyrpg.theme";
const DEFAULT: ThemeId = "obsidian";

export function getTheme(): ThemeId {
  try {
    const v = localStorage.getItem(KEY);
    if (THEMES.some((t) => t.id === v)) return v as ThemeId;
  } catch {
    /* ignore */
  }
  return DEFAULT;
}

export function applyTheme(id: ThemeId) {
  document.documentElement.dataset.theme = id;
  try {
    localStorage.setItem(KEY, id);
  } catch {
    /* ignore */
  }
}
