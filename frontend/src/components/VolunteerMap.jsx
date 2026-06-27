import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet'
import L from 'leaflet'
import { CENTERS } from '../fixtures/centers.js'

// Volunteer map (community-reporting.md §5): live volunteer markers + active
// assignments on the map-panel. Volunteer status → marker color (active teal, busy
// amber, offline grey — paired with the popup label, never color alone).
function dot(color) {
  return L.divIcon({
    html: `<div style="transform:translate(-50%,-50%)"><span style="display:block;width:16px;height:16px;border-radius:50%;background:${color};border:2px solid #181715;box-shadow:0 0 0 2px rgba(255,255,255,.5)"></span></div>`,
    className: '', iconSize: [16, 16], iconAnchor: [0, 0],
  })
}
const STATUS_COLOR = { active: '#5db8a6', busy: '#e8a55a', offline: '#6c6a64' }

const CENTER_PIN = L.divIcon({
  html: `<div style="transform:translate(-50%,-100%)"><svg width="24" height="32" viewBox="0 0 30 40" xmlns="http://www.w3.org/2000/svg"><path d="M15 0C7 0 1 6 1 14c0 9 14 26 14 26s14-17 14-26C29 6 23 0 15 0z" fill="#cc785c" stroke="#181715" stroke-width="1.2"/><circle cx="15" cy="14" r="6.5" fill="#faf9f5"/></svg></div>`,
  className: '', iconSize: [24, 32], iconAnchor: [0, 0],
})

export default function VolunteerMap({ volunteers = [], height = 'h-64' }) {
  return (
    <div className={['overflow-hidden rounded-lg border border-white/10', height].join(' ')}>
      <MapContainer center={[19.99, 73.78]} zoom={12} scrollWheelZoom={false} className="h-full w-full">
        <TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        {CENTERS.map((c) => (
          <Marker key={c.name} position={[c.lat, c.lng]} icon={CENTER_PIN}>
            <Popup><strong>{c.name}</strong></Popup>
          </Marker>
        ))}
        {volunteers.filter((v) => v.current_lat).map((v) => (
          <Marker key={v.volunteer_id} position={[v.current_lat, v.current_lng]} icon={dot(STATUS_COLOR[v.status] || '#6c6a64')}>
            <Popup>
              <strong>{v.name}</strong>
              <span className="block capitalize text-muted">{v.role} · {v.status}</span>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  )
}
