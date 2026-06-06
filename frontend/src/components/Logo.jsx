// Pirate Crew Runner logo — skull + crossed muskets in brass / parchment.
// Pure SVG, scales to any size via the `size` prop.

export default function Logo({ size = 56, className = '', glow = true, ...rest }) {
  const id = 'logo-' + Math.random().toString(36).slice(2, 8);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      className={className}
      style={glow ? { filter: 'drop-shadow(0 4px 18px rgba(246,200,96,0.35))' } : {}}
      aria-label="Pirate Crew Runner"
      {...rest}
    >
      <defs>
        <radialGradient id={`${id}-medal`} cx="0.45" cy="0.35" r="0.75">
          <stop offset="0%" stopColor="#fff5d6" />
          <stop offset="55%" stopColor="#f6c860" />
          <stop offset="100%" stopColor="#8a5a1c" />
        </radialGradient>
        <linearGradient id={`${id}-barrel`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e0b56a" />
          <stop offset="100%" stopColor="#7a4f1a" />
        </linearGradient>
        <linearGradient id={`${id}-skull`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fffaea" />
          <stop offset="100%" stopColor="#c8b888" />
        </linearGradient>
      </defs>

      {/* Outer brass medallion */}
      <circle cx="48" cy="48" r="44" fill={`url(#${id}-medal)`} stroke="#3a2410" strokeWidth="2.5" />
      <circle cx="48" cy="48" r="38" fill="none" stroke="#5a3a10" strokeWidth="1.5" strokeDasharray="2 3" opacity="0.55" />

      {/* Crossed muskets behind skull */}
      <g transform="translate(48 48)">
        {/* Musket A — top-left to bottom-right */}
        <g transform="rotate(45)">
          <rect x="-28" y="-2" width="44" height="4" fill={`url(#${id}-barrel)`} rx="1" />
          <rect x="16" y="-3" width="6" height="6" fill="#c8923a" rx="1" />
          <rect x="-32" y="-4" width="10" height="8" fill="#4a2e10" rx="1.5" />
          <rect x="-24" y="2" width="6" height="3" fill="#2a1a08" />
        </g>
        {/* Musket B — top-right to bottom-left */}
        <g transform="rotate(-45)">
          <rect x="-28" y="-2" width="44" height="4" fill={`url(#${id}-barrel)`} rx="1" />
          <rect x="16" y="-3" width="6" height="6" fill="#c8923a" rx="1" />
          <rect x="-32" y="-4" width="10" height="8" fill="#4a2e10" rx="1.5" />
          <rect x="-24" y="2" width="6" height="3" fill="#2a1a08" />
        </g>
      </g>

      {/* Skull */}
      <g transform="translate(48 46)">
        <ellipse cx="0" cy="0" rx="17" ry="16" fill={`url(#${id}-skull)`} stroke="#3a2410" strokeWidth="1.5" />
        {/* eye sockets */}
        <ellipse cx="-6" cy="-2" rx="4" ry="5" fill="#1a0a0a" />
        <ellipse cx="6" cy="-2" rx="4" ry="5" fill="#1a0a0a" />
        {/* nose */}
        <path d="M0 4 L-2 8 L2 8 Z" fill="#1a0a0a" />
        {/* jaw */}
        <rect x="-10" y="10" width="20" height="7" fill="#1a0a0a" rx="1" />
        {/* teeth */}
        <g fill={`url(#${id}-skull)`}>
          <rect x="-8" y="11" width="2.6" height="5" />
          <rect x="-4.5" y="11" width="2.6" height="5" />
          <rect x="-1" y="11" width="2.6" height="5" />
          <rect x="2.5" y="11" width="2.6" height="5" />
          <rect x="6" y="11" width="2.6" height="5" />
        </g>
        {/* bandana band */}
        <rect x="-15" y="-13" width="30" height="5" fill="#a8302b" />
        <path d="M14 -11 L22 -16 L20 -8 Z" fill="#a8302b" />
      </g>

      {/* Top notch */}
      <path d="M44 4 L48 0 L52 4 L48 8 Z" fill="#f6c860" stroke="#3a2410" strokeWidth="1" />
    </svg>
  );
}
