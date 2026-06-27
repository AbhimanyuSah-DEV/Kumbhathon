import { useCallback } from 'react'
import PageHeader from '../components/PageHeader.jsx'
import MapPanel, { Legend } from '../components/MapView.jsx'
import Button from '../components/Button.jsx'
import { useApi } from '../api/useApi.js'
import { api } from '../api/client.js'
import { useI18n } from '../i18n/i18n.jsx'

// /map — Leaflet from GET /geo/centers: center + hotspot pins, legend, KML link.
export default function MapRoute() {
  const { t } = useI18n()
  const { data } = useApi(useCallback(() => api.geoCenters(), []), [])
  const features = data?.features || []

  return (
    <div className="mx-auto max-w-[1400px] px-md py-lg">
      <PageHeader
        title={t('map.title')}
        right={
          // KML/GeoJSON export → opens in Google Earth/Maps (contract /export/kml).
          <Button variant="secondary" icon="download" onClick={() => window.open(api.kmlUrl(), '_blank')}>
            {t('btn.kml')}
          </Button>
        }
      />
      <div className="grid gap-md lg:grid-cols-[1fr_240px]">
        <MapPanel features={features} />
        <div className="grid content-start gap-md">
          <Legend />
          <div className="rounded-lg border border-hairline bg-surface-soft p-sm text-body-sm text-muted">
            {features.length} points · {features.filter((f) => f.properties.kind === 'center').length} centres
          </div>
        </div>
      </div>
    </div>
  )
}
