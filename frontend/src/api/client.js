// API client. Calls the backend (shared/api-contract.md) at a CONFIGURABLE base URL
// and transparently FALLS BACK to the mock/fixture layer when the backend is
// unreachable — so every screen renders standalone. A small pub/sub lets the UI show
// whether the last call was "Live" or "Sample data".
import { mockFetch } from './mock.js'

const BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/$/, '')
const FORCE_MOCK = String(import.meta.env.VITE_USE_MOCK || '').toLowerCase() === 'true'

// ── data-source signal (live vs mock) ───────────────────────────────────────────
let lastSource = FORCE_MOCK ? 'mock' : 'unknown' // 'live' | 'mock' | 'unknown'
const listeners = new Set()
export function subscribeSource(fn) { listeners.add(fn); fn(lastSource); return () => listeners.delete(fn) }
function setSource(s) { if (s !== lastSource) { lastSource = s; listeners.forEach((fn) => fn(s)) } }
export function getSource() { return lastSource }
export const apiBaseUrl = BASE

// Cache reachability for a short window so we don't hammer a dead backend.
let backendUp = !FORCE_MOCK
let lastProbe = 0

async function realFetch(method, path, body, isMultipart) {
  const opts = { method, headers: {} }
  if (body != null && !isMultipart) {
    opts.headers['Content-Type'] = 'application/json'
    opts.body = JSON.stringify(body)
  } else if (isMultipart) {
    opts.body = body // FormData; browser sets the boundary header
  }
  // Abort quickly if the backend is down (offline-first; don't block the UI).
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 3500)
  opts.signal = ctrl.signal
  try {
    const res = await fetch(`${BASE}${path}`, opts)
    clearTimeout(timer)
    const text = await res.text()
    const json = text ? JSON.parse(text) : {}
    if (!res.ok) {
      // Contract: errors come back as { error } with 4xx — surface the message.
      throw Object.assign(new Error(json.error || `HTTP ${res.status}`), { status: res.status, body: json })
    }
    return json
  } finally {
    clearTimeout(timer)
  }
}

/** Core request: try live backend, fall back to mock on network failure. */
async function request(method, path, { body, multipart } = {}) {
  if (FORCE_MOCK) {
    setSource('mock')
    return mockFetch(method, path, body)
  }

  // If the backend was recently seen down, skip straight to mock for a few seconds.
  const now = Date.now()
  if (!backendUp && now - lastProbe < 8000) {
    setSource('mock')
    return mockFetch(method, path, body)
  }

  try {
    const out = await realFetch(method, path, body, multipart)
    backendUp = true
    setSource('live')
    return out
  } catch (err) {
    // A 4xx is a real backend response (validation error) — propagate it, stay "live".
    if (err.status && err.status >= 400 && err.status < 500) {
      setSource('live')
      throw err
    }
    // Network/timeout/5xx → backend unreachable → mock fallback.
    backendUp = false
    lastProbe = now
    setSource('mock')
    return mockFetch(method, path, body)
  }
}

// ── Typed endpoint helpers (shared/api-contract.md) ─────────────────────────────
export const api = {
  health: () => request('GET', '/health'),

  // core
  dashboardStats: () => request('GET', '/dashboard/stats'),
  found: (filters = {}) => {
    const q = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString()
    return request('GET', `/found${q ? `?${q}` : ''}`)
  },
  match: (caseId) => request('GET', `/match/${encodeURIComponent(caseId)}`),
  createCase: (payload) => request('POST', '/cases', { body: payload }),
  uploadPhoto: (caseId, file) => {
    const fd = new FormData()
    fd.append('file', file)
    return request('POST', `/cases/${encodeURIComponent(caseId)}/photo`, { body: fd, multipart: true })
  },
  submitLead: (payload) => request('POST', '/leads', { body: payload }),
  leads: () => request('GET', '/leads'),
  geoCenters: () => request('GET', '/geo/centers'),
  kmlUrl: () => `${BASE}/export/kml`,

  // community add-on
  reportLost: (payload) => request('POST', '/community/report-lost', { body: payload }),
  reportFound: (payload) => request('POST', '/community/report-found', { body: payload }),
  search: (params = {}) => {
    const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString()
    return request('GET', `/search${q ? `?${q}` : ''}`)
  },
  searchFace: (file) => {
    const fd = new FormData()
    fd.append('file', file)
    return request('POST', '/search/face', { body: fd, multipart: true })
  },
  nearestCenter: (lat, lng) => request('GET', `/centers/nearest?lat=${lat}&lng=${lng}`),
  volunteers: () => request('GET', '/volunteers'),
  setVolunteerStatus: (id, status) => request('POST', `/volunteers/${id}/status`, { body: { status } }),
  assignments: () => request('GET', '/assignments'),
  setAssignmentStatus: (id, status) => request('POST', `/assignments/${id}/status`, { body: { status } }),
  verifyCase: (caseId, payload = {}) => request('POST', `/cases/${encodeURIComponent(caseId)}/verify`, { body: payload }),
  notifications: () => request('GET', '/notifications'),
}
