// OnlyRPG mark: a faceted d20 (the universal symbol of tabletop RPGs) in the
// app's gold-on-maroon palette. Pure SVG, so it stays crisp at any size and is
// reused for the header, auth/lobby and the favicon.
export default function Logo({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={className} aria-label="OnlyRPG">
      <defs>
        <linearGradient id="orpgGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f6c66e" />
          <stop offset="55%" stopColor="#e0934a" />
          <stop offset="100%" stopColor="#bd6322" />
        </linearGradient>
      </defs>
      {/* die silhouette */}
      <polygon
        points="32,3 57,18 57,46 32,61 7,46 7,18"
        fill="url(#orpgGold)"
        stroke="#5a2018"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* facets */}
      <g stroke="#6e2a1d" strokeWidth="1.4" strokeLinejoin="round" fill="none" opacity="0.5">
        <polygon points="32,13 16,43 48,43" />
        <line x1="32" y1="3" x2="32" y2="13" />
        <line x1="32" y1="13" x2="7" y2="18" />
        <line x1="32" y1="13" x2="57" y2="18" />
        <line x1="16" y1="43" x2="7" y2="46" />
        <line x1="48" y1="43" x2="57" y2="46" />
        <line x1="16" y1="43" x2="32" y2="61" />
        <line x1="48" y1="43" x2="32" y2="61" />
      </g>
      {/* top highlight for a little depth */}
      <polygon points="32,13 16,43 48,43" fill="#fff" opacity="0.12" />
      <text
        x="32"
        y="35"
        textAnchor="middle"
        dominantBaseline="middle"
        fontFamily="Cinzel, Georgia, serif"
        fontWeight="700"
        fontSize="15"
        fill="#4a1812"
      >
        20
      </text>
    </svg>
  );
}
