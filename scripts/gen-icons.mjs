// Bundle a curated set of game-icons.net icons (CC BY 3.0) as SVG path data.
// Run from onlyrpg-app/:  node scripts/gen-icons.mjs   (Node 18+, needs network)
// Writes src/data/icons.json ({ key: pathData }). Attribution: see CREDITS.md.

import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const RAW = "https://raw.githubusercontent.com/game-icons/icons/master/";

// key -> "author/name" (game-icons). Missing/renamed ones are skipped (the app
// falls back to the original emoji for any key that isn't present).
const ICONS = {
  // monster types & creatures
  humanoid: "delapouite/character",
  beast: "lorc/paw",
  wolf: "lorc/direwolf",
  dragon: "lorc/dragon-head",
  skull: "lorc/fanged-skull",
  zombie: "lorc/shambling-zombie",
  goblin: "delapouite/goblin-head",
  orc: "delapouite/orc-head",
  ogre: "lorc/ogre",
  giant: "delapouite/brute",
  spider: "lorc/hanging-spider",
  bear: "delapouite/bear-head",
  rat: "lorc/mouse",
  bat: "lorc/bat-wing",
  owl: "lorc/owl",
  imp: "lorc/imp",
  demon: "lorc/daemon-skull",
  devil: "delapouite/devil-mask",
  ghost: "lorc/ghost",
  troll: "lorc/troll",
  lizard: "lorc/lizardman",
  snake: "lorc/snake",
  ooze: "delapouite/jelly",
  golem: "delapouite/golem-head",
  plant: "delapouite/carnivorous-plant",
  eye: "lorc/eyestalk",
  octopus: "lorc/octopus",
  hydra: "lorc/hydra",
  fairy: "lorc/fairy",
  cultist: "lorc/cultist",
  cowled: "lorc/cowled",
  guard: "delapouite/guards",
  knight: "delapouite/black-knight-helm",
  crown: "lorc/crowned-skull",
  fire: "lorc/fluffy-flame",
  // classes
  barbarian: "delapouite/barbarian",
  swords: "lorc/crossed-swords",
  bow: "lorc/bowman",
  wizardhat: "lorc/pointy-hat",
  magic: "lorc/magic-swirl",
  orb: "lorc/crystal-ball",
  holy: "lorc/enlightenment",
  music: "lorc/music-spell",
  shield: "lorc/edged-shield",
  fist: "lorc/fist",
  // conditions
  poison: "lorc/poison-bottle",
  stun: "lorc/knockout",
  prone: "lorc/foot-trip",
  restrained: "lorc/imprisoned",
  blind: "delapouite/blindfold",
  fear: "lorc/despair",
  invisible: "delapouite/invisible",
  brain: "lorc/brain",
  // UI
  book: "lorc/book-cover",
  scroll: "lorc/scroll-unfurled",
  d20: "delapouite/dice-twenty-faces-twenty",
};

function extractPath(svg) {
  const all = [...svg.matchAll(/<path[^>]*\sd="([^"]+)"/g)].map((m) => m[1]);
  // first non-background path (background is the 512×512 rect)
  return all.find((d) => !d.startsWith("M0 0h512")) || null;
}

async function main() {
  const out = {};
  let ok = 0;
  let miss = 0;
  for (const [key, path] of Object.entries(ICONS)) {
    try {
      const res = await fetch(RAW + path + ".svg");
      if (!res.ok) {
        console.warn(`  ${res.status} ${key} (${path})`);
        miss++;
        continue;
      }
      const d = extractPath(await res.text());
      if (!d) {
        console.warn(`  no path ${key} (${path})`);
        miss++;
        continue;
      }
      out[key] = d;
      ok++;
    } catch (e) {
      console.warn(`  error ${key}: ${e.message}`);
      miss++;
    }
  }
  const file = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "data", "icons.json");
  await writeFile(file, JSON.stringify(out) + "\n");
  console.log(`Wrote ${ok} icons (${miss} skipped) → ${file}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
