import { Link } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import { useI18n } from '../i18n/i18n.jsx'

// Reporter dashboard home — a grid of big, calm tiles for distressed non-technical
// users (44px+, icon + label, multilingual). No stats, queues, or operational tools.
const TILES = [
  { to: '/report/lost', icon: 'search', title: 'tile.reportLost', sub: 'tile.reportLost.sub', tone: 'primary' },
  { to: '/report/found', icon: 'heart', title: 'tile.foundPerson', sub: 'tile.foundPerson.sub' },
  { to: '/report/browse', icon: 'user', title: 'tile.browse', sub: 'tile.browse.sub' },
  { to: '/report/nearest', icon: 'pin', title: 'tile.nearest', sub: 'tile.nearest.sub' },
  { to: '/report/status', icon: 'list', title: 'tile.status', sub: 'tile.status.sub' },
]

function Tile({ to, icon, title, sub, tone }) {
  const { t } = useI18n()
  return (
    <Link
      to={to}
      className={[
        'group flex min-h-[148px] flex-col gap-sm rounded-xl border p-md transition-colors',
        tone === 'primary'
          ? 'border-primary/30 bg-primary/5 hover:bg-primary/10 sm:col-span-2'
          : 'border-hairline bg-surface-card hover:bg-surface-cream-strong',
      ].join(' ')}
    >
      <span
        className={[
          'inline-flex h-12 w-12 items-center justify-center rounded-lg',
          tone === 'primary' ? 'bg-primary text-on-primary' : 'bg-accent-teal/15 text-[#2c7066]',
        ].join(' ')}
      >
        <Icon name={icon} size={26} />
      </span>
      <span className="text-title-lg font-medium text-ink">{t(title)}</span>
      <span className="text-body-md text-muted">{t(sub)}</span>
      <span className="mt-auto inline-flex items-center gap-xxs text-title-sm font-medium text-primary-active">
        <Icon name="chevronRight" size={18} className="transition-transform group-hover:translate-x-1" />
      </span>
    </Link>
  )
}

export default function ReporterHome() {
  const { t } = useI18n()
  return (
    <div className="mx-auto max-w-3xl px-md py-lg">
      <div className="mb-lg">
        <h1 className="font-display text-display-md text-ink">{t('reporter.title')}</h1>
        <p className="mt-xxs text-body-md text-muted">{t('reporter.subtitle')}</p>
      </div>
      <div className="grid gap-md sm:grid-cols-2">
        {TILES.map((tile) => (
          <Tile key={tile.to} {...tile} />
        ))}
      </div>
      {/* "I Might Know This Person" is reachable from any found card → lead-form.
          Surface it here too as guidance so the path is discoverable. */}
      <Link
        to="/report/browse"
        className="mt-md flex items-center gap-sm rounded-lg border border-hairline bg-surface-soft p-md text-body-md text-body hover:bg-surface-cream-strong"
      >
        <Icon name="heart" size={22} className="shrink-0 text-accent-teal" />
        <span className="flex-1">
          <span className="block font-medium text-ink">{t('tile.lead')}</span>
          <span className="text-body-sm text-muted">{t('tile.lead.sub')}</span>
        </span>
        <Icon name="chevronRight" size={20} className="text-muted" />
      </Link>
    </div>
  )
}
