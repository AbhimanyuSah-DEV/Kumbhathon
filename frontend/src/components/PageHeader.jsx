import SourceBadge from './SourceBadge.jsx'

// Page header. `display` uses serif (Latin section heads, design.md §2) — callers
// pass Latin titles here; Indic strings should set `serif={false}`.
export default function PageHeader({ title, subtitle, right, serif = true, showSource = true }) {
  return (
    <div className="mb-lg flex flex-wrap items-end justify-between gap-sm">
      <div>
        <div className="flex items-center gap-xs">
          <h1 className={[serif ? 'font-display' : 'font-sans font-semibold', 'text-display-sm text-ink'].join(' ')}>
            {title}
          </h1>
          {showSource && <SourceBadge />}
        </div>
        {subtitle && <p className="mt-xxs max-w-2xl text-body-md text-muted">{subtitle}</p>}
      </div>
      {right}
    </div>
  )
}
