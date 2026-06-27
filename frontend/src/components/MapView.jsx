import { MapContainer, TileLayer, Marker, Popup, LayersControl } from 'react-leaflet'
import L from 'leaflet'
import Icon from './Icon.jsx'
import { useI18n } from '../i18n/i18n.jsx'

// map-panel + map-pin + map-legend (design.md §5): Leaflet on dark. Center pins
// (coral), hotspot pins (amber), last-seen pins (neutral). Legend always visible.
// "Safe here — Center A" callout on pin click.
function pin(color, glyph) {
  // Inline-SVG divIcon so pins work offline (no external marker images).
  const svg = `
    <div style="transform:translate(-50%,-100%)">
      <svg width="30" height="40" viewBox="0 0 30 40" xmlns="http://www.w3.org/2000/svg">
        <path d="M15 0C7 0 1 6 1 14c0 9 14 26 14 26s14-17 14-26C29 6 23 0 15 0z" fill="${color}" stroke="#181715" stroke-width="1.2"/>
        <circle cx="15" cy="14" r="6.5" fill="#faf9f5"/>
      </svg>
    </div>`
  return L.divIcon({ html: svg, className: '', iconSize: [30, 40], iconAnchor: [0, 0] })
}

const CENTER_ICON = pin('#cc785c') // coral — help centre
const HOTSPOT_ICON = pin('#e8a55a') // amber — crowd/chokepoint
const LASTSEEN_ICON = pin('#6c6a64') // neutral — last seen

const ICON_BY_KIND = { center: CENTER_ICON, chokepoint: HOTSPOT_ICON, lastseen: LASTSEEN_ICON }

export function Legend({ onDark = true }) {
  const { t } = useI18n()
  const rows = [
    { color: '#cc785c', label: t('map.legend.center') },
    { color: '#e8a55a', label: t('map.legend.hotspot') },
    { color: '#6c6a64', label: t('map.legend.lastSeen') },
  ]
  return (
    <div className={['rounded-lg border p-sm', onDark ? 'border-white/10 bg-surface-dark-soft text-on-dark' : 'border-hairline bg-canvas'].join(' ')}>
      <p className="mb-xs text-caption-uc uppercase text-on-dark-soft">{t('map.legend')}</p>
      <ul className="grid gap-xs">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center gap-xs text-body-sm">
            <span className="inline-block h-3 w-3 rounded-full border border-black/30" style={{ background: r.color }} />
            {r.label}
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function MapPanel({ features = [], height = 'h-[70vh]' }) {
  const { t } = useI18n()
  const center = [19.99, 73.78] // Nashik–Trimbakeshwar
  return (
    <div className={['overflow-hidden rounded-lg border border-white/10', height].join(' ')}>
      <MapContainer center={center} zoom={12} scrollWheelZoom className="h-full w-full">
        <LayersControl position="topright">
          <LayersControl.BaseLayer checked name="Map">
            <TileLayer
              attribution='&copy; OpenStreetMap contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
          </LayersControl.BaseLayer>
        </LayersControl>

        {features.map((f, i) => {
          const [lng, lat] = f.geometry.coordinates
          const kind = f.properties.kind
          return (
            <Marker key={`${f.properties.name}-${i}`} position={[lat, lng]} icon={ICON_BY_KIND[kind] || CENTER_ICON}>
              <Popup>
                <div className="font-sans">
                  {kind === 'center' && (
                    <span className="mb-xxs inline-flex items-center gap-xxs text-[#2c7066]">
                      <span>✓</span> {t('map.safeHere')}
                    </span>
                  )}
                  <strong className="block text-ink">{f.properties.name}</strong>
                  <span className="text-muted">{f.properties.category || (kind === 'center' ? t('map.legend.center') : t('map.legend.hotspot'))}</span>
                  <span className="mt-xxs block font-mono text-[12px] text-muted">{lat.toFixed(4)}, {lng.toFixed(4)}</span>
                </div>
              </Popup>
            </Marker>
          )
        })}
      </MapContainer>
    </div>
  )
}

export { Icon }
