// Authentic RPG icons from game-icons.net (CC BY 3.0 — see ../../CREDITS.md),
// bundled as SVG path data by scripts/gen-icons.mjs. Tokens carry an emoji; we
// map that to an icon key so existing data upgrades to art with no migration.

import iconsJson from "./icons.json";

export const ICON_PATHS = iconsJson as Record<string, string>;

// Emoji used on tokens / classes → icon key. Anything unmapped (or whose icon
// didn't bundle) renders the original emoji.
const EMOJI_ICON: Record<string, string> = {
  "🐲": "dragon", "🐉": "dragon",
  "💀": "skull", "🧟": "skull",
  "😈": "demon", "👿": "demon",
  "🐾": "beast", "🐗": "beast", "🐝": "beast",
  "🧑": "humanoid", "🧍": "humanoid",
  "👹": "giant", "🧌": "giant",
  "👁️": "eye", "👁": "eye",
  "🫧": "ooze",
  "🗿": "golem",
  "🔥": "fire",
  "🧚": "fairy",
  "😇": "holy", "🙏": "holy", "✨": "holy",
  "👺": "goblin",
  "🦎": "lizard",
  "🐺": "wolf", "🐕": "wolf",
  "🕷️": "spider", "🕷": "spider",
  "🐻": "bear",
  "🐀": "rat", "🐁": "rat",
  "🦇": "bat",
  "🦉": "owl",
  "🐙": "octopus",
  "🏴‍☠️": "cowled",
  "🗡️": "swords", "🗡": "swords", "⚔️": "swords", "⚔": "swords",
  "🛡️": "shield", "🛡": "shield",
  "🪓": "barbarian",
  "🏹": "bow",
  "🧙": "wizardhat", "🧙‍♂️": "wizardhat", "🧙‍♀️": "wizardhat",
  "🔮": "orb",
  "🌿": "plant",
  "🎵": "music", "🎶": "music",
  "🥋": "fist",
  "🕯️": "cultist", "🕯": "cultist",
  "👑": "crown",
};

export function iconKeyForEmoji(emoji?: string): string | undefined {
  if (!emoji) return undefined;
  const key = EMOJI_ICON[emoji];
  return key && ICON_PATHS[key] ? key : undefined;
}

export function iconPath(key: string): string | undefined {
  return ICON_PATHS[key];
}
