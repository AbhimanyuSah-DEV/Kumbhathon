import Icon from './Icon.jsx'
import StatusBadge from './StatusBadge.jsx'
import EscalationFlag from './EscalationFlag.jsx'
import Button from './Button.jsx'
import { useI18n } from '../i18n/i18n.jsx'
import { timeAgo } from '../lib/format.js'

// queue-list-item (design.md §5): match / leads / escalation queue row — avatar-or-
// icon, summary, status-badge, timestamp, action. Used across dashboard queues.
export default function QueueListItem({
  caseId, title, subtitle, status, center, time, vulnerable, photoUrl,
  actionLabel, actionIcon = 'chevronRight', onAction, dark = false, isMinor,
}) {
  const { t } = useI18n()
  return (
    <li
      className={[
        'flex items-center gap-sm border-b px-md py-sm last:border-b-0',
        dark ? 'border-white/8' : 'border-hairline-soft',
      ].join(' ')}
    >
      {/* Avatar or icon — minors never show a face */}
      <span className={['flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full', dark ? 'bg-surface-dark-soft text-on-dark-soft' : 'bg-surface-cream-strong text-muted'].join(' ')}>
        {photoUrl && !isMinor ? <img src={photoUrl} alt="" className="h-full w-full object-cover" /> : <Icon name={isMinor ? 'child' : 'user'} size={20} />}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-xs">
          <span className={['truncate text-title-sm', dark ? 'text-on-dark' : 'text-ink'].join(' ')}>{title}</span>
          {vulnerable && <EscalationFlag />}
        </div>
        <div className="flex flex-wrap items-center gap-xs">
          {caseId && <span className={['font-mono text-caption', dark ? 'text-on-dark-soft' : 'text-muted'].join(' ')}>{caseId}</span>}
          {subtitle && <span className={['truncate text-caption', dark ? 'text-on-dark-soft' : 'text-muted'].join(' ')}>· {subtitle}</span>}
        </div>
      </div>

      {status && <StatusBadge status={status} center={center} size="sm" />}
      {time && <span className={['hidden shrink-0 text-caption sm:inline', dark ? 'text-on-dark-soft' : 'text-muted'].join(' ')}>{timeAgo(time, t)}</span>}

      {onAction && (
        <Button variant={dark ? 'secondary-dark' : 'secondary'} size="md" icon={actionIcon} onClick={onAction} className="shrink-0">
          {actionLabel}
        </Button>
      )}
    </li>
  )
}
