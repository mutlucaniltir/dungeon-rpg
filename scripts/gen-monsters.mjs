// Generate src/data/monsters.json (full SRD bestiary) from the CC-BY-4.0
// 5e-bits/5e-database. Run from onlyrpg-app/:
//
//   node scripts/gen-monsters.mjs                 # fetch over the network
//   node scripts/gen-monsters.mjs <file-or-url>   # use a local JSON file or a custom URL
//
// If your network blocks raw.githubusercontent.com (common on work machines),
// open one of the SOURCES URLs in a browser, "Save as" 5e-SRD-Monsters.json,
// then run:  node scripts/gen-monsters.mjs C:\path\to\5e-SRD-Monsters.json
// Needs Node 18+ (global fetch). Safe to re-run; overwrites monsters.json.

import { writeFile, readFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const SOURCES = [
  "https://raw.githubusercontent.com/5e-bits/5e-database/main/src/2014/en/5e-SRD-Monsters.json",
  "https://cdn.jsdelivr.net/gh/5e-bits/5e-database@main/src/2014/en/5e-SRD-Monsters.json",
  // older layouts, as fallbacks
  "https://raw.githubusercontent.com/5e-bits/5e-database/main/src/2014/5e-SRD-Monsters.json",
  "https://raw.githubusercontent.com/5e-bits/5e-database/main/src/5e-SRD-Monsters.json",
];

const TYPE_EMOJI = {
  dragon: "🐲", undead: "💀", fiend: "😈", beast: "🐾", humanoid: "🧑",
  giant: "👹", aberration: "👁️", ooze: "🫧", construct: "🗿", elemental: "🔥",
  fey: "🧚", celestial: "😇", monstrosity: "🐗", plant: "🌿", swarm: "🐝",
};
const emojiFor = (type) => {
  const t = String(type || "").toLowerCase();
  for (const k of Object.keys(TYPE_EMOJI)) if (t.includes(k)) return TYPE_EMOJI[k];
  return "🐲";
};

const crStr = (cr) =>
  cr === 0.125 ? "1/8" : cr === 0.25 ? "1/4" : cr === 0.5 ? "1/2" : String(cr ?? 0);
const profByCr = (cr) =>
  cr >= 17 ? 6 : cr >= 13 ? 5 : cr >= 9 ? 4 : cr >= 5 ? 3 : 2;
const acVal = (m) => (Array.isArray(m.armor_class) && m.armor_class[0]?.value) || m.armor_class || 10;
const acNote = (m) => (Array.isArray(m.armor_class) && m.armor_class[0]?.type) || "";
const speedStr = (sp) =>
  !sp ? "" : Object.entries(sp).map(([k, v]) => (k === "walk" ? v : `${k} ${v}`)).join(", ");
const sensesStr = (s) =>
  !s ? "" : Object.entries(s).map(([k, v]) => `${k.replace(/_/g, " ")} ${v}`).join(", ");
const listStr = (a) =>
  !a || !a.length ? "" : a.map((x) => (typeof x === "string" ? x : x.name)).join(", ");
const ABBR = { str: "strength", dex: "dexterity", con: "constitution", int: "intelligence", wis: "wisdom", cha: "charisma" };

function structuredAttacks(m) {
  const dexBetter = (m.dexterity || 10) > (m.strength || 10);
  const out = [];
  for (const a of m.actions || []) {
    if (a.attack_bonus == null || !a.damage?.length || !a.damage[0].damage_dice) continue;
    const d = a.damage[0];
    const ranged = /ranged/i.test(a.desc || "");
    const finesse = /finesse/i.test(a.desc || "");
    out.push({
      name: a.name,
      ability: ranged || (finesse && dexBetter) ? "dex" : "str",
      dmg: String(d.damage_dice).replace(/\s*[+-]\s*\d+$/, "").trim(),
      dmgType: String(d.damage_type?.name || "").toLowerCase(),
    });
  }
  return out;
}
const named = (a) => (a || []).map((x) => ({ name: x.name, desc: x.desc }));

function toMonster(m) {
  const cr = m.challenge_rating ?? 0;
  return {
    id: m.index || m.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    name: m.name,
    emoji: emojiFor(m.type),
    size: m.size || "Medium",
    type: m.type || "",
    alignment: m.alignment || "",
    cr: crStr(cr),
    xp: m.xp ?? 0,
    ac: acVal(m),
    acNote: acNote(m),
    hp: m.hit_points ?? 1,
    hitDice: m.hit_points_roll || m.hit_dice || "",
    speed: speedStr(m.speed),
    prof: m.proficiency_bonus ?? profByCr(cr),
    scores: {
      str: m.strength ?? 10, dex: m.dexterity ?? 10, con: m.constitution ?? 10,
      int: m.intelligence ?? 10, wis: m.wisdom ?? 10, cha: m.charisma ?? 10,
    },
    saves: (m.proficiencies || [])
      .filter((p) => p.proficiency?.index?.startsWith("saving-throw-"))
      .map((p) => ({ ability: p.proficiency.index.replace("saving-throw-", ""), bonus: p.value })),
    skills: (m.proficiencies || [])
      .filter((p) => p.proficiency?.index?.startsWith("skill-"))
      .map((p) => ({ name: p.proficiency.name.replace(/^Skill:\s*/, ""), bonus: p.value })),
    senses: sensesStr(m.senses),
    languages: m.languages || "",
    vulnerabilities: listStr(m.damage_vulnerabilities),
    resistances: listStr(m.damage_resistances),
    immunities: listStr(m.damage_immunities),
    conditionImmunities: listStr(m.condition_immunities),
    attacks: structuredAttacks(m),
    traits: named(m.special_abilities),
    actions: named(m.actions),
    legendary: named(m.legendary_actions),
    reactions: named(m.reactions),
  };
}

async function loadFromArg(arg) {
  // A local file?
  try {
    if ((await stat(arg)).isFile()) {
      console.log("Reading local file", arg);
      return JSON.parse(await readFile(arg, "utf8"));
    }
  } catch {
    /* not a file — fall through to treat as URL */
  }
  return loadFromUrls([arg]);
}

async function loadFromUrls(urls) {
  for (const url of urls) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        console.log("Fetched", url);
        return await res.json();
      }
      console.warn(`  ${res.status} ${res.statusText} — ${url}`);
    } catch (e) {
      console.warn(`  network error (${e.message}) — ${url}`);
    }
  }
  return null;
}

async function main() {
  const arg = process.argv[2];
  let raw = arg ? await loadFromArg(arg) : await loadFromUrls(SOURCES);

  if (!raw) {
    console.error(
      "\nCould not load SRD monsters.\n" +
        "Your network may block raw.githubusercontent.com (common on work machines).\n" +
        "Fix: open this URL in a browser, save the file, then re-run with its path:\n" +
        "  " + SOURCES[0] + "\n" +
        "  node scripts/gen-monsters.mjs C:\\path\\to\\5e-SRD-Monsters.json\n"
    );
    process.exit(1);
  }
  if (!Array.isArray(raw)) throw new Error("Expected a JSON array of monsters.");

  const monsters = raw.map(toMonster).sort((a, b) => a.name.localeCompare(b.name));
  const out = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "data", "monsters.json");
  await writeFile(out, JSON.stringify(monsters, null, 0) + "\n");
  console.log(`Wrote ${monsters.length} monsters → ${out}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
