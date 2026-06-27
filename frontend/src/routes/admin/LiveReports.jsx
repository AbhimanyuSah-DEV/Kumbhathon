import PageHeader from '../../components/PageHeader.jsx'
import { Panel } from '../../components/Card.jsx'
import QueueListItem from '../../components/QueueListItem.jsx'
import Icon from '../../components/Icon.jsx'
import { useI18n } from '../../i18n/i18n.jsx'
import { useAdminData } from '../../state/adminData.jsx'

// Admin → Live Reports: incoming community report-lost / report-found feed.
// Reuses QueueListItem. Vulnerable cases (minors, elderly) carry the escalation flag.
export default function LiveReports() {
  const { t } = useI18n()
  const { communityFeed, notifications } = useAdminData()

  return (
    <div className="px-md py-lg">
      <PageHeader title={t('dash.communityFeed')} serif={false} showSource={false} />
      <div className="grid gap-md lg:grid-cols-[1.4fr_1fr]">
        <Panel title={<span className="inline-flex items-center gap-xs"><Icon name="bell" size={18} /> {t('dash.communityFeed')}</span>}>
          <ul>
            {communityFeed.length === 0 ? (
              <li className="px-md py-md text-body-sm text-muted">{t('dash.empty')}</li>
            ) : (
              communityFeed.map((r) => (
                <QueueListItem
                  key={r.case_id}
                  caseId={r.case_id}
                  title={r.name || 'Community report'}
                  subtitle={`${r.reporting_center} · ${r.language}`}
                  status={r.status}
                  time={r.reported_at}
                  isMinor={r.is_minor}
                  vulnerable={r.is_minor}
                />
              ))
            )}
          </ul>
        </Panel>

        <Panel dark title={<span className="inline-flex items-center gap-xs text-on-dark"><Icon name="bell" size={18} /> {t('dash.alerts')}</span>}>
          <ul className="scroll-soft max-h-[60vh] overflow-auto">
            {notifications.map((n) => (
              <li key={n.notification_id} className="flex items-center gap-sm border-b border-white/8 px-md py-sm text-body-sm text-on-dark-soft last:border-0">
                <Icon name="bell" size={16} className="shrink-0" />
                <span className="font-mono">{n.case_id}</span>
                <span className="capitalize">→ {n.target_type}</span>
                <span className="ml-auto rounded-pill bg-white/10 px-xs text-caption capitalize">{n.status}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  )
}
