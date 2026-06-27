import Icon from './Icon.jsx'
import { useI18n } from '../i18n/i18n.jsx'

// design.md §4.1 — the operational heart. Every status = fill + ICON + TEXT LABEL,
// never color alone (colorblind + glare safe). Tones are calm; red is rare and only
// for true escalation. Offline/unresolved are neutral grey, never alarming.
// Colors are AA-checked: we use dark ink text on light fills, white only on the
// darker semantic colors, to keep small-text contrast at AA.
const MAP = {
  // status vocabulary from the contract (+ community additions)
  reunited: { icon: 'doubleCheck', cls: 'bg-success/15 text-[#2f7d43] border-success/30', key: 'status.reunited' },
  matched: { icon: 'shield', cls: 'bg-info/15 text-[#2c7066] border-info/30', key: 'status.matched' },
  potential_match: { icon: 'shield', cls: 'bg-info/15 text-[#2c7066] border-info/30', key: 'status.potential_match' },
  found: { icon: 'shield', cls: 'bg-info/15 text-[#2c7066] border-info/30', key: 'status.found' },
  pending: { icon: 'hourglass', cls: 'bg-warning/15 text-[#8a6a00] border-warning/40', key: 'status.pending' },
  reported: { icon: 'dots', cls: 'bg-neutral/12 text-body-strong border-hairline', key: 'status.reported' },
  unresolved: { icon: 'dots', cls: 'bg-neutral/12 text-body-strong border-hairline', key: 'status.unresolved' },
  transferred: { icon: 'navigation', cls: 'bg-neutral/12 text-body-strong border-hairline', key: 'status.transferred' },
  volunteer_dispatched: { icon: 'route', cls: 'bg-info/15 text-[#2c7066] border-info/30', key: 'status.volunteer_dispatched' },
  verified: { icon: 'check', cls: 'bg-success/15 text-[#2f7d43] border-success/30', key: 'status.verified' },
  priority: { icon: 'bang', cls: 'bg-error/12 text-error border-error/40', key: 'status.priority' },
}

export default function StatusBadge({ status, center, size = 'md', className = '' }) {
  const { t } = useI18n()
  const cfg = MAP[status] || MAP.reported
  // "Safe at Center X" reads better than a bare status on the public/board views.
  const label =
    status === 'found' && center ? t('status.safe', { center }) : t(cfg.key)
  const sm = size === 'sm'
  return (
    <span
      className={[
        'inline-flex items-center gap-xxs rounded-pill border font-medium',
        sm ? 'px-xs py-[2px] text-caption' : 'px-sm py-xxs text-caption',
        cfg.cls,
        className,
      ].join(' ')}
    >
      <Icon name={cfg.icon} size={sm ? 13 : 15} strokeWidth={2} />
      <span>{label}</span>
    </span>
  )
}
