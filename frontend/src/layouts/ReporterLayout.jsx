import { Outlet, Link, useLocation } from 'react-router-dom'
import { Wordmark } from '../components/Logo.jsx'
import LanguageSwitcher from '../components/LanguageSwitcher.jsx'
import ConnectionPill from '../components/ConnectionPill.jsx'
import Icon from '../components/Icon.jsx'
import { useI18n } from '../i18n/i18n.jsx'

// Public/citizen-facing shell. Calm, light top bar: logo (→ role chooser) + language
// switcher + a clear Home button (→ reporter home). NO operational data anywhere here.
export default function ReporterLayout() {
  const { t } = useI18n()
  const { pathname } = useLocation()
  const atHome = pathname === '/report' || pathname === '/report/'

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="sticky top-0 z-40 border-b border-hairline bg-canvas/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-sm px-md py-xs">
          <Link to="/" aria-label="Home" className="shrink-0"><Wordmark /></Link>
          <div className="ml-auto flex items-center gap-xs">
            <span className="hidden sm:inline-flex"><ConnectionPill /></span>
            <LanguageSwitcher />
            {!atHome && (
              <Link
                to="/report"
                className="inline-flex items-center gap-xxs rounded-md border border-hairline bg-canvas px-sm min-h-tap text-[14px] font-medium text-ink hover:bg-surface-soft"
              >
                <Icon name="grid" size={18} /> {t('reporter.home')}
              </Link>
            )}
          </div>
        </div>
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
    </div>
  )
}
