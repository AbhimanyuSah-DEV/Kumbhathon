import Icon from './Icon.jsx'
import EscalationFlag from './EscalationFlag.jsx'
import { useI18n } from '../i18n/i18n.jsx'

// Dispatch board (community-reporting.md §5): columns dispatched → en route → on site
// → completed, each holding compact assignment cards. Dashboard density (dark panel).
const COLUMNS = [
  { key: 'dispatched', label: 'Dispatched', icon: 'bell' },
  { key: 'enroute', label: 'En route', icon: 'route' },
  { key: 'onsite', label: 'On site', icon: 'pin' },
  { key: 'completed', label: 'Completed', icon: 'doubleCheck' },
]

export default function DispatchBoard({ assignments = [], volunteers = [] }) {
  const { t } = useI18n()
  const volName = (id) => volunteers.find((v) => v.volunteer_id === id)?.name || `Vol #${id}`

  return (
    <div className="grid gap-xs sm:grid-cols-2 xl:grid-cols-4">
      {COLUMNS.map((col) => {
        const items = assignments.filter((a) => a.status === col.key)
        return (
          <div key={col.key} className="rounded-lg border border-white/10 bg-surface-dark-soft p-xs">
            <div className="flex items-center justify-between px-xs py-xxs text-on-dark-soft">
              <span className="inline-flex items-center gap-xxs text-caption-uc uppercase">
                <Icon name={col.icon} size={14} /> {col.label}
              </span>
              <span className="rounded-pill bg-white/10 px-xs text-caption">{items.length}</span>
            </div>
            <div className="grid gap-xs">
              {items.length === 0 ? (
                <p className="px-xs py-sm text-caption text-on-dark-soft/60">—</p>
              ) : (
                items.map((a) => (
                  <div key={a.assignment_id} className="rounded-md border border-white/10 bg-surface-dark-elevated p-xs text-on-dark">
                    <div className="flex items-center justify-between gap-xxs">
                      <span className="font-mono text-caption text-on-dark-soft">{a.case_id}</span>
                      {a.person?.is_minor && <EscalationFlag label="Child" />}
                    </div>
                    <p className="mt-xxs text-body-sm">{a.person?.age_band} · {a.person?.nearest_center}</p>
                    <p className="text-caption text-on-dark-soft">
                      <Icon name="user" size={12} className="mr-xxs inline align-[-1px]" />{volName(a.volunteer_id)}
                      {a.eta_minutes ? ` · ${a.eta_minutes} ${t('vol.minutes')}` : ''}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
