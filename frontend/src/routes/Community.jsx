import { Link } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import PageHeader from '../components/PageHeader.jsx'
import { useI18n } from '../i18n/i18n.jsx'

// Community entry screen — the two big buttons, also reachable from the nav.
// (Home '/' is the public-facing version; this one sits inside the app chrome.)
function BigButton({ to, icon, title, sub, tone }) {
  return (
    <Link
      to={to}
      className={[
        'group flex min-h-[160px] flex-col gap-sm rounded-xl border p-lg text-left transition-colors',
        tone === 'primary' ? 'border-primary/30 bg-primary/5 hover:bg-primary/10' : 'border-hairline bg-surface-card hover:bg-surface-cream-strong',
      ].join(' ')}
    >
      <span className={['inline-flex h-14 w-14 items-center justify-center rounded-lg', tone === 'primary' ? 'bg-primary text-on-primary' : 'bg-accent-teal/15 text-[#2c7066]'].join(' ')}>
        <Icon name={icon} size={30} />
      </span>
      <span className="text-title-lg font-medium text-ink">{title}</span>
      <span className="text-body-md text-muted">{sub}</span>
      <span className="mt-auto inline-flex items-center gap-xxs text-title-sm font-medium text-primary-active">
        <Icon name="chevronRight" size={18} className="transition-transform group-hover:translate-x-1" />
      </span>
    </Link>
  )
}

export default function Community() {
  const { t } = useI18n()
  return (
    <div className="mx-auto max-w-4xl px-md py-lg">
      <PageHeader title={t('home.title')} subtitle={t('home.subtitle')} showSource={false} />
      <div className="grid gap-md sm:grid-cols-2">
        <BigButton to="/community/report-lost" icon="search" title={t('home.reportLost')} sub={t('home.reportLost.sub')} tone="primary" />
        <BigButton to="/community/report-found" icon="heart" title={t('home.foundPerson')} sub={t('home.foundPerson.sub')} />
      </div>
    </div>
  )
}
