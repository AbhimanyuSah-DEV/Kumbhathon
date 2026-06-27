import { useState, useMemo } from 'react'
import Icon from './Icon.jsx'
import StatusBadge from './StatusBadge.jsx'
import EscalationFlag from './EscalationFlag.jsx'
import { useI18n } from '../i18n/i18n.jsx'
import { shortTime } from '../lib/format.js'

// data-table (design.md §5): sortable, status-badged rows, zebra via --surface-soft,
// sticky header. Horizontal scroll on mobile — never wraps critical columns.
export default function DataTable({ rows = [] }) {
  const { t } = useI18n()
  const [sort, setSort] = useState({ key: 'reported_at', dir: 'desc' })

  const sorted = useMemo(() => {
    const copy = [...rows]
    copy.sort((a, b) => {
      const av = a[sort.key] ?? ''
      const bv = b[sort.key] ?? ''
      const cmp = String(av).localeCompare(String(bv), undefined, { numeric: true })
      return sort.dir === 'asc' ? cmp : -cmp
    })
    return copy
  }, [rows, sort])

  function th(key, label, mono) {
    const active = sort.key === key
    return (
      <th
        scope="col"
        className={['whitespace-nowrap px-md py-sm text-left text-caption-uc uppercase text-muted', mono ? 'font-mono' : ''].join(' ')}
      >
        <button
          className="inline-flex items-center gap-xxs hover:text-ink min-h-tap"
          onClick={() => setSort((s) => ({ key, dir: s.key === key && s.dir === 'asc' ? 'desc' : 'asc' }))}
        >
          {label}
          {active && <Icon name="chevronDown" size={13} className={sort.dir === 'asc' ? 'rotate-180' : ''} />}
        </button>
      </th>
    )
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-hairline scroll-soft">
      <table className="w-full border-collapse text-body-sm">
        <thead className="sticky top-0 z-10 bg-surface-cream-strong">
          <tr>
            {th('case_id', t('dash.col.case'))}
            {th('name', t('dash.col.name'))}
            {th('age_band', t('dash.col.age'))}
            {th('language', t('dash.col.lang'))}
            {th('reporting_center', t('dash.col.center'))}
            {th('status', t('dash.col.status'))}
            {th('reported_at', t('dash.col.time'))}
          </tr>
        </thead>
        <tbody>
          {sorted.length === 0 ? (
            <tr><td colSpan={7} className="px-md py-lg text-center text-muted">{t('dash.empty')}</td></tr>
          ) : (
            sorted.map((r, i) => (
              <tr key={r.case_id} className={i % 2 ? 'bg-surface-soft' : 'bg-canvas'}>
                <td className="whitespace-nowrap px-md py-sm font-mono text-muted">{r.case_id}</td>
                <td className="whitespace-nowrap px-md py-sm">
                  <span className="inline-flex items-center gap-xs">
                    {r.name || <span className="italic text-muted-soft">no name</span>}
                    {r.is_minor && <EscalationFlag label="Child" />}
                  </span>
                </td>
                <td className="whitespace-nowrap px-md py-sm">{r.age_band}</td>
                <td className="whitespace-nowrap px-md py-sm font-indic">{r.language}</td>
                <td className="max-w-[220px] truncate px-md py-sm">{r.reporting_center}</td>
                <td className="whitespace-nowrap px-md py-sm"><StatusBadge status={r.status} size="sm" /></td>
                <td className="whitespace-nowrap px-md py-sm text-muted">{shortTime(r.reported_at)}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}
