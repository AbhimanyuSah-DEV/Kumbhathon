import PageHeader from '../../components/PageHeader.jsx'
import { Panel } from '../../components/Card.jsx'
import DispatchBoard from '../../components/DispatchBoard.jsx'
import VolunteerMap from '../../components/VolunteerMap.jsx'
import Icon from '../../components/Icon.jsx'
import { Link } from 'react-router-dom'
import Button from '../../components/Button.jsx'
import { useI18n } from '../../i18n/i18n.jsx'
import { useAdminData } from '../../state/adminData.jsx'

// Admin → Volunteers & Dispatch: live volunteer map + dispatch board (assignment
// lifecycle: dispatched → en route → on site → completed). Reuses VolunteerMap +
// DispatchBoard. Field staff act on assignments in the Volunteer View (link below).
export default function Dispatch() {
  const { t } = useI18n()
  const { assignments, volunteers } = useAdminData()

  return (
    <div className="px-md py-lg">
      <PageHeader
        title={t('admin.nav.dispatch')}
        serif={false}
        showSource={false}
        right={<Link to="/admin/volunteer"><Button variant="secondary" icon="user">{t('admin.nav.volunteer')}</Button></Link>}
      />
      <div className="grid gap-md">
        <Panel dark title={<span className="inline-flex items-center gap-xs text-on-dark"><Icon name="map" size={18} /> {t('dash.volunteerMap')}</span>}>
          <div className="p-md"><VolunteerMap volunteers={volunteers} height="h-80" /></div>
        </Panel>
        <Panel dark title={<span className="inline-flex items-center gap-xs text-on-dark"><Icon name="route" size={18} /> {t('dash.dispatch')}</span>}>
          <div className="p-md"><DispatchBoard assignments={assignments} volunteers={volunteers} /></div>
        </Panel>
      </div>
    </div>
  )
}
