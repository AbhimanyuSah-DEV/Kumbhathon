import Icon from './Icon.jsx'
import Button from './Button.jsx'
import StatusBadge from './StatusBadge.jsx'
import { useI18n } from '../i18n/i18n.jsx'
import { timeAgo } from '../lib/format.js'

// lead-review-card (design.md §5): authority queue item — claim details + evidence
// checklist, Verify / Reject, "Contact claimant" action. The claimant's contact is
// shown to AUTHORITIES only (never returned to the public claimant — leads ≠ reveals).
export default function LeadReviewCard({ lead, onVerify, onReject, onContact }) {
  const { t } = useI18n()
  const statusMap = { new: 'reported', reviewing: 'pending', verified: 'verified', rejected: 'unresolved' }
  return (
    <div className="rounded-lg border border-hairline bg-surface-card p-md">
      <div className="flex flex-wrap items-center justify-between gap-xs">
        <div className="flex items-center gap-xs">
          <span className="font-mono text-body-sm text-muted">{lead.case_id}</span>
          <StatusBadge status={statusMap[lead.status] || 'reported'} size="sm" />
        </div>
        <span className="text-caption text-muted">{timeAgo(lead.submitted_at, t)}</span>
      </div>

      <p className="mt-xs text-title-sm text-ink">
        Claims to be the <span className="text-primary-active">{lead.claimant_relationship}</span>
      </p>

      {/* Evidence checklist */}
      <ul className="mt-xs grid gap-xxs">
        {(lead.evidence || []).map((e, i) => (
          <li key={i} className="flex items-start gap-xxs text-body-sm text-body">
            <Icon name="check" size={15} className="mt-[2px] shrink-0 text-accent-teal" strokeWidth={2.2} />
            <span className="font-indic">{e}</span>
          </li>
        ))}
      </ul>

      <div className="mt-sm flex flex-wrap gap-xs">
        <Button variant="primary" size="md" icon="check" onClick={() => onVerify?.(lead)}>{t('btn.verify')}</Button>
        <Button variant="secondary" size="md" icon="x" onClick={() => onReject?.(lead)}>{t('btn.reject')}</Button>
        <Button variant="ghost" size="md" icon="phone" onClick={() => onContact?.(lead)}>{t('btn.contactClaimant')}</Button>
      </div>
    </div>
  )
}
