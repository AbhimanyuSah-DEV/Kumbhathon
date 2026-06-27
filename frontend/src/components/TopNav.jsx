import { NavLink, Link } from 'react-router-dom'
import { Wordmark } from './Logo.jsx'
import ConnectionPill from './ConnectionPill.jsx'
import LanguageSwitcher from './LanguageSwitcher.jsx'
import { useI18n } from '../i18n/i18n.jsx'
import { useState } from 'react'
import Icon from './Icon.jsx'

// top-nav (design.md §5): cream bar; spike-mark + "Reunify" left; mode switch +
// language switcher + connection pill right. 44px taps. Collapses on small screens.
const LINKS = [
  { to: '/operator', key: 'nav.operator' },
  { to: '/dashboard', key: 'nav.dashboard' },
  { to: '/found-public', key: 'nav.found' },
  { to: '/board-kiosk', key: 'nav.board' },
  { to: '/map', key: 'nav.map' },
  { to: '/community', key: 'nav.community' },
  { to: '/volunteer', key: 'nav.volunteer' },
]

function navClass({ isActive }) {
  return [
    'inline-flex items-center rounded-md px-sm min-h-tap text-nav-link font-medium transition-colors',
    isActive ? 'bg-surface-cream-strong text-ink' : 'text-body hover:bg-surface-soft',
  ].join(' ')
}

export default function TopNav() {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-canvas/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1400px] items-center gap-sm px-md py-xs">
        <Link to="/" className="shrink-0" aria-label="Reunify home">
          <Wordmark />
        </Link>

        <nav className="ml-md hidden flex-1 items-center gap-xxs lg:flex">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} className={navClass}>
              {t(l.key)}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-xs">
          <span className="hidden sm:inline-flex"><ConnectionPill /></span>
          <LanguageSwitcher />
          <button
            className="inline-flex min-h-tap min-w-tap items-center justify-center rounded-md border border-hairline lg:hidden"
            onClick={() => setOpen((o) => !o)}
            aria-label="Menu"
            aria-expanded={open}
          >
            <Icon name={open ? 'x' : 'list'} size={20} />
          </button>
        </div>
      </div>

      {open && (
        <nav className="grid gap-xxs border-t border-hairline px-md py-xs lg:hidden">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} className={navClass} onClick={() => setOpen(false)}>
              {t(l.key)}
            </NavLink>
          ))}
          <div className="pt-xs"><ConnectionPill /></div>
        </nav>
      )}
    </header>
  )
}
