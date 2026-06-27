import { useState } from 'react'
import Modal from './Modal.jsx'
import { Label, TextField, SelectField } from './Field.jsx'
import Button from './Button.jsx'
import Icon from './Icon.jsx'
import { useI18n } from '../i18n/i18n.jsx'
import { api } from '../api/client.js'

// lead-form (design.md §5): public "I know this person". Relationship, contact,
// evidence fields. Plain-language helper text. Submits a LEAD and returns no PII —
// authorities contact the claimant ("leads are leads, not reveals").
const RELATIONSHIPS = ['son', 'daughter', 'spouse', 'parent', 'sibling', 'grandchild', 'relative', 'neighbour', 'friend', 'other']

export default function LeadForm({ open, onClose, person }) {
  const { t } = useI18n()
  const [rel, setRel] = useState('')
  const [contact, setContact] = useState('')
  const [evidence, setEvidence] = useState([''])
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(null)

  function setEv(i, v) { setEvidence((e) => e.map((x, idx) => (idx === i ? v : x))) }
  function addEv() { setEvidence((e) => [...e, '']) }

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    try {
      const res = await api.submitLead({
        case_id: person.case_id,
        claimant_relationship: rel || 'relative',
        claimant_contact: contact,
        evidence: evidence.map((x) => x.trim()).filter(Boolean),
      })
      setDone(res) // NOTE: response carries NO PII / location (contract guarantee)
    } finally {
      setBusy(false)
    }
  }

  function close() {
    onClose?.()
    // reset for next time
    setTimeout(() => { setRel(''); setContact(''); setEvidence(['']); setDone(null) }, 200)
  }

  return (
    <Modal open={open} onClose={close} title={t('lead.title')}>
      {done ? (
        <div className="flex flex-col items-center gap-sm py-md text-center">
          <span className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-success/15 text-success">
            <Icon name="check" size={34} />
          </span>
          <h3 className="text-title-lg text-ink">{t('lead.submitted')}</h3>
          <p className="max-w-md text-body-md text-muted">{t('lead.submitted.sub', { id: done.lead_id })}</p>
          <Button variant="secondary" onClick={close} className="mt-xs">{t('btn.cancel')}</Button>
        </div>
      ) : (
        <form onSubmit={submit} className="grid gap-md">
          <p className="flex items-start gap-xxs rounded-md bg-info/8 p-sm text-body-sm text-body">
            <Icon name="shield" size={16} className="mt-[2px] shrink-0 text-accent-teal" />
            {t('lead.intro')}
          </p>

          <div className="rounded-md border border-hairline bg-surface-soft px-sm py-xs text-body-sm">
            <span className="font-mono text-muted">{person?.case_id}</span> · {person?.found_at_center}
          </div>

          <div>
            <Label htmlFor="rel">{t('lead.relationship')}</Label>
            <SelectField id="rel" value={rel} onChange={setRel} options={RELATIONSHIPS} placeholder="—" />
          </div>

          <div>
            <Label htmlFor="contact">{t('lead.contact')}</Label>
            <TextField id="contact" value={contact} onChange={setContact} inputMode="tel" placeholder="+91…" required />
          </div>

          <div>
            <Label hint={t('lead.evidence.help')}>{t('lead.evidence')}</Label>
            <div className="grid gap-xs">
              {evidence.map((ev, i) => (
                <TextField key={i} value={ev} onChange={(v) => setEv(i, v)} indic placeholder={t('lead.evidence.help')} />
              ))}
            </div>
            <button type="button" onClick={addEv} className="mt-xs inline-flex items-center gap-xxs text-body-sm text-primary-active min-h-tap">
              <Icon name="bang" size={14} className="rotate-45" /> {t('lead.addEvidence')}
            </button>
          </div>

          <Button type="submit" full disabled={busy} icon="heart">
            {busy ? '…' : t('btn.submit')}
          </Button>
        </form>
      )}
    </Modal>
  )
}
