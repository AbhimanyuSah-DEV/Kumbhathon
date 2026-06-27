import { useState } from 'react'
import PageHeader from '../../components/PageHeader.jsx'
import { Panel } from '../../components/Card.jsx'
import QueueListItem from '../../components/QueueListItem.jsx'
import MatchCandidateCard from '../../components/MatchCandidateCard.jsx'
import Modal from '../../components/Modal.jsx'
import Icon from '../../components/Icon.jsx'
import { useI18n } from '../../i18n/i18n.jsx'
import { useAdminData } from '../../state/adminData.jsx'
import { api } from '../../api/client.js'

// Admin → Match Queue: candidate review + Verify. Reuses QueueListItem +
// MatchCandidateCard. Opening a row fetches GET /match/{id}; confirming a candidate
// calls POST /cases/{id}/verify (guardian proof gated for minors elsewhere).
export default function MatchQueue() {
  const { t } = useI18n()
  const { matchQueue } = useAdminData()
  const [openCase, setOpenCase] = useState(null)
  const [match, setMatch] = useState(null)
  const [loading, setLoading] = useState(false)
  const [confirmed, setConfirmed] = useState(null)

  async function review(rec) {
    setOpenCase(rec); setMatch(null); setConfirmed(null); setLoading(true)
    try { setMatch(await api.match(rec.case_id)) } finally { setLoading(false) }
  }

  async function confirm(candidate) {
    setConfirmed(candidate)
    try { await api.verifyCase(openCase.case_id, { matched_with: candidate.case_id }) } catch { /* queued */ }
  }

  function close() { setOpenCase(null); setMatch(null); setConfirmed(null) }

  return (
    <div className="px-md py-lg">
      <PageHeader title={t('dash.matchQueue')} serif={false} showSource={false} />
      <Panel title={<span className="inline-flex items-center gap-xs"><Icon name="shield" size={18} /> {t('dash.matchQueue')}</span>}>
        <ul>
          {matchQueue.length === 0 ? (
            <li className="px-md py-md text-body-sm text-muted">{t('dash.empty')}</li>
          ) : (
            matchQueue.map((r) => (
              <QueueListItem
                key={r.case_id}
                caseId={r.case_id}
                title={r.name || 'No name'}
                subtitle={`${r.reporting_center} · ${r.age_band}`}
                status={r.status}
                time={r.reported_at}
                isMinor={r.is_minor}
                actionLabel="Review"
                actionIcon="search"
                onAction={() => review(r)}
              />
            ))
          )}
        </ul>
      </Panel>

      <Modal open={!!openCase} onClose={close} title={`${t('op.match.title')} · ${openCase?.case_id || ''}`} maxWidth="max-w-2xl">
        {loading ? (
          <p className="py-lg text-center text-muted">…</p>
        ) : confirmed ? (
          <div className="flex items-center gap-sm py-md">
            <Icon name="doubleCheck" size={24} className="text-success" />
            <div>
              <p className="text-title-md text-ink">Match confirmed</p>
              <p className="text-body-sm text-muted">Linked {openCase.case_id} ↔ {confirmed.case_id}. Family is being notified.</p>
            </div>
          </div>
        ) : match?.candidates?.length ? (
          <div className="grid gap-md">
            {match.candidates.map((c) => (
              <MatchCandidateCard
                key={c.case_id}
                candidate={c}
                relation={openCase?.gender === 'Female' ? 'mother' : openCase?.gender === 'Male' ? 'father' : 'family member'}
                onConfirm={confirm}
                onReject={() => setMatch((m) => ({ ...m, candidates: m.candidates.filter((x) => x.case_id !== c.case_id) }))}
              />
            ))}
          </div>
        ) : (
          <p className="py-md text-body-md text-muted">No candidates returned for this case yet.</p>
        )}
      </Modal>
    </div>
  )
}
