import PageHeader from '../../components/PageHeader.jsx'
import { Panel } from '../../components/Card.jsx'
import QueueListItem from '../../components/QueueListItem.jsx'
import Icon from '../../components/Icon.jsx'
import { useI18n } from '../../i18n/i18n.jsx'
import { useAdminData } from '../../state/adminData.jsx'

// Admin → Escalation Queue: vulnerable cases first (minors & medical > elderly >
// others — community-reporting.md §7). Reuses QueueListItem with the escalation flag.
export default function Escalation() {
  const { t } = useI18n()
  const { escalationQueue } = useAdminData()

  return (
    <div className="px-md py-lg">
      <PageHeader title={t('dash.escalationQueue')} serif={false} showSource={false} />
      <Panel title={<span className="inline-flex items-center gap-xs"><Icon name="bang" size={18} className="text-error" /> {t('dash.escalationQueue')}</span>}>
        <ul>
          {escalationQueue.length === 0 ? (
            <li className="px-md py-md text-body-sm text-muted">{t('dash.empty')}</li>
          ) : (
            escalationQueue.map((r) => (
              <QueueListItem
                key={r.case_id}
                caseId={r.case_id}
                title={r.name || 'No name'}
                subtitle={`${r.age_band} · ${r.language} · ${r.reporting_center}`}
                status={r.status}
                time={r.reported_at}
                vulnerable
                isMinor={r.is_minor}
                actionLabel="Open"
                onAction={() => {}}
              />
            ))
          )}
        </ul>
      </Panel>
    </div>
  )
}
