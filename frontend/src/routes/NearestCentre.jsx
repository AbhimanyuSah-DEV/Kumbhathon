import { useState } from 'react'
import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader.jsx'
import { Card } from '../components/Card.jsx'
import Button from '../components/Button.jsx'
import Icon from '../components/Icon.jsx'
import MapPicker from '../components/MapPicker.jsx'
import { useI18n } from '../i18n/i18n.jsx'
import { api } from '../api/client.js'

// Reporter tile: "Find the Nearest Help Centre". Auto-GPS (or tap the map) → calls
// GET /centers/nearest → shows the centre, distance, and route hint, with a link to
// the full operational map. Calm, large targets.
export default function NearestCentre() {
  const { t } = useI18n()
  const [pos, setPos] = useState(null)
  const [busy, setBusy] = useState(false)
  const [centre, setCentre] = useState(null)

  async function find(p) {
    const point = p || pos
    if (!point) return
    setBusy(true)
    try {
      setCentre(await api.nearestCenter(point[0], point[1]))
    } finally {
      setBusy(false)
    }
  }

  function useGps() {
    if (!navigator.geolocation) return find([19.998, 73.79])
    navigator.geolocation.getCurrentPosition(
      (g) => { const point = [g.coords.latitude, g.coords.longitude]; setPos(point); find(point) },
      () => { const point = [19.998, 73.79]; setPos(point); find(point) },
      { enableHighAccuracy: true, timeout: 6000 },
    )
  }

  return (
    <div className="mx-auto max-w-2xl px-md py-lg">
      <PageHeader title={t('nearest.title')} showSource serif={false} right={
        <Button variant="primary" icon="pin" onClick={useGps}>{t('nearest.useGps')}</Button>
      } />

      <Card className="grid gap-md p-md">
        <MapPicker value={pos} onChange={(p) => { setPos(p); find(p) }} />

        {busy && <p className="text-body-md text-muted">…</p>}

        {centre && (
          <div className="rounded-lg border border-accent-teal/40 bg-info/5 p-md">
            <p className="text-caption-uc uppercase text-muted">{t('nearest.result')}</p>
            <p className="mt-xxs text-title-lg text-ink">{centre.name}</p>
            <div className="mt-xs grid gap-xxs text-body-md">
              {centre.distance_m != null && (
                <span className="flex items-center gap-xxs"><Icon name="pin" size={16} className="text-accent-teal" /> {centre.distance_m} m away</span>
              )}
              {centre.route_hint && (
                <span className="flex items-center gap-xxs"><Icon name="navigation" size={16} className="text-accent-amber" /> {centre.route_hint}</span>
              )}
            </div>
            <Link to="/report/map-full" className="mt-sm inline-block">
              <Button variant="secondary" icon="map">{t('nearest.openMap')}</Button>
            </Link>
          </div>
        )}
      </Card>
    </div>
  )
}
