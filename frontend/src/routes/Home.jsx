import { Link } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import { Wordmark } from '../components/Logo.jsx'
import { useI18n } from '../i18n/i18n.jsx'

// Community ENTRY screen (community-reporting.md §13): two large buttons — "Report
// Someone Who Is Lost" / "I Found a Missing Person" (44px+, icon + label,
// multilingual). Reassurance tone; spacious Public density. Title is Latin → serif.
function BigButton({ to, icon, title, sub, tone }) {
  return (
    <Link
      to={to}
      className={[
        'group flex flex-col gap-sm rounded-xl border p-lg text-left transition-colors min-h-[180px]',
        tone === 'primary'
          ? 'border-primary/30 bg-primary/5 hover:bg-primary/10'
          : 'border-hairline bg-surface-card hover:bg-surface-cream-strong',
      ].join(' ')}
    >
      <span
        className={[
          'inline-flex h-14 w-14 items-center justify-center rounded-lg',
          tone === 'primary' ? 'bg-primary text-on-primary' : 'bg-accent-teal/15 text-[#2c7066]',
        ].join(' ')}
      >
        <Icon name={icon} size={30} />
      </span>
      <span className="text-display-sm font-display text-ink">{title}</span>
      <span className="text-body-md text-muted">{sub}</span>
      <span className="mt-auto inline-flex items-center gap-xxs text-title-sm font-medium text-primary-active">
        {title} <Icon name="chevronRight" size={18} className="transition-transform group-hover:translate-x-1" />
      </span>
    </Link>
  )
}

export default function Home() {
  const { t } = useI18n()
  return (
    <div className="mx-auto max-w-5xl px-md py-xxl">
      <div className="mb-xl text-center">
        <div className="mb-md flex justify-center"><Wordmark /></div>
        <h1 className="font-display text-display-lg text-ink">{t('home.title')}</h1>
        <p className="mx-auto mt-sm max-w-2xl text-body-md text-muted">{t('home.subtitle')}</p>
      </div>

      <div className="grid gap-md sm:grid-cols-2">
        <BigButton
          to="/community/report-lost"
          icon="search"
          title={t('home.reportLost')}
          sub={t('home.reportLost.sub')}
          tone="primary"
        />
        <BigButton
          to="/community/report-found"
          icon="heart"
          title={t('home.foundPerson')}
          sub={t('home.foundPerson.sub')}
        />
      </div>

      <div className="mt-xl flex flex-wrap items-center justify-center gap-sm text-body-sm">
        <Link to="/found-public" className="inline-flex items-center gap-xxs rounded-md px-sm py-xs text-primary-active hover:underline min-h-tap">
          <Icon name="user" size={18} /> {t('nav.found')}
        </Link>
        <span className="text-hairline">·</span>
        <Link to="/operator" className="inline-flex items-center gap-xxs rounded-md px-sm py-xs text-body hover:underline min-h-tap">
          <Icon name="grid" size={18} /> {t('home.iAmStaff')}
        </Link>
        <span className="text-hairline">·</span>
        <Link to="/volunteer" className="inline-flex items-center gap-xxs rounded-md px-sm py-xs text-body hover:underline min-h-tap">
          <Icon name="route" size={18} /> {t('nav.volunteer')}
        </Link>
      </div>
    </div>
  )
}
