import type { Combatant, MapToken, Message, Mods } from "../types";
import { presetToSheet } from "./srd";

export const COLORS = {
  demon: "#caa0a0",
  wolf: "#b9b0a0",
  lazarus: "#caa6c9",
  ogre: "#c2b39a",
  orc: "#9fb0a0",
  goblin: "#a8c2a0",
  bolos: "#b3a6c2",
  harriet: "#c2a6a0",
};

export const MODS: Record<string, Mods> = {
  lazarus: { str: -1, dex: 2, con: 2, int: 1, wis: 1, cha: 4, prof: 3 },
  harriet: { str: 0, dex: 3, con: 1, int: 0, wis: 2, cha: 1, prof: 3 },
};

export const seedCombatants: Combatant[] = [
  { id: "demon", name: "Horned Demon", emoji: "👹", ac: 16, hp: 8, max: 20, cr: "3CR", init: 21, color: COLORS.demon },
  { id: "wolf", name: "Wolf (Summoned)", emoji: "🐺", ac: 13, hp: 12, max: 12, cr: "2CR", init: 18, color: COLORS.wolf },
  { id: "lazarus", name: "Lazarus", emoji: "🧝", ac: 16, hp: 23, max: 30, cr: "", init: 17, color: COLORS.lazarus, player: true, race: "Tiefling Warlock", sheet: presetToSheet("Warlock") },
  { id: "ogre", name: "Ogre", emoji: "👹", ac: 16, hp: 30, max: 30, cr: "2CR", init: 14, color: COLORS.ogre },
  { id: "orc", name: "Gray Orc", emoji: "🧌", ac: 14, hp: 20, max: 22, cr: "1CR", init: 13, color: COLORS.orc },
  { id: "goblinc", name: "Goblin (C)", emoji: "👺", ac: 12, hp: 8, max: 8, cr: "1/2CR", init: 11, color: COLORS.goblin },
  { id: "bolos", name: "Bolos", emoji: "🧙", ac: 18, hp: 24, max: 36, cr: "", init: 8, color: COLORS.bolos },
  { id: "harriet", name: "Harriet", emoji: "🧝", ac: 13, hp: 15, max: 20, cr: "", init: 4, color: COLORS.harriet, player: true, race: "Human Ranger", sheet: presetToSheet("Ranger") },
  { id: "goblins", name: "Goblin (S)", emoji: "👺", ac: 12, hp: 8, max: 8, cr: "1/2CR", init: 21, color: COLORS.goblin },
];

export const seedTokens: MapToken[] = [
  { ref: "lazarus", cx: 9, cy: 7 },
  { ref: "wolf", cx: 11, cy: 6 },
  { ref: "ogre", cx: 13, cy: 8 },
  { ref: "goblinc", cx: 15, cy: 10 },
  { ref: "goblins", cx: 16, cy: 11 },
  { ref: "demon", cx: 7, cy: 5 },
];

export const seedMessages: Message[] = [
  { chan: "Scene", who: "Wolf (Summoned)", emoji: "🐺", text: "Melee Weapon Attack: {17} to hit, reach 5 ft, one creature. {4} piercing damage." },
  { chan: "Scene", who: "Wolf (Summoned)", emoji: "🐺", text: "Bite {14} to hit {11} dmg" },
  { chan: "Scene", sys: true, text: "arcane-lizard joined the scene" },
  { chan: "Scene", who: "Lazarus", emoji: "🧝", text: "Spell attack {14} to hit.", mine: true },
  { chan: "Scene", who: "Ogre", emoji: "👹", text: "The ogre tosses a large rock! {23} to hit for {14} bludgeoning damage." },
  { chan: "Scene", who: "Ogre", emoji: "👹", text: "The ogre swings his club {23} to hit for {14} bludgeoning damage." },
  { chan: "General", sys: true, text: "Welcome to your table. May your rolls be ever high." },
];

export const TOKCOLORS = ["#7aa37a", "#caa6c9", "#b3a6c2", "#c2a6a0", "#a8c2a0", "#c2b39a"];
