import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet'
import L from 'leaflet'
import { useEffect } from 'react'
import Button from './Button.jsx'
import Icon from './Icon.jsx'
import { useI18n } from '../i18n/i18n.jsx'

// GPS pin picker for the report-lost flow (community-reporting.md §13): auto-GPS or
// tap the map to mark where the person is. Pin uses the neutral "last seen" color.
const PIN = L.divIcon({
  html: `<div style="transform:translate(-50%,-100%)"><svg width="30" height="40" viewBox="0 0 30 40" xmlns="http://www.w3.org/2000/svg"><path d="M15 0C7 0 1 6 1 14c0 9 14 26 14 26s14-17 14-26C29 6 23 0 15 0z" fill="#cc785c" stroke="#181715" stroke-width="1.2"/><circle cx="15" cy="14" r="6.5" fill="#faf9f5"/></svg></div>`,
  className: '', iconSize: [30, 40], iconAnchor: [0, 0],
})

function ClickCapture({ onPick }) {
  useMapEvents({ click(e) { onPick([e.latlng.lat, e.latlng.lng]) } })
  return null
}

function Recenter({ pos }) {
  const map = useMap()
  useEffect(() => { if (pos) map.setView(pos, Math.max(map.getZoom(), 15)) }, [pos, map])
  return null
}

export default function MapPicker({ value, onChange }) {
  const { t } = useI18n()
  const center = value || [19.99, 73.78]

  function useGps() {
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(
      (p) => onChange([p.coords.latitude, p.coords.longitude]),
      () => onChange([19.998, 73.79]), // fallback near a centre if denied
      { enableHighAccuracy: true, timeout: 6000 },
    )
  }

  return (
    <div className="grid gap-xs">
      <div className="flex flex-wrap items-center justify-between gap-xs">
        <p className="text-body-sm text-muted">{t('comm.lost.pinHelp')}</p>
        <Button type="button" variant="secondary" icon="pin" onClick={useGps}>{t('comm.lost.useGps')}</Button>
      </div>
      <div className="h-72 overflow-hidden rounded-lg border border-hairline">
        <MapContainer center={center} zoom={13} scrollWheelZoom className="h-full w-full">
          <TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          <ClickCapture onPick={onChange} />
          <Recenter pos={value} />
          {value && <Marker position={value} icon={PIN} />}
        </MapContainer>
      </div>
      {value && (
        <p className="flex items-center gap-xxs font-mono text-body-sm text-muted">
          <Icon name="pin" size={14} className="text-primary" /> {value[0].toFixed(5)}, {value[1].toFixed(5)}
        </p>
      )}
    </div>
  )
}
