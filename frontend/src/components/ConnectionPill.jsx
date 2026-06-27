import { useConnection } from '../state/connection.jsx'
import { useI18n } from '../i18n/i18n.jsx'

// design.md §4.2 — offline-first signal. Online = teal dot, Syncing = amber pulsing,
// Offline = NEUTRAL GREY (offline is expected on Snan days, NEVER red). Text label
// always beside the dot (never color alone).
const CFG = {
  online: { dot: 'bg-accent-teal', text: 'text-body-strong', label: 'conn.online', pulse: false },
  syncing: { dot: 'bg-accent-amber', text: 'text-body-strong', label: 'conn.syncing', pulse: true },
  offline: { dot: 'bg-neutral', text: 'text-muted', label: 'conn.offline', pulse: false },
}

export default function ConnectionPill({ onDark = false }) {
  const { status } = useConnection()
  const { t } = useI18n()
  const cfg = CFG[status]
  return (
    <span
      className={[
        'inline-flex items-center gap-xs rounded-pill border px-sm py-xxs text-caption',
        onDark ? 'border-white/15 bg-white/5 text-on-dark' : 'border-hairline bg-canvas',
      ].join(' ')}
      title={status === 'offline' ? t('conn.offline.hint') : undefined}
      role="status"
      aria-live="polite"
    >
      <span className={['inline-block h-2 w-2 rounded-full', cfg.dot, cfg.pulse ? 'pulse-dot' : ''].join(' ')} />
      <span className={onDark ? '' : cfg.text}>{t(cfg.label)}</span>
    </span>
  )
}
