import { useState, useCallback, useEffect } from 'react'
import PageHeader from '../../components/PageHeader.jsx'
import { Panel } from '../../components/Card.jsx'
import StatCounterCard from '../../components/StatCounterCard.jsx'
import MiniBars from '../../components/MiniBars.jsx'
import DataTable from '../../components/DataTable.jsx'
import { AlertStack } from '../../components/AlertToast.jsx'
import Icon from '../../components/Icon.jsx'
import { useI18n } from '../../i18n/i18n.jsx'
import { useAdminData } from '../../state/adminData.jsx'

// Admin → Overview. Stat counters (core + community) + breakdowns + the full records
// data-table. Reuses StatCounterCard, MiniBars, DataTable. Alerts surface here as the
// always-on command channel (community-reporting.md §6).
export default function AdminOverview() {
  const { t } = useI18n()
  const { stats, found, volunteers, records } = useAdminData()

  const [alerts, setAlerts] = useState([])
  const dismiss = useCallback((id) => setAlerts((a) => a.filter((x) => x.id !== id)), [])
  useEffect(() => {
    const t1 = setTimeout(() => setAlerts((a) => [...a, { id: 1, type: 'report', title: 'New community report', body: 'Elderly man near Adgaon — volunteer dispatched.' }]), 1200)
    const t2 = setTimeout(() => setAlerts((a) => [...a, { id: 2, type: 'match', title: 'Possible match', body: 'KMP-2027-02502 — awaiting verification.' }]), 3000)
    return () => { clearTimeout(t1); clearTimeout(t2) }
  }, [])

  return (
    <div className="px-md py-lg">
      <PageHeader title={t('admin.title')} serif={false} showSource={false} />

      <div className="mb-lg grid gap-md grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        <StatCounterCard label={t('dash.stat.total')} value={stats?.total} icon="list" />
        <StatCounterCard label={t('dash.stat.reunited')} value={stats?.by_status?.reunited} icon="doubleCheck" tone="green" />
        <StatCounterCard label={t('dash.stat.found')} value={found.length || stats?.by_status?.matched} icon="shield" tone="teal" />
        <StatCounterCard label={t('dash.stat.pending')} value={stats?.by_status?.pending} icon="hourglass" tone="amber" />
        <StatCounterCard label={t('dash.stat.community')} value={stats?.community_today} icon="bell" tone="amber" />
        <StatCounterCard label={t('dash.stat.volunteers')} value={stats?.volunteers_active ?? volunteers.filter((v) => v.status === 'active').length} icon="route" tone="teal" />
        <StatCounterCard label={t('dash.stat.dispatch')} value={stats?.avg_dispatch_min} icon="navigation" />
      </div>

      <div className="mb-lg grid gap-md lg:grid-cols-2">
        <Panel title={`${t('dash.col.center')} breakdown`}>
          <MiniBars data={stats?.by_center || {}} max={6} />
        </Panel>
        <Panel title={`${t('dash.col.lang')} breakdown`}>
          <MiniBars data={stats?.by_language || {}} max={6} indic color="var(--accent-amber)" />
        </Panel>
      </div>

      <Panel title={<span className="inline-flex items-center gap-xs"><Icon name="grid" size={18} /> {t('dash.records')}</span>}>
        <div className="p-md"><DataTable rows={records} /></div>
      </Panel>

      <AlertStack alerts={alerts} onDismiss={dismiss} />
    </div>
  )
}
