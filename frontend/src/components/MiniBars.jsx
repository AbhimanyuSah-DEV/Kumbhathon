// Simple horizontal bar breakdown for by-center / by-language stats. Labels render
// in Noto (font-indic) so language names shape correctly.
export default function MiniBars({ data = {}, max = 6, indic = false, color = 'var(--accent-teal)' }) {
  const entries = Object.entries(data).sort((a, b) => b[1] - a[1]).slice(0, max)
  const top = entries.length ? entries[0][1] : 1
  return (
    <ul className="grid gap-xs p-md">
      {entries.map(([label, value]) => (
        <li key={label} className="grid grid-cols-[1fr_auto] items-center gap-sm">
          <div className="min-w-0">
            <div className={['mb-xxs truncate text-body-sm text-body', indic ? 'font-indic' : ''].join(' ')}>{label}</div>
            <div className="h-2 overflow-hidden rounded-pill bg-surface-soft">
              <div className="h-full rounded-pill" style={{ width: `${Math.max(4, (value / top) * 100)}%`, background: color }} />
            </div>
          </div>
          <span className="tabular-nums text-body-sm text-muted">{value.toLocaleString()}</span>
        </li>
      ))}
    </ul>
  )
}
