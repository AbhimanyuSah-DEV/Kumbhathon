// Mock/fixture layer mirroring shared/api-contract.md. Used as a fallback when the
// backend (:8000) is unreachable, or forced via VITE_USE_MOCK=true. Every screen
// renders standalone against this. It keeps a little in-memory state so submitting a
// form, accepting an assignment, etc. visibly updates during a demo.
import {
  FOUND, RECORDS, MATCH_CANDIDATES, LEADS, VOLUNTEERS, ASSIGNMENTS,
  NOTIFICATIONS, DASHBOARD_STATS, CENTERS_GEOJSON, searchRecords, isMinorBand,
} from '../fixtures/data.js'
import { CENTERS } from '../fixtures/centers.js'

// Mutable copies so demo actions persist within a session.
const state = {
  leads: [...LEADS],
  assignments: ASSIGNMENTS.map((a) => ({ ...a })),
  notifications: [...NOTIFICATIONS],
  volunteers: VOLUNTEERS.map((v) => ({ ...v })),
  caseSeq: 2503,
  leadSeq: 45,
}

const delay = (ms = 220) => new Promise((r) => setTimeout(r, ms))
const nextCaseId = () => `KMP-2027-${String(++state.caseSeq).padStart(5, '0')}`

function haversine(aLat, aLng, bLat, bLng) {
  const R = 6371000
  const dLat = ((bLat - aLat) * Math.PI) / 180
  const dLng = ((bLng - aLng) * Math.PI) / 180
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((aLat * Math.PI) / 180) * Math.cos((bLat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(s))
}

function nearestCenter(lat, lng) {
  let best = CENTERS[0]
  let bestD = Infinity
  for (const c of CENTERS) {
    const d = haversine(lat, lng, c.lat, c.lng)
    if (d < bestD) { bestD = d; best = c }
  }
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
  const angle = (Math.atan2(best.lng - lng, best.lat - lat) * 180) / Math.PI
  const dir = dirs[Math.round(((angle + 360) % 360) / 45) % 8]
  return {
    name: best.name, lat: best.lat, lng: best.lng,
    distance_m: Math.round(bestD), zone: 'Zone Area 9',
    route_hint: `${Math.round(bestD)} m ${dir}`,
  }
}

// Route table: matches the contract paths. Each returns a contract-shaped object.
export async function mockFetch(method, path, body) {
  await delay()
  const url = new URL(path, 'http://mock')
  const p = url.pathname
  const qp = Object.fromEntries(url.searchParams.entries())

  if (p === '/health') return { ok: true, phase: 0, mock: true }

  if (p === '/dashboard/stats') return DASHBOARD_STATS

  if (p === '/found') {
    let items = FOUND
    if (qp.center) items = items.filter((f) => f.found_at_center === qp.center)
    if (qp.age_band) items = items.filter((f) => f.age_band === qp.age_band)
    if (qp.gender) items = items.filter((f) => (f.gender || '') === qp.gender)
    if (qp.lang) items = items.filter((f) => (f.languages || []).includes(qp.lang))
    return { items }
  }

  if (p.startsWith('/match/')) {
    const caseId = p.split('/')[2]
    return { case_id: caseId, ...MATCH_CANDIDATES.default }
  }

  if (p === '/leads' && method === 'POST') {
    const lead_id = ++state.leadSeq
    state.leads.unshift({ lead_id, ...body, submitted_at: new Date().toISOString().slice(0, 16).replace('T', ' '), status: 'new' })
    return { lead_id, status: 'new' } // SAFETY: no PII back to claimant
  }
  if (p === '/leads') return { items: state.leads }

  if (p === '/geo/centers') return CENTERS_GEOJSON

  if (p === '/cases' && method === 'POST') {
    const case_id = nextCaseId()
    const is_minor = isMinorBand(body?.age_band)
    return { case_id, is_minor, geocoded: { zone: 'Zone Area 9', lat: 20.01, lng: 73.71 } }
  }

  if (p.match(/^\/cases\/[^/]+\/photo$/) && method === 'POST') {
    return { ok: true, has_template: true }
  }

  if (p.match(/^\/cases\/[^/]+\/verify$/) && method === 'POST') {
    return { status: 'verified' }
  }

  // ── Community add-on ──────────────────────────────────────────────────────────
  if (p === '/community/report-lost' && method === 'POST') {
    const case_id = nextCaseId()
    const is_minor = isMinorBand(body?.age_band)
    const nc = nearestCenter(body?.report_lat ?? 20.01, body?.report_lng ?? 73.78)
    return {
      case_id, origin: 'community-lost', is_minor,
      nearest_center: { name: nc.name, lat: nc.lat, lng: nc.lng, distance_m: nc.distance_m },
      zone: nc.zone, navigation_hint: nc.route_hint,
      assignment: { volunteer_id: 7, status: 'dispatched', eta_minutes: Math.max(2, Math.round(nc.distance_m / 80)) },
      status: 'volunteer_dispatched',
    }
  }

  if (p === '/community/report-found' && method === 'POST') {
    const case_id = nextCaseId()
    const matched = !!body?.matched_case_id
    return {
      case_id, origin: 'community-found',
      candidates: matched
        ? [{ case_id: body.matched_case_id, score: 0.83, why: ['face', 'age_band'] }]
        : MATCH_CANDIDATES.default.candidates.slice(0, 1),
      status: matched ? 'potential_match' : 'found',
    }
  }

  if (p === '/search') return searchRecords(qp)
  if (p === '/search/face' && method === 'POST') {
    return { candidates: MATCH_CANDIDATES.default.candidates.map(({ case_id, score, why }) => ({ case_id, score, why })) }
  }

  if (p === '/centers/nearest') return nearestCenter(Number(qp.lat) || 20.01, Number(qp.lng) || 73.78)

  if (p === '/volunteers' && method === 'POST') {
    const volunteer_id = state.volunteers.length + 7
    state.volunteers.push({ volunteer_id, ...body, status: 'active' })
    return { volunteer_id, status: 'active' }
  }
  if (p === '/volunteers') return { items: state.volunteers }
  if (p.match(/^\/volunteers\/[^/]+\/status$/) && method === 'POST') {
    const id = Number(p.split('/')[2])
    const v = state.volunteers.find((x) => x.volunteer_id === id)
    if (v) v.status = body?.status || v.status
    return { volunteer_id: id, status: v?.status }
  }

  if (p === '/assignments' && method === 'POST') {
    const assignment_id = 200 + state.assignments.length
    const a = { assignment_id, status: 'dispatched', ...body }
    state.assignments.unshift(a)
    return a
  }
  if (p === '/assignments') return { items: state.assignments }
  if (p.match(/^\/assignments\/[^/]+\/status$/) && method === 'POST') {
    const id = Number(p.split('/')[2])
    const a = state.assignments.find((x) => x.assignment_id === id)
    if (a) a.status = body?.status || a.status
    return { assignment_id: id, status: a?.status }
  }

  if (p === '/notifications') return { items: state.notifications }

  // Unknown route → empty contract-ish shape rather than throwing.
  return { error: `mock: no handler for ${method} ${p}` }
}
