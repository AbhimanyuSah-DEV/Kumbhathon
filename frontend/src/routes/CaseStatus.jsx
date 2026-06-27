import { useState } from 'react'
import PageHeader from '../components/PageHeader.jsx'
import { Card } from '../components/Card.jsx'
import { Label, TextField } from '../components/Field.jsx'
import Button from '../components/Button.jsx'
import Icon from '../components/Icon.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import { LanguageChips } from '../components/LanguageChip.jsx'
import { useI18n } from '../i18n/i18n.jsx'
import { api } from '../api/client.js'
import { shortTime } from '../lib/format.js'

// Reporter tile: "Check My Case Status". Looks up a case by its KMP-… ID and shows
// status in reassuring language. Uses GET /search?case_id= (contract), falling back
// to scanning GET /found so it still works against either backend or the mock.
// Public-safe: no PII beyond what the found list already exposes; minors stay
// text-only (we show status + centre, never a face).
export default function CaseStatus() {
  const { t } = useI18n()
  const [id, setId] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(undefined) // undefined=untried, null=not found, obj=found

  async function lookup(e) {
    e?.preventDefault()
    const caseId = id.trim().toUpperCase()
    if (!caseId) return
    setBusy(true)
    setResult(undefined)
    try {
      let hit = null
      try {
        const s = await api.search({ case_id: caseId })
        hit = (s.items || []).find((x) => (x.case_id || '').toUpperCase() === caseId) || (s.items || [])[0] || null
      } catch { /* fall through to /found scan */ }
      if (!hit) {
        const f = await api.found()
        hit = (f.items || []).find((x) => (x.case_id || '').toUpperCase() === caseId) || null
      }
      setResult(hit)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-xl px-md py-lg">
      <PageHeader title={t('caseStatus.title')} subtitle={t('caseStatus.intro')} showSource serif={false} />

      <Card className="p-md">
        <form onSubmit={lookup}>
          <Label htmlFor="cid">{t('caseStatus.input')}</Label>
          <div className="flex gap-xs">
            <TextField id="cid" value={id} onChange={setId} placeholder="KMP-2027-02501" />
            <Button icon="search" disabled={busy} type="submit">{t('btn.search')}</Button>
          </div>
        </form>

        {result === null && (
          <p className="mt-md flex items-start gap-xs rounded-md bg-surface-soft p-sm text-body-md text-body">
            <Icon name="dots" size={20} className="mt-[2px] shrink-0 text-muted" />
            {t('caseStatus.notFound')}
          </p>
        )}

        {result && (
          <div className="mt-md rounded-lg border border-hairline bg-surface-soft p-md">
            <p className="text-caption-uc uppercase text-muted">{t('caseStatus.found')}</p>
            <div className="mt-xs flex flex-wrap items-center gap-sm">
              <span className="font-mono text-title-md text-ink">{result.case_id}</span>
              {/* found list implies "safe at centre"; show that calm status */}
              <StatusBadge status="found" center={result.found_at_center} />
            </div>
            <dl className="mt-sm grid gap-xs text-body-md">
              {result.found_at_center && (
                <Row icon="pin" label={t('status.found')} value={result.found_at_center} />
              )}
              {result.time_found && (
                <Row icon="hourglass" label={t('found.foundAt')} value={shortTime(result.time_found)} />
              )}
              {result.age_band && <Row icon="user" label={t('op.age')} value={result.age_band} />}
            </dl>
            {result.languages?.length > 0 && (
              <div className="mt-xs"><LanguageChips languages={result.languages} /></div>
            )}
            <p className="mt-sm flex items-start gap-xxs text-body-sm text-muted">
              <Icon name="shield" size={15} className="mt-[2px] shrink-0 text-accent-teal" />
              {t('caseStatus.reassure')}
            </p>
          </div>
        )}
      </Card>
    </div>
  )
}

function Row({ icon, label, value }) {
  return (
    <div className="flex items-center justify-between gap-sm">
      <dt className="flex items-center gap-xxs text-body-sm text-muted">
        <Icon name={icon} size={15} className="text-accent-teal" /> {label}
      </dt>
      <dd className="text-ink">{value}</dd>
    </div>
  )
}
