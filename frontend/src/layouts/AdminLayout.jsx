import { useState } from 'react'
import { Outlet, NavLink, Navigate, useLocation, Link } from 'react-router-dom'
import { Wordmark } from '../components/Logo.jsx'
import LanguageSwitcher from '../components/LanguageSwitcher.jsx'
import ConnectionPill from '../components/ConnectionPill.jsx'
import SourceBadge from '../components/SourceBadge.jsx'
import Icon from '../components/Icon.jsx'
import Button from '../components/Button.jsx'
import { useI18n } from '../i18n/i18n.jsx'
import { useAdminAuth } from '../state/adminAuth.jsx'
import { AdminDataProvider } from '../state/adminData.jsx'

// Admin / Command Centre shell. Behind the (client-side only) auth gate. Dense
// operator/command chrome: a left rail of sections + a compact top bar. Reuses the
// existing dashboard pieces, split into per-section routes.
const NAV = [
  { to: '/admin', end: true, icon: 'grid', key: 'admin.nav.overview' },
  { to: '/admin/live-reports', icon: 'bell', key: 'admin.nav.liveReports' },
  { to: '/admin/match-queue', icon: 'shield', key: 'admin.nav.matchQueue' },
  { to: '/admin/leads', icon: 'heart', key: 'admin.nav.leadsQueue' },
  { to: '/admin/escalation', icon: 'bang', key: 'admin.nav.escalation' },
  { to: '/admin/dispatch', icon: 'route', key: 'admin.nav.dispatch' },
  { to: '/admin/operator', icon: 'camera', key: 'admin.nav.operator' },
  { to: '/admin/map', icon: 'map', key: 'admin.nav.map' },
  { to: '/admin/board', icon: 'list', key: 'admin.nav.board' },
  { to: '/admin/volunteer', icon: 'user', key: 'admin.nav.volunteer' },
]

function linkCls({ isActive }) {
  return [
    'flex items-center gap-sm rounded-md px-sm min-h-tap text-nav-link font-medium transition-colors',
    isActive ? 'bg-surface-cream-strong text-ink' : 'text-body hover:bg-surface-soft',
  ].join(' ')
}

export default function AdminLayout() {
  const { t } = useI18n()
  const { authed, signOut } = useAdminAuth()
  const location = useLocation()
  const [open, setOpen] = useState(false)

  // Gate: redirect to the sign-in screen, remembering where we were headed.
  if (!authed) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />

  return (
    <AdminDataProvider>
      <div className="min-h-screen bg-canvas lg:grid lg:grid-cols-[240px_1fr]">
        {/* Sidebar */}
        <aside
          className={[
            'border-r border-hairline bg-canvas lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto',
            open ? 'block' : 'hidden lg:block',
          ].join(' ')}
        >
          <div className="flex items-center justify-between px-md py-sm">
            <Link to="/"><Wordmark /></Link>
            <button className="lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
              <Icon name="x" size={20} />
            </button>
          </div>
          <p className="px-md pb-xs text-caption-uc uppercase text-muted">{t('admin.title')}</p>
          <nav className="grid gap-xxs px-xs pb-md">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className={linkCls} onClick={() => setOpen(false)}>
                <Icon name={n.icon} size={18} /> {t(n.key)}
              </NavLink>
            ))}
          </nav>
          <div className="border-t border-hairline px-md py-sm">
            <Button variant="secondary" full icon="arrowLeft" onClick={signOut}>{t('admin.signout')}</Button>
          </div>
        </aside>

        {/* Content */}
        <div className="flex min-h-screen flex-col">
          <header className="sticky top-0 z-30 flex items-center gap-sm border-b border-hairline bg-canvas/95 px-md py-xs backdrop-blur">
            <button
              className="inline-flex min-h-tap min-w-tap items-center justify-center rounded-md border border-hairline lg:hidden"
              onClick={() => setOpen(true)}
              aria-label="Menu"
            >
              <Icon name="list" size={20} />
            </button>
            <SourceBadge />
            <div className="ml-auto flex items-center gap-xs">
              <ConnectionPill />
              <LanguageSwitcher />
            </div>
          </header>
          <main className="flex-1">
            <Outlet />
          </main>
        </div>
      </div>
    </AdminDataProvider>
  )
}
