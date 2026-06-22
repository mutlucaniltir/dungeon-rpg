import { iconKeyForEmoji, iconPath } from "../data/icons";

// Renders the game-icons SVG mapped from a token's emoji; falls back to the
// emoji itself when there's no matching icon. For DOM (panels, lists, buttons).
export default function GameIcon({
  emoji,
  iconKey,
  size = 20,
  color = "#3a2a20",
  className,
}: {
  emoji?: string;
  iconKey?: string; // render this icon directly (bypasses the emoji mapping)
  size?: number;
  color?: string;
  className?: string;
}) {
  const key = iconKey ?? iconKeyForEmoji(emoji);
  const d = key ? iconPath(key) : undefined;
  if (!d) return <span className={className}>{emoji}</span>;
  return (
    <svg viewBox="0 0 512 512" width={size} height={size} className={className} aria-hidden="true">
      <path d={d} fill={color} />
    </svg>
  );
}
