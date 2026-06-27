import Icon from './Icon.jsx'
import Button from './Button.jsx'
import StatusBadge from './StatusBadge.jsx'
import { LanguageChips } from './LanguageChip.jsx'
import { useI18n } from '../i18n/i18n.jsx'
import { shortTime } from '../lib/format.js'

// found-person-card (design.md §5): public found-view + board. Photo, status-badge
// "Safe at Center X", time found, case ID (mono), age band, language chips, and
// "I might know this person". Honors display:"photo". Dignified, never a mugshot.
export default function FoundPersonCard({ item, onLead, dark = false }) {
  const { t } = useI18n()
  return (
    <article
      className={[
        'flex flex-col overflow-hidden rounded-lg border',
        dark ? 'border-white/10 bg-surface-dark-elevated text-on-dark' : 'border-hairline bg-surface-card',
      ].join(' ')}
    >
      <div className="relative aspect-square bg-surface-cream-strong">
        {item.photo_url ? (
          <img src={item.photo_url} alt="A guest being cared for" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted">
            <Icon name="user" size={56} />
          </div>
        )}
        <div className="absolute left-xs top-xs">
          <StatusBadge status="found" center={item.found_at_center} size="sm" />
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-xs p-md">
        <div className="flex items-center justify-between gap-xs">
          <span className={['font-mono text-body-sm', dark ? 'text-on-dark-soft' : 'text-muted'].join(' ')}>
            {item.case_id}
          </span>
          <span className={['text-caption', dark ? 'text-on-dark-soft' : 'text-muted'].join(' ')}>
            {item.age_band}
          </span>
        </div>

        <div className="flex items-center gap-xxs text-body-sm">
          <Icon name="pin" size={15} className="text-accent-teal" />
          <span className="truncate">{item.found_at_center}</span>
        </div>

        <div className="flex items-center gap-xxs text-body-sm text-muted">
          <Icon name="hourglass" size={14} />
          {t('found.foundAt')} {shortTime(item.time_found)}
        </div>

        <div className="mt-xxs">
          <LanguageChips languages={item.languages} onDark={dark} />
        </div>

        <div className="mt-auto pt-xs">
          <Button variant={dark ? 'secondary-dark' : 'secondary'} full icon="heart" onClick={() => onLead?.(item)}>
            {t('btn.knowThisPerson')}
          </Button>
        </div>
      </div>
    </article>
  )
}
