import { useCallback, useState } from 'react'
import PageHeader from '../components/PageHeader.jsx'
import AssignmentCard from '../components/AssignmentCard.jsx'
import Icon from '../components/Icon.jsx'
import Modal from '../components/Modal.jsx'
import Button from '../components/Button.jsx'
import { Label, TextField } from '../components/Field.jsx'
import { useApi } from '../api/useApi.js'
import { api } from '../api/client.js'
import { useI18n } from '../i18n/i18n.jsx'

// /volunteer — Volunteer view: incoming assignment-cards with Accept / En route /
// On site / Verified. Minors require a guardian-proof gate before reunion.
export default function Volunteer() {
  const { t } = useI18n()
  const { data, setData } = useApi(useCallback(() => api.assignments(), []), [])
  const items = data?.items || []
  const [verifyFor, setVerifyFor] = useState(null)
  const [guardian, setGuardian] = useState('')

  function patch(id, status) {
    setData((d) => ({ items: d.items.map((a) => (a.assignment_id === id ? { ...a, status } : a)) }))
  }

  async function advance(a, status) {
    patch(a.assignment_id, status) // optimistic
    try { await api.setAssignmentStatus(a.assignment_id, status) } catch { /* queued offline */ }
  }

  function startVerify(a) {
    // Guardian proof gate for minors (community-reporting.md §10).
    if (a.person?.is_minor) { setVerifyFor(a); return }
    completeVerify(a)
  }

  async function completeVerify(a, guardianProof) {
    patch(a.assignment_id, 'completed')
    setVerifyFor(null); setGuardian('')
    try {
      await api.verifyCase(a.case_id, guardianProof ? { guardian_proof: guardianProof } : {})
      await api.setAssignmentStatus(a.assignment_id, 'completed')
    } catch { /* queued offline */ }
  }

  // Active assignments first; completed shown after, dimmed.
  const active = items.filter((a) => a.status !== 'completed')
  const done = items.filter((a) => a.status === 'completed')

  return (
    <div className="mx-auto max-w-3xl px-md py-lg">
      <PageHeader title={t('vol.title')} subtitle={t('vol.subtitle')} serif={false} />

      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-sm py-xxl text-center text-muted">
          <Icon name="route" size={40} />
          <p className="text-body-md">{t('vol.none')}</p>
        </div>
      ) : (
        <div className="grid gap-md">
          {active.map((a) => (
            <AssignmentCard key={a.assignment_id} assignment={a} onAdvance={advance} onVerify={startVerify} />
          ))}
          {done.length > 0 && (
            <>
              <p className="mt-md text-caption-uc uppercase text-muted">Completed</p>
              <div className="grid gap-md opacity-70">
                {done.map((a) => (
                  <AssignmentCard key={a.assignment_id} assignment={a} />
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Guardian-proof gate for minors */}
      <Modal open={!!verifyFor} onClose={() => setVerifyFor(null)} title={t('vol.verified')} maxWidth="max-w-md">
        <div className="grid gap-md">
          <p className="flex items-start gap-xxs rounded-md bg-error/10 p-sm text-body-sm text-error">
            <Icon name="bang" size={16} className="mt-[2px] shrink-0" strokeWidth={2.2} />
            {t('vol.guardianGate')}
          </p>
          <div>
            <Label htmlFor="g">Guardian ID / proof reference</Label>
            <TextField id="g" value={guardian} onChange={setGuardian} placeholder="e.g. Aadhaar last 4 + relationship" />
          </div>
          <Button icon="check" disabled={!guardian.trim()} onClick={() => completeVerify(verifyFor, guardian)}>
            {t('vol.verified')}
          </Button>
        </div>
      </Modal>
    </div>
  )
}
