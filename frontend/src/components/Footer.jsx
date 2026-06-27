import Logo from './Logo.jsx'

// Slim dark footer (design.md §5). Spike-mark + "CrowdOS" + partners. Never inverts.
export default function Footer() {
  return (
    <footer className="mt-xxl border-t border-white/10 bg-surface-dark text-on-dark-soft">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-sm px-md py-md">
        <span className="inline-flex items-center gap-xs">
          <Logo size={22} />
          <span className="font-display text-title-md text-on-dark">CrowdOS</span>
        </span>
        <span className="text-body-sm">
          Kumbhathon · Govt. of Maharashtra · Built for Claude Impact Lab, Mumbai 2026
        </span>
      </div>
    </footer>
  )
}
