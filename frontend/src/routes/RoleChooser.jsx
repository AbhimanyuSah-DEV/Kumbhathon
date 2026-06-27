import { Link } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import { Wordmark } from '../components/Logo.jsx'
import LanguageSwitcher from '../components/LanguageSwitcher.jsx'
import { useI18n } from '../i18n/i18n.jsx'

// ROOT / — role chooser. Calm, multilingual, accessible. Primary (large) path is the
// public reporter dashboard; secondary path is the authority/command sign-in.
// Reassurance tone; coral reserved for the primary CTA only.
export default function RoleChooser() {
  const { t } = useI18n()
  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="flex items-center justify-between px-md py-sm">
        <Wordmark />
        <LanguageSwitcher />
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-md py-xl">
        <div className="mb-xl text-center">
          <h1 className="font-display text-display-lg text-ink">{t('role.title')}</h1>
          <p className="mx-auto mt-sm max-w-xl text-body-md text-muted">{t('role.subtitle')}</p>
        </div>

        <div className="grid gap-md">
          {/* Primary, large — citizen path */}
          <Link
            to="/report"
            className="group flex items-center gap-md rounded-xl border border-primary/30 bg-primary/5 p-lg transition-colors hover:bg-primary/10"
          >
            <span className="inline-flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-primary text-on-primary">
              <Icon name="search" size={34} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-display-sm font-display text-ink">{t('role.reporter')}</span>
              <span className="mt-xxs block text-body-md text-muted">{t('role.reporter.sub')}</span>
            </span>
            <Icon name="chevronRight" size={28} className="shrink-0 text-primary-active transition-transform group-hover:translate-x-1" />
          </Link>

          {/* Secondary — authority path → admin login */}
          <Link
            to="/admin/login"
            className="group flex items-center gap-md rounded-xl border border-hairline bg-surface-card p-md transition-colors hover:bg-surface-cream-strong"
          >
            <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-surface-dark text-on-dark">
              <Icon name="grid" size={24} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-title-lg font-medium text-ink">{t('role.admin')}</span>
              <span className="text-body-sm text-muted">{t('role.admin.sub')}</span>
            </span>
            <Icon name="chevronRight" size={22} className="shrink-0 text-muted transition-transform group-hover:translate-x-1" />
          </Link>
        </div>
      </main>
    </div>
  )
}
