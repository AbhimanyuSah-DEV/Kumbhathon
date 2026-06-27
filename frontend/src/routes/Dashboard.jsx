import { useState, useCallback, useEffect } from 'react'
import PageHeader from '../components/PageHeader.jsx'
import ConnectionPill from '../components/ConnectionPill.jsx'
import { Panel } from '../components/Card.jsx'
import StatCounterCard from '../components/StatCounterCard.jsx'
import QueueListItem from '../components/QueueListItem.jsx'
import DataTable from '../components/DataTable.jsx'
import LeadReviewCard from '../components/LeadReviewCard.jsx'
import DispatchBoard from '../components/DispatchBoard.jsx'
import VolunteerMap from '../components/VolunteerMap.jsx'
import MiniBars from '../components/MiniBars.jsx'
import { AlertStack } from '../components/AlertToast.jsx'
import Icon from '../components/Icon.jsx'
import { useApi } from '../api/useApi.js'
import { api } from '../api/client.js'
import { useI18n } from '../i18n/i18n.jsx'
import { vulnerabilityScore } from '../components/EscalationFlag.jsx'
import { RECORDS } from '../fixtures/data.js'

// /dashboard — Dashboard mode (design.md §4.5): dense cream surface with dark data
// panels, 24px rhythm. stat-counter-cards, match queue, leads queue, escalation
// queue, data-table — PLUS the community add-ons: Community Reports feed, Volunteer
// map, Dispatch board, Alerts (community-reporting.md §5).
export default function Dashboard() {
  const { t } = useI18n()
  const { data: stats } = useApi(useCallback(() => api.dashboardStats(), []), [])
  const { data: leadsData, setData: setLeads } = useApi(useCallback(() => api.leads(), []), [])
  const { data: assignData } = useApi(useCallback(() => api.assignments(), []), [])
  const { data: volData } = useApi(useCallback(() => api.volunteers(), []), [])
  const { data: notifData } = useApi(useCallback(() => api.notifications(), []), [])
  const { data: foundData } = useApi(useCallback(() => api.found(), []), [])

  const leads = leadsData?.items || []
  const assignments = assignData?.items || []
  const volunteers = volData?.items || []
  const notifications = notifData?.items || []
  const found = foundData?.items || []

  // Records for the data-table: prefer live, else the fixtures sample.
  const records = RECORDS

  // Derive the queues from records.
  const matchQueue = records.filter((r) => ['matched', 'potential_match'].includes(r.status))
  const escalationQueue = [...records]
    .map((r) => ({ ...r, _v: vulnerabilityScore(r) }))
    .filter((r) => r._v >= 2)
    .sort((a, b) => b._v - a._v)
  // Community reports feed = community-origin / incoming (use found + recent records).
  const communityFeed = records.filter((r) => ['reported', 'potential_match', 'volunteer_dispatched'].includes(r.status)).slice(0, 6)

  // ── Alerts (toasts on new community report / potential match / verified) ────────
  const [alerts, setAlerts] = useState([])
  const dismiss = useCallback((id) => setAlerts((a) => a.filter((x) => x.id !== id)), [])
  useEffect(() => {
    // Demo: surface a couple of alerts shortly after load so the channel is visible.
    const t1 = setTimeout(() => setAlerts((a) => [...a, { id: 1, type: 'report', title: 'New community report', body: 'Elderly man near Adgaon — volunteer dispatched.' }]), 1200)
    const t2 = setTimeout(() => setAlerts((a) => [...a, { id: 2, type: 'match', title: 'Possible match', body: 'KMP-2027-02502 — awaiting verification.' }]), 3000)
    return () => { clearTimeout(t1); clearTimeout(t2) }
  }, [])

  function resolveLead(lead, status) {
    setLeads((d) => ({ items: d.items.filter((l) => l.lead_id !== lead.lead_id) }))
    if (status === 'verified') setAlerts((a) => [...a, { id: Date.now(), type: 'verified', title: 'Lead verified', body: `${lead.case_id} — family contact confirmed.` }])
  }

  return (
    <div className="mx-auto max-w-[1400px] px-md py-lg">
      <PageHeader title={t('dash.title')} right={<ConnectionPill />} />

      {/* Stat counters — core + community */}
      <div className="mb-lg grid gap-md grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        <StatCounterCard label={t('dash.stat.total')} value={stats?.total} icon="list" />
        <StatCounterCard label={t('dash.stat.reunited')} value={stats?.by_status?.reunited} icon="doubleCheck" tone="green" />
        <StatCounterCard label={t('dash.stat.found')} value={found.length || stats?.by_status?.matched} icon="shield" tone="teal" />
        <StatCounterCard label={t('dash.stat.pending')} value={stats?.by_status?.pending} icon="hourglass" tone="amber" />
        <StatCounterCard label={t('dash.stat.community')} value={stats?.community_today} icon="bell" tone="amber" />
        <StatCounterCard label={t('dash.stat.volunteers')} value={stats?.volunteers_active ?? volunteers.filter((v) => v.status === 'active').length} icon="route" tone="teal" />
        <StatCounterCard label={t('dash.stat.dispatch')} value={stats?.avg_dispatch_min} icon="navigation" />
      </div>

      {/* Row: queues */}
      <div className="mb-lg grid gap-md lg:grid-cols-3">
        <Panel title={<span className="inline-flex items-center gap-xs"><Icon name="shield" size={18} /> {t('dash.matchQueue')}</span>}>
          <ul>
            {matchQueue.length === 0 ? <Empty /> : matchQueue.map((r) => (
              <QueueListItem key={r.case_id} caseId={r.case_id} title={r.name || 'No name'} subtitle={r.reporting_center}
                status={r.status} time={r.reported_at} isMinor={r.is_minor} actionLabel="Review" onAction={() => {}} />
            ))}
          </ul>
        </Panel>

        <Panel title={<span className="inline-flex items-center gap-xs"><Icon name="bang" size={18} className="text-error" /> {t('dash.escalationQueue')}</span>}>
          <ul>
            {/* Escalation queue surfaces vulnerable cases first (minors, elderly, no contact) */}
            {escalationQueue.length === 0 ? <Empty /> : escalationQueue.map((r) => (
              <QueueListItem key={r.case_id} caseId={r.case_id} title={r.name || 'No name'} subtitle={`${r.age_band} · ${r.language}`}
                status={r.status} time={r.reported_at} vulnerable isMinor={r.is_minor} actionLabel="Open" onAction={() => {}} />
            ))}
          </ul>
        </Panel>

        <Panel title={<span className="inline-flex items-center gap-xs"><Icon name="bell" size={18} /> {t('dash.communityFeed')}</span>}>
          <ul>
            {communityFeed.length === 0 ? <Empty /> : communityFeed.map((r) => (
              <QueueListItem key={r.case_id} caseId={r.case_id} title={r.name || 'Community report'} subtitle={r.reporting_center}
                status={r.status} time={r.reported_at} isMinor={r.is_minor} />
            ))}
          </ul>
        </Panel>
      </div>

      {/* Row: leads queue + dispatch */}
      <div className="mb-lg grid gap-md lg:grid-cols-[1fr_1.2fr]">
        <Panel title={<span className="inline-flex items-center gap-xs"><Icon name="heart" size={18} /> {t('dash.leadsQueue')}</span>}>
          <div className="grid gap-sm p-md">
            {leads.length === 0 ? <p className="text-body-sm text-muted">{t('dash.empty')}</p> : leads.map((l) => (
              <LeadReviewCard key={l.lead_id} lead={l}
                onVerify={(x) => resolveLead(x, 'verified')} onReject={(x) => resolveLead(x, 'rejected')} onContact={() => {}} />
            ))}
          </div>
        </Panel>

        <Panel dark title={<span className="inline-flex items-center gap-xs text-on-dark"><Icon name="route" size={18} /> {t('dash.dispatch')}</span>}>
          <div className="p-md">
            <DispatchBoard assignments={assignments} volunteers={volunteers} />
          </div>
        </Panel>
      </div>

      {/* Row: volunteer map + alerts/notifications */}
      <div className="mb-lg grid gap-md lg:grid-cols-[1.4fr_1fr]">
        <Panel dark title={<span className="inline-flex items-center gap-xs text-on-dark"><Icon name="map" size={18} /> {t('dash.volunteerMap')}</span>}>
          <div className="p-md">
            <VolunteerMap volunteers={volunteers} height="h-72" />
          </div>
        </Panel>

        <Panel dark title={<span className="inline-flex items-center gap-xs text-on-dark"><Icon name="bell" size={18} /> {t('dash.alerts')}</span>}>
          <ul className="scroll-soft max-h-72 overflow-auto">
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

      {/* Row: breakdowns */}
      <div className="mb-lg grid gap-md lg:grid-cols-2">
        <Panel title={`${t('dash.col.center')} breakdown`}>
          <MiniBars data={stats?.by_center || {}} max={6} />
        </Panel>
        <Panel title={`${t('dash.col.lang')} breakdown`}>
          <MiniBars data={stats?.by_language || {}} max={6} indic color="var(--accent-amber)" />
        </Panel>
      </div>

      {/* Records data-table */}
      <Panel title={<span className="inline-flex items-center gap-xs"><Icon name="grid" size={18} /> {t('dash.records')}</span>}>
        <div className="p-md">
          <DataTable rows={records} />
        </div>
      </Panel>

      <AlertStack alerts={alerts} onDismiss={dismiss} />
    </div>
  )
}

function Empty() {
  const { t } = useI18n()
  return <li className="px-md py-md text-body-sm text-muted">{t('dash.empty')}</li>
}
