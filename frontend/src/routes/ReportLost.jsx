import { useState } from 'react'
import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader.jsx'
import { Card } from '../components/Card.jsx'
import { Label, TextField, TextArea, SelectField, SegmentedField } from '../components/Field.jsx'
import Button from '../components/Button.jsx'
import Icon from '../components/Icon.jsx'
import Stepper from '../components/Stepper.jsx'
import PhotoCaptureControl from '../components/PhotoCaptureControl.jsx'
import MapPicker from '../components/MapPicker.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import EscalationFlag from '../components/EscalationFlag.jsx'
import { useI18n } from '../i18n/i18n.jsx'
import { api } from '../api/client.js'
import { AGE_BANDS, GENDERS, REPORTER_ROLES, isMinor } from '../lib/constants.js'
import { LANGUAGES } from '../i18n/languages.js'

// /community/report-lost — Good Samaritan reports a lost person (community-reporting.md
// §13): photo → details (large fields, language, medical toggle) → map GPS pin →
// optional contact → SUCCESS: case ID, nearest centre, route, "a volunteer has been
// notified." Calls POST /community/report-lost. Reassurance tone throughout.
const empty = {
  reporter_role: 'samaritan', reporter_name: '', reporter_contact: '',
  age_band: '', gender: '', language: '', clothing: '', identifying_features: '',
  medical_notes: '', report_lat: null, report_lng: null,
}

export default function ReportLost() {
  const { t } = useI18n()
  const [step, setStep] = useState(0)
  const [form, setForm] = useState(empty)
  const [photo, setPhoto] = useState(null)
  const [pos, setPos] = useState(null)
  const [hasMedical, setHasMedical] = useState(false)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }))
  const minor = isMinor(form.age_band)
  const steps = [t('comm.lost.step.photo'), t('comm.lost.step.details'), t('comm.lost.step.location'), t('comm.lost.step.contact')]

  async function submit() {
    setBusy(true)
    try {
      const payload = {
        reporter_role: form.reporter_role,
        reporter_name: form.reporter_name,
        reporter_contact: form.reporter_contact,
        report_lat: pos?.[0] ?? null,
        report_lng: pos?.[1] ?? null,
        age_band: form.age_band,
        gender: form.gender,
        language: form.language,
        clothing: form.clothing,
        identifying_features: form.identifying_features,
        medical_notes: hasMedical ? form.medical_notes : '',
      }
      const res = await api.reportLost(payload)
      if (photo) { try { await api.uploadPhoto(res.case_id, photo) } catch { /* queued offline */ } }
      setResult(res)
    } finally {
      setBusy(false)
    }
  }

  // ── Success screen ──────────────────────────────────────────────────────────
  if (result) {
    const nc = result.nearest_center || {}
    return (
      <div className="mx-auto max-w-2xl px-md py-lg">
        <Card className="overflow-hidden">
          <div className="flex flex-col items-center gap-sm bg-info/8 p-lg text-center">
            <span className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-accent-teal/20 text-[#2c7066]">
              <Icon name="route" size={34} />
            </span>
            <h2 className="font-display text-display-sm text-ink">{t('comm.success.title')}</h2>
            <StatusBadge status="volunteer_dispatched" />
            {result.is_minor && <EscalationFlag label={t('minor.flag')} />}
          </div>

          <dl className="grid gap-px bg-hairline">
            <Row label={t('comm.success.caseId')} value={<span className="font-mono">{result.case_id}</span>} />
            <Row label={t('comm.success.nearest')} value={<span>{nc.name}{nc.distance_m != null && ` — ${nc.distance_m} m`}</span>} icon="pin" />
            <Row label={t('comm.success.route')} value={result.navigation_hint || nc.route_hint} icon="navigation" />
          </dl>

          <div className="flex items-start gap-xs bg-success/8 p-md text-body-md">
            <Icon name="check" size={20} className="mt-[2px] shrink-0 text-success" />
            <div>
              <p className="font-medium text-ink">{t('comm.success.notified')}</p>
              <p className="mt-xxs text-muted">{t('comm.success.walk')}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-xs p-md">
            <Link to="/report/map-full" className="flex-1"><Button variant="secondary" full icon="map">{t('map.title')}</Button></Link>
            <Link to="/report" className="flex-1"><Button variant="ghost" full>{t('btn.back')}</Button></Link>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl px-md py-lg">
      <PageHeader title={t('comm.lost.title')} showSource={false} />
      <Stepper steps={steps} current={step} />

      <Card className="p-md">
        {step === 0 && (
          <div className="grid gap-md">
            <PhotoCaptureControl onCapture={setPhoto} isMinor={minor} />
            <p className="text-body-sm text-muted">An unusable or missing photo is okay — we can still create the report from a description.</p>
          </div>
        )}

        {step === 1 && (
          <div className="grid gap-md">
            <div>
              <Label>{t('comm.lost.role')}</Label>
              <SelectField value={form.reporter_role} onChange={set('reporter_role')} options={REPORTER_ROLES} />
            </div>
            <div className="grid gap-md sm:grid-cols-2">
              <div>
                <Label>{t('op.age')}</Label>
                <SelectField value={form.age_band} onChange={set('age_band')} options={AGE_BANDS} placeholder="—" />
              </div>
              <div>
                <Label>{t('op.gender')}</Label>
                <SegmentedField value={form.gender} onChange={set('gender')} columns={3} options={GENDERS} />
              </div>
            </div>
            <div>
              <Label>{t('op.language')}</Label>
              <SelectField value={form.language} onChange={set('language')}
                options={LANGUAGES.filter((l) => l.code !== 'en').map((l) => ({ value: l.label, label: `${l.native} · ${l.label}` }))} placeholder="—" />
            </div>
            <div>
              <Label htmlFor="cloth">{t('comm.lost.clothing')}</Label>
              <TextField id="cloth" value={form.clothing} onChange={set('clothing')} indic placeholder="Green saree, gold bangles…" />
            </div>
            <div>
              <Label htmlFor="feat" optional>{t('comm.lost.features')}</Label>
              <TextField id="feat" value={form.identifying_features} onChange={set('identifying_features')} indic placeholder="Walks with a limp…" />
            </div>
            <div>
              <label className="flex items-center gap-xs rounded-md border border-hairline bg-surface-soft px-sm min-h-tap text-body-md cursor-pointer">
                <input type="checkbox" checked={hasMedical} onChange={(e) => setHasMedical(e.target.checked)} className="h-5 w-5 accent-[var(--primary)]" />
                {t('comm.lost.medicalToggle')}
              </label>
              {hasMedical && (
                <TextArea className="mt-xs" value={form.medical_notes} onChange={set('medical_notes')} indic placeholder="Diabetic, needs medication…" rows={2} />
              )}
            </div>
          </div>
        )}

        {step === 2 && <MapPicker value={pos} onChange={setPos} />}

        {step === 3 && (
          <div className="grid gap-md">
            <p className="flex items-start gap-xxs rounded-md bg-info/8 p-sm text-body-sm text-body">
              <Icon name="shield" size={16} className="mt-[2px] shrink-0 text-accent-teal" />
              {t('comm.lost.contactOptional')} Your contact is protected and never shown to other users.
            </p>
            <div>
              <Label htmlFor="rn" optional>Your name</Label>
              <TextField id="rn" value={form.reporter_name} onChange={set('reporter_name')} indic />
            </div>
            <div>
              <Label htmlFor="rc" optional>Your mobile</Label>
              <TextField id="rc" value={form.reporter_contact} onChange={set('reporter_contact')} inputMode="tel" placeholder="+91…" />
            </div>
          </div>
        )}
      </Card>

      {/* Step nav */}
      <div className="mt-md flex items-center justify-between gap-xs">
        <Button variant="ghost" icon="arrowLeft" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>
          {t('btn.back')}
        </Button>
        {step < steps.length - 1 ? (
          <Button icon="chevronRight" iconRight="chevronRight" onClick={() => setStep((s) => s + 1)}>{t('btn.next')}</Button>
        ) : (
          <Button size="lg" disabled={busy} icon="check" onClick={submit}>{busy ? '…' : t('btn.submit')}</Button>
        )}
      </div>
    </div>
  )
}

function Row({ label, value, icon }) {
  return (
    <div className="flex items-center justify-between gap-sm bg-canvas px-md py-sm">
      <dt className="flex items-center gap-xxs text-body-sm text-muted">
        {icon && <Icon name={icon} size={15} className="text-accent-teal" />}
        {label}
      </dt>
      <dd className="text-body-md text-ink">{value}</dd>
    </div>
  )
}
