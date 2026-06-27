import Icon from './Icon.jsx'

// stat-counter-card (design.md §5): big number + label + optional delta. Cream,
// hairline, lg radius, xl padding. Delta is icon + text, never color alone.
export default function StatCounterCard({ label, value, delta, icon, tone = 'neutral' }) {
  const toneCls = {
    teal: 'text-[#2c7066]',
    amber: 'text-[#8a6a00]',
    green: 'text-[#2f7d43]',
    neutral: 'text-ink',
  }[tone]
  return (
    <div className="rounded-lg border border-hairline bg-surface-card p-lg">
      <div className="flex items-start justify-between">
        <span className="text-body-sm text-muted">{label}</span>
        {icon && <Icon name={icon} size={20} className="text-muted-soft" />}
      </div>
      <div className={['mt-xs font-display text-display-sm tabular-nums', toneCls].join(' ')}>
        {typeof value === 'number' ? value.toLocaleString() : value ?? '—'}
      </div>
      {delta != null && (
        <div className="mt-xxs inline-flex items-center gap-xxs text-caption text-muted">
          <Icon name="chevronRight" size={12} className="-rotate-90 text-accent-teal" />
          {delta}
        </div>
      )}
    </div>
  )
}
