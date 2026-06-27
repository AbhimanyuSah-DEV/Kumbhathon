import { useState } from 'react'
import PageHeader from '../components/PageHeader.jsx'
import { Card, Panel } from '../components/Card.jsx'
import { Label, TextField, TextArea, SelectField, SegmentedField } from '../components/Field.jsx'
import Button from '../components/Button.jsx'
import Icon from '../components/Icon.jsx'
import PhotoCaptureControl from '../components/PhotoCaptureControl.jsx'
import MatchCandidateCard from '../components/MatchCandidateCard.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import ConnectionPill from '../components/ConnectionPill.jsx'
import { useI18n } from '../i18n/i18n.jsx'
import { api } from '../api/client.js'
import { AGE_BANDS, GENDERS, CENTER_NAMES, isMinor } from '../lib/constants.js'
import { LANGUAGES } from '../i18n/languages.js'

// /operator — Operator mode (design.md §4.4): compact cream surface, large 44px+
// targets, ONE clear primary action, plain language, error-tolerant. Intake form
// (any language) → photo capture → match panel ("Is this your mother?").
const empty = {
  type: 'missing', name: '', age_band: '', gender: '', language: '',
  last_seen_location: '', reporting_center: CENTER_NAMES[0], reporter_mobile: '', physical_description: '',
}

export default function Operator() {
  const { t } = useI18n()
  const [form, setForm] = useState(empty)
  const [photo, setPhoto] = useState(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null) // { case_id, is_minor }
  const [match, setMatch] = useState(null) // candidates payload
  const [confirmed, setConfirmed] = useState(null)

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }))
  const minor = isMinor(form.age_band)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    try {
      const payload = {
        ...form,
        languages: form.language ? [form.language] : [],
      }
      const res = await api.createCase(payload)
      setResult(res)
      if (photo) {
        try { await api.uploadPhoto(res.case_id, photo) } catch { /* offline: queued */ }
      }
      // Fetch ranked candidates so the operator can confirm a match.
      const m = await api.match(res.case_id)
      setMatch(m)
    } finally {
      setBusy(false)
    }
  }

  function reset() {
    setForm(empty); setPhoto(null); setResult(null); setMatch(null); setConfirmed(null)
  }

  return (
    <div className="mx-auto max-w-5xl px-md py-lg">
      <PageHeader
        title={t('op.title')}
        subtitle={t('op.subtitle')}
        right={<ConnectionPill />}
      />

      {!result ? (
        <form onSubmit={submit} className="grid gap-lg lg:grid-cols-[1fr_360px]">
          {/* Intake fields — large, optional-tolerant (blank name/phone are expected) */}
          <Card className="p-md">
            <div className="grid gap-md">
              <div>
                <Label>{t('op.type')}</Label>
                <SegmentedField
                  value={form.type}
                  onChange={set('type')}
                  options={[
                    { value: 'missing', label: t('op.type.missing') },
                    { value: 'found', label: t('op.type.found') },
                  ]}
                />
              </div>

              <div>
                <Label htmlFor="name" hint={t('op.name.help')} optional>{t('op.name')}</Label>
                <div className="flex gap-xs">
                  <TextField id="name" value={form.name} onChange={set('name')} indic placeholder="—" />
                  {/* Voice input (Whisper) — first-class intake path (design.md §6) */}
                  <Button type="button" variant="secondary" icon="mic" title={t('op.voice')} aria-label={t('op.voice')} />
                </div>
              </div>

              <div className="grid gap-md sm:grid-cols-2">
                <div>
                  <Label htmlFor="age">{t('op.age')}</Label>
                  <SelectField id="age" value={form.age_band} onChange={set('age_band')} options={AGE_BANDS} placeholder="—" />
                </div>
                <div>
                  <Label htmlFor="gender">{t('op.gender')}</Label>
                  <SegmentedField value={form.gender} onChange={set('gender')} columns={3} options={GENDERS} />
                </div>
              </div>

              <div>
                <Label htmlFor="lang">{t('op.language')}</Label>
                <SelectField
                  id="lang"
                  value={form.language}
                  onChange={set('language')}
                  options={LANGUAGES.filter((l) => l.code !== 'en').map((l) => ({ value: l.label, label: `${l.native} · ${l.label}` }))}
                  placeholder="—"
                />
              </div>

              <div>
                <Label htmlFor="seen">{t('op.lastSeen')}</Label>
                <TextField id="seen" value={form.last_seen_location} onChange={set('last_seen_location')} indic placeholder="Ramkund Ghat" />
              </div>

              <div className="grid gap-md sm:grid-cols-2">
                <div>
                  <Label htmlFor="center">{t('op.center')}</Label>
                  <SelectField id="center" value={form.reporting_center} onChange={set('reporting_center')} options={CENTER_NAMES} />
                </div>
                <div>
                  <Label htmlFor="mobile" optional>{t('op.mobile')}</Label>
                  <TextField id="mobile" value={form.reporter_mobile} onChange={set('reporter_mobile')} inputMode="tel" placeholder="+91…" />
                </div>
              </div>

              <div>
                <Label htmlFor="desc">{t('op.description')}</Label>
                <TextArea id="desc" value={form.physical_description} onChange={set('physical_description')} indic rows={3}
                  placeholder="Saffron kurta, rudraksha mala…" />
              </div>
            </div>
          </Card>

          {/* Photo capture + single clear primary action */}
          <div className="grid content-start gap-md">
            <Panel title={<span className="inline-flex items-center gap-xs"><Icon name="camera" size={18} /> Photo</span>}>
              <div className="p-md">
                <PhotoCaptureControl onCapture={setPhoto} isMinor={minor} />
              </div>
            </Panel>
            <Button type="submit" size="lg" full disabled={busy} icon={busy ? undefined : 'check'}>
              {busy ? 'Saving…' : t('btn.submit')}
            </Button>
            <p className="text-center text-body-sm text-muted">{t('op.subtitle')}</p>
          </div>
        </form>
      ) : (
        <div className="grid gap-lg">
          {/* Saved confirmation */}
          <Card className="flex flex-wrap items-center justify-between gap-sm p-md">
            <div>
              <div className="flex items-center gap-xs">
                <Icon name="check" size={22} className="text-success" />
                <span className="text-title-lg text-ink">{t('op.submitted')}</span>
              </div>
              <p className="mt-xxs text-body-md text-muted">{t('op.submitted.sub', { id: result.case_id })}</p>
            </div>
            <Button variant="secondary" onClick={reset} icon="refresh">New report</Button>
          </Card>

          {/* Match panel: "Is this your mother?" */}
          <section>
            <div className="mb-sm flex items-center gap-xs">
              <h2 className="font-sans text-title-lg text-ink">{t('op.match.title')}</h2>
              <StatusBadge status="matched" size="sm" />
            </div>
            {confirmed ? (
              <Card className="flex items-center gap-sm p-md">
                <Icon name="doubleCheck" size={22} className="text-success" />
                <div>
                  <p className="text-title-md text-ink">Match confirmed</p>
                  <p className="text-body-sm text-muted">Linked {result.case_id} ↔ {confirmed.case_id}. The family is being notified.</p>
                </div>
              </Card>
            ) : match && match.candidates?.length ? (
              <div className="grid gap-md">
                {match.candidates.map((c) => (
                  <MatchCandidateCard
                    key={c.case_id}
                    candidate={c}
                    relation={form.gender === 'Female' ? 'mother' : form.gender === 'Male' ? 'father' : 'family member'}
                    onConfirm={(cand) => setConfirmed(cand)}
                    onReject={() => setMatch((m) => ({ ...m, candidates: m.candidates.filter((x) => x.case_id !== c.case_id) }))}
                  />
                ))}
              </div>
            ) : (
              <Card className="p-md text-body-md text-muted">
                <Icon name="dots" size={18} className="mr-xs inline align-[-3px]" />
                No matches yet — we’ll keep searching and alert this centre the moment someone is found.
              </Card>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
