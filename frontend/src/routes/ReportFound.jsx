import { useState } from 'react'
import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader.jsx'
import { Card } from '../components/Card.jsx'
import { Label, TextField, TextArea, SelectField } from '../components/Field.jsx'
import Button from '../components/Button.jsx'
import Icon from '../components/Icon.jsx'
import FoundPersonCard from '../components/FoundPersonCard.jsx'
import MinorSafeCard from '../components/MinorSafeCard.jsx'
import PhotoCaptureControl from '../components/PhotoCaptureControl.jsx'
import MapPicker from '../components/MapPicker.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import { useI18n } from '../i18n/i18n.jsx'
import { api } from '../api/client.js'
import { REPORTER_ROLES } from '../lib/constants.js'

// /community/report-found — anyone reports finding a person (community-reporting.md
// §13): first SEARCH existing missing records (case ID / name / photo face-match) →
// results as found-person-cards → "None of these → create found report" → photo +
// GPS + remarks → "Potential match found — authorities notified" + status.
// Searching first avoids duplicate cases (the matcher merges, raising recall).
export default function ReportFound() {
  const { t } = useI18n()
  const [q, setQ] = useState('')
  const [results, setResults] = useState(null)
  const [searching, setSearching] = useState(false)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({ reporter_role: 'samaritan', reporter_contact: '', remarks: '' })
  const [photo, setPhoto] = useState(null)
  const [pos, setPos] = useState(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }))

  async function runSearch() {
    setSearching(true)
    try { setResults((await api.search({ q })).items || []) }
    finally { setSearching(false) }
  }

  async function runFaceSearch(file) {
    if (!file) return
    setPhoto(file)
    setSearching(true)
    try {
      const { candidates } = await api.searchFace(file)
      // Hydrate candidate case_ids into card-shaped items for display.
      setResults((candidates || []).map((c) => ({
        case_id: c.case_id, display: 'photo', photo_url: null, found_at_center: c.found_at_center || '—',
        age_band: c.age_band || '—', languages: c.languages || [], is_minor: false, time_found: '',
      })))
    } finally { setSearching(false) }
  }

  async function createFound(matchedCaseId) {
    setBusy(true)
    try {
      const res = await api.reportFound({
        reporter_role: form.reporter_role,
        reporter_contact: form.reporter_contact,
        report_lat: pos?.[0] ?? null,
        report_lng: pos?.[1] ?? null,
        remarks: form.remarks,
        matched_case_id: matchedCaseId || undefined,
      })
      if (photo) { try { await api.uploadPhoto(res.case_id, photo) } catch { /* queued */ } }
      setResult(res)
    } finally { setBusy(false) }
  }

  // ── Success ───────────────────────────────────────────────────────────────────
  if (result) {
    const matched = result.status === 'potential_match'
    return (
      <div className="mx-auto max-w-2xl px-md py-lg">
        <Card className="overflow-hidden">
          <div className="flex flex-col items-center gap-sm bg-info/8 p-lg text-center">
            <span className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-accent-teal/20 text-[#2c7066]">
              <Icon name={matched ? 'shield' : 'heart'} size={34} />
            </span>
            <h2 className="font-display text-display-sm text-ink">
              {matched ? t('comm.found.success') : t('comm.found.successNew')}
            </h2>
            <StatusBadge status={result.status} />
            <p className="font-mono text-body-sm text-muted">{result.case_id}</p>
          </div>
          {matched && result.candidates?.length > 0 && (
            <div className="border-t border-hairline p-md">
              <p className="mb-xs text-caption-uc uppercase text-muted">{t('comm.found.results')}</p>
              {result.candidates.map((c) => (
                <div key={c.case_id} className="flex items-center justify-between rounded-md border border-hairline bg-surface-soft px-sm py-xs">
                  <span className="font-mono text-body-sm">{c.case_id}</span>
                  <span className="text-body-sm text-[#2c7066]">{Math.round(c.score * 100)}% match</span>
                </div>
              ))}
            </div>
          )}
          <div className="flex gap-xs p-md">
            <Link to="/report/browse" className="flex-1"><Button variant="secondary" full>{t('nav.found')}</Button></Link>
            <Link to="/report" className="flex-1"><Button variant="ghost" full>{t('btn.back')}</Button></Link>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl px-md py-lg">
      <PageHeader title={t('comm.found.title')} subtitle={t('comm.found.searchFirst')} showSource={false} />

      {!creating ? (
        <Card className="p-md">
          {/* Search by text */}
          <Label htmlFor="q">{t('comm.found.searchBy')}</Label>
          <div className="flex gap-xs">
            <TextField id="q" value={q} onChange={setQ} placeholder="KMP-2027-… or a name" />
            <Button icon="search" onClick={runSearch} disabled={searching}>{t('btn.search')}</Button>
          </div>

          {/* Search by photo (face match) */}
          <div className="my-md flex items-center gap-sm">
            <span className="h-px flex-1 bg-hairline" />
            <span className="text-caption uppercase text-muted">{t('comm.found.searchPhoto')}</span>
            <span className="h-px flex-1 bg-hairline" />
          </div>
          <PhotoCaptureControl onCapture={runFaceSearch} />

          {/* Results */}
          {results !== null && (
            <div className="mt-lg">
              {results.length > 0 ? (
                <>
                  <p className="mb-sm text-title-sm text-ink">{t('comm.found.results')}</p>
                  <div className="grid gap-md sm:grid-cols-2">
                    {results.map((item) =>
                      item.is_minor ? (
                        <MinorSafeCard key={item.case_id} item={item} onLead={() => createFound(item.case_id)} />
                      ) : (
                        <FoundPersonCardWithMatch key={item.case_id} item={item} onMatch={() => createFound(item.case_id)} />
                      ),
                    )}
                  </div>
                </>
              ) : (
                <p className="text-body-md text-muted">No existing reports matched. You can create a new found report.</p>
              )}
              <Button variant="secondary" className="mt-md" full icon="heart" onClick={() => setCreating(true)}>
                {t('comm.found.none')}
              </Button>
            </div>
          )}
        </Card>
      ) : (
        // Create new found report
        <Card className="grid gap-md p-md">
          <div>
            <Label>{t('comm.lost.role')}</Label>
            <SelectField value={form.reporter_role} onChange={set('reporter_role')} options={REPORTER_ROLES} />
          </div>
          <div>
            <Label>Photo</Label>
            <PhotoCaptureControl onCapture={setPhoto} />
          </div>
          <div>
            <Label>{t('comm.lost.step.location')}</Label>
            <MapPicker value={pos} onChange={setPos} />
          </div>
          <div>
            <Label htmlFor="rem" hint={t('comm.found.remarks.help')}>{t('comm.found.remarks')}</Label>
            <TextArea id="rem" value={form.remarks} onChange={set('remarks')} indic rows={2} />
          </div>
          <div>
            <Label optional>Your contact (protected)</Label>
            <TextField value={form.reporter_contact} onChange={set('reporter_contact')} inputMode="tel" placeholder="+91…" />
          </div>
          <div className="flex gap-xs">
            <Button variant="ghost" icon="arrowLeft" onClick={() => setCreating(false)}>{t('btn.back')}</Button>
            <Button className="flex-1" icon="check" disabled={busy} onClick={() => createFound(null)}>{busy ? '…' : t('btn.submit')}</Button>
          </div>
        </Card>
      )}
    </div>
  )
}

// Reuse the found card but repurpose its button to "this is the person" → link.
function FoundPersonCardWithMatch({ item, onMatch }) {
  return <FoundPersonCard item={{ ...item }} onLead={onMatch} />
}
