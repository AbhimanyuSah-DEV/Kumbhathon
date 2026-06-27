// Spike-mark glyph (design.md §10 — logo asset, inline SVG, not a token).
// A convergence/starburst: families converging to safety. Teal core = "safe".
export default function Logo({ size = 28, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
      <g stroke="var(--primary)" strokeWidth="2.4" strokeLinecap="round">
        <path d="M16 4 L16 28" />
        <path d="M4 16 L28 16" />
        <path d="M7.5 7.5 L24.5 24.5" />
        <path d="M24.5 7.5 L7.5 24.5" />
      </g>
      <circle cx="16" cy="16" r="3.4" fill="var(--accent-teal)" />
    </svg>
  )
}

export function Wordmark({ onDark = false }) {
  return (
    <span className="inline-flex items-center gap-xs">
      <Logo size={26} />
      {/* Brand wordmark is Latin → serif display is allowed here (design.md §2). */}
      <span className={['font-display text-title-lg tracking-tight', onDark ? 'text-on-dark' : 'text-ink'].join(' ')}>
        Reunify
      </span>
    </span>
  )
}
