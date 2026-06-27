import { useState } from 'react'
import PageHeader from '../../components/PageHeader.jsx'
import { Panel } from '../../components/Card.jsx'
import LeadReviewCard from '../../components/LeadReviewCard.jsx'
import { AlertStack } from '../../components/AlertToast.jsx'
import Icon from '../../components/Icon.jsx'
import { useI18n } from '../../i18n/i18n.jsx'
import { useAdminData } from '../../state/adminData.jsx'

// Admin → Leads Queue: "I know this person" submissions. Reuses LeadReviewCard
// (Verify / Reject / Contact claimant). Claimant contact shown to authorities only.
export default function LeadsQueue() {
  const { t } = useI18n()
  const { leads, setLeads } = useAdminData()
  const [alerts, setAlerts] = useState([])

  function resolve(lead, status) {
    setLeads((d) => ({ items: (d?.items || []).filter((l) => l.lead_id !== lead.lead_id) }))
    if (status === 'verified') {
      setAlerts((a) => [...a, { id: Date.now(), type: 'verified', title: 'Lead verified', body: `${lead.case_id} — family contact confirmed.` }])
    }
  }

  return (
    <div className="px-md py-lg">
      <PageHeader title={t('dash.leadsQueue')} serif={false} showSource={false} />
      <Panel title={<span className="inline-flex items-center gap-xs"><Icon name="heart" size={18} /> {t('dash.leadsQueue')}</span>}>
        <div className="grid gap-sm p-md md:grid-cols-2">
          {leads.length === 0 ? (
            <p className="text-body-sm text-muted">{t('dash.empty')}</p>
          ) : (
            leads.map((l) => (
              <LeadReviewCard
                key={l.lead_id}
                lead={l}
                onVerify={(x) => resolve(x, 'verified')}
                onReject={(x) => resolve(x, 'rejected')}
                onContact={() => {}}
              />
            ))
          )}
        </div>
      </Panel>
      <AlertStack alerts={alerts} onDismiss={(id) => setAlerts((a) => a.filter((x) => x.id !== id))} />
    </div>
  )
}
