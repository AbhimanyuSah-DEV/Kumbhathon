// Sample data the app falls back to when the backend (:8000) is unreachable, so every
// screen renders standalone. Shapes mirror shared/api-contract.md EXACTLY. Drawn from
// the dataset's vocabulary (names, age bands, languages, centres, statuses).
import { CENTERS, CENTERS_GEOJSON } from './centers.js'
import { ADULT_PORTRAITS } from './avatars.js'

const MINOR_BANDS = ['0-12', '13-17']
export const isMinorBand = (band) => MINOR_BANDS.includes(band)

const C = (i) => CENTERS[i].name

// ── Found persons (public list) — safety-filtered per the contract ──────────────
// Adults: display:"photo". Minors: display:"text_only", photo_url null (NEVER a face).
export const FOUND = [
  {
    case_id: 'KMP-2027-01890', display: 'photo', photo_url: ADULT_PORTRAITS[0],
    found_at_center: C(0), zone: 'Zone Area 9', lat: 20.015486, lng: 73.826945,
    time_found: '2027-07-29 06:01', age_band: '61-70', languages: ['Tamil', 'Telugu'], is_minor: false,
  },
  {
    case_id: 'KMP-2027-01902', display: 'photo', photo_url: ADULT_PORTRAITS[1],
    found_at_center: C(2), zone: 'Zone Area 10', lat: 20.0019, lng: 73.7949,
    time_found: '2027-07-29 07:42', age_band: '71-80', languages: ['Marathi'], is_minor: false,
  },
  {
    case_id: 'KMP-2027-01915', display: 'text_only', photo_url: null,
    found_at_center: C(5), zone: 'Zone Area 11', lat: 19.9472, lng: 73.8377,
    time_found: '2027-07-29 08:15', age_band: '0-12', languages: ['Bengali'], is_minor: true,
  },
  {
    case_id: 'KMP-2027-01921', display: 'photo', photo_url: ADULT_PORTRAITS[2],
    found_at_center: C(6), zone: 'Zone Area 2', lat: 20.0093, lng: 73.7886,
    time_found: '2027-07-29 09:03', age_band: '41-60', languages: ['Hindi', 'Awadhi'], is_minor: false,
  },
  {
    case_id: 'KMP-2027-01934', display: 'text_only', photo_url: null,
    found_at_center: C(0), zone: 'Zone Area 9', lat: 20.015486, lng: 73.826945,
    time_found: '2027-07-29 09:48', age_band: '13-17', languages: ['Gujarati'], is_minor: true,
  },
  {
    case_id: 'KMP-2027-01940', display: 'photo', photo_url: ADULT_PORTRAITS[3],
    found_at_center: C(3), zone: 'Zone Area 1', lat: 19.9971, lng: 73.7898,
    time_found: '2027-07-29 10:30', age_band: '80+', languages: ['Maithili', 'Hindi'], is_minor: false,
  },
  {
    case_id: 'KMP-2027-01955', display: 'photo', photo_url: ADULT_PORTRAITS[4],
    found_at_center: C(9), zone: 'Zone Area 9', lat: 20.0287, lng: 73.7188,
    time_found: '2027-07-29 11:12', age_band: '18-40', languages: ['Kannada'], is_minor: false,
  },
]

// ── Full records (dashboard data-table) — includes names/status from the dataset ──
export const RECORDS = [
  { case_id: 'KMP-2027-00001', name: 'Savita Desai', gender: 'Female', age_band: '41-60', language: 'Maithili', reporting_center: C(1), status: 'reunited', reported_at: '2027-07-28 06:01', is_minor: false },
  { case_id: 'KMP-2027-00006', name: null, gender: 'Male', age_band: '13-17', language: 'Bengali', reporting_center: C(5), status: 'pending', reported_at: '2027-07-29 10:50', is_minor: true },
  { case_id: 'KMP-2027-01890', name: 'Lakshmi Iyer', gender: 'Female', age_band: '61-70', language: 'Tamil', reporting_center: C(0), status: 'matched', reported_at: '2027-07-29 06:01', is_minor: false },
  { case_id: 'KMP-2027-01902', name: 'Ramrao Patil', gender: 'Male', age_band: '71-80', language: 'Marathi', reporting_center: C(2), status: 'matched', reported_at: '2027-07-29 07:42', is_minor: false },
  { case_id: 'KMP-2027-01915', name: null, gender: 'Unknown', age_band: '0-12', language: 'Bengali', reporting_center: C(5), status: 'pending', reported_at: '2027-07-29 08:15', is_minor: true },
  { case_id: 'KMP-2027-01921', name: 'Mohan Tiwari', gender: 'Male', age_band: '41-60', language: 'Hindi', reporting_center: C(6), status: 'reported', reported_at: '2027-07-29 09:03', is_minor: false },
  { case_id: 'KMP-2027-01934', name: null, gender: 'Female', age_band: '13-17', language: 'Gujarati', reporting_center: C(0), status: 'unresolved', reported_at: '2027-07-29 09:48', is_minor: true },
  { case_id: 'KMP-2027-01940', name: 'Hari Prasad', gender: 'Male', age_band: '80+', language: 'Maithili', reporting_center: C(3), status: 'volunteer_dispatched', reported_at: '2027-07-29 10:30', is_minor: false },
  { case_id: 'KMP-2027-02501', name: 'Sunita Verma', gender: 'Female', age_band: '18-40', language: 'Hindi', reporting_center: C(4), status: 'reported', reported_at: '2027-07-29 11:00', is_minor: false },
  { case_id: 'KMP-2027-02502', name: null, gender: 'Male', age_band: '71-80', language: 'Bhojpuri', reporting_center: C(0), status: 'potential_match', reported_at: '2027-07-29 11:20', is_minor: false },
]

// ── Match candidates (for /operator and /match/{id}) ────────────────────────────
export const MATCH_CANDIDATES = {
  default: {
    candidates: [
      { case_id: 'KMP-2027-01890', score: 0.87, found_at_center: C(0), photo_url: ADULT_PORTRAITS[0], age_band: '61-70', languages: ['Tamil'], why: ['age_band', 'last_seen', 'language'] },
      { case_id: 'KMP-2027-01902', score: 0.64, found_at_center: C(2), photo_url: ADULT_PORTRAITS[1], age_band: '71-80', languages: ['Marathi'], why: ['age_band', 'language'] },
      { case_id: 'KMP-2027-01940', score: 0.41, found_at_center: C(3), photo_url: ADULT_PORTRAITS[3], age_band: '80+', languages: ['Maithili'], why: ['last_seen'] },
    ],
  },
}

// ── Leads (authority review queue) ──────────────────────────────────────────────
export const LEADS = [
  { lead_id: 42, case_id: 'KMP-2027-01890', claimant_relationship: 'son', claimant_contact: '+91 90000 11111', evidence: ['home district Nalanda', 'walks with a limp', 'gold nose ring'], submitted_at: '2027-07-29 10:05', status: 'new' },
  { lead_id: 43, case_id: 'KMP-2027-01921', claimant_relationship: 'neighbour', claimant_contact: '+91 90000 22222', evidence: ['from Ayodhya', 'saffron kurta'], submitted_at: '2027-07-29 10:40', status: 'reviewing' },
  { lead_id: 44, case_id: 'KMP-2027-01902', claimant_relationship: 'daughter', claimant_contact: '+91 90000 33333', evidence: ['hard of hearing', 'blue checked shirt'], submitted_at: '2027-07-29 11:02', status: 'new' },
]

// ── Volunteers (registry + live status) ─────────────────────────────────────────
export const VOLUNTEERS = [
  { volunteer_id: 7, name: 'Anil More', role: 'volunteer', languages: ['Marathi', 'Hindi'], home_center: C(0), current_lat: 20.0148, current_lng: 73.8261, status: 'busy', contact: '+91 98000 00007' },
  { volunteer_id: 8, name: 'Fatima Shaikh', role: 'volunteer', languages: ['Hindi', 'Bhojpuri'], home_center: C(2), current_lat: 20.0021, current_lng: 73.7951, status: 'active', contact: '+91 98000 00008' },
  { volunteer_id: 9, name: 'Constable Rao', role: 'police', languages: ['Telugu', 'Hindi'], home_center: C(5), current_lat: 19.9475, current_lng: 73.8379, status: 'active', contact: '+91 98000 00009' },
  { volunteer_id: 10, name: 'Meera Joshi', role: 'center_staff', languages: ['Marathi', 'English'], home_center: C(3), current_lat: 19.9972, current_lng: 73.7899, status: 'offline', contact: '+91 98000 00010' },
]

// ── Assignments (dispatch lifecycle + volunteer view) ───────────────────────────
export const ASSIGNMENTS = [
  {
    assignment_id: 101, case_id: 'KMP-2027-02502', volunteer_id: 7, status: 'dispatched',
    eta_minutes: 4, assigned_at: '2027-07-29 11:21',
    person: { age_band: '71-80', gender: 'Male', languages: ['Bhojpuri'], is_minor: false, photo_url: ADULT_PORTRAITS[1], clothing: 'White dhoti, brown shawl', report_lat: 20.014, report_lng: 73.825, nearest_center: C(0), navigation_hint: '300 m NE' },
  },
  {
    assignment_id: 102, case_id: 'KMP-2027-01940', volunteer_id: 8, status: 'enroute',
    eta_minutes: 6, assigned_at: '2027-07-29 10:32',
    person: { age_band: '80+', gender: 'Male', languages: ['Maithili'], is_minor: false, photo_url: ADULT_PORTRAITS[3], clothing: 'Saffron kurta, rudraksha mala', report_lat: 19.998, report_lng: 73.790, nearest_center: C(3), navigation_hint: '150 m E' },
  },
  {
    assignment_id: 103, case_id: 'KMP-2027-01915', volunteer_id: 9, status: 'onsite',
    eta_minutes: 0, assigned_at: '2027-07-29 08:18',
    person: { age_band: '0-12', gender: 'Unknown', languages: ['Bengali'], is_minor: true, photo_url: null, clothing: 'Red shirt, about 8-10 years', report_lat: 19.948, report_lng: 73.838, nearest_center: C(5), navigation_hint: 'at desk' },
  },
  {
    assignment_id: 104, case_id: 'KMP-2027-01902', volunteer_id: 8, status: 'completed',
    eta_minutes: 0, assigned_at: '2027-07-29 07:45',
    person: { age_band: '71-80', gender: 'Male', languages: ['Marathi'], is_minor: false, photo_url: ADULT_PORTRAITS[1], clothing: 'Blue checked shirt', report_lat: 20.002, report_lng: 73.795, nearest_center: C(2), navigation_hint: 'reunited' },
  },
]

// ── Notifications (Command-centre queue) ────────────────────────────────────────
export const NOTIFICATIONS = [
  { notification_id: 1, case_id: 'KMP-2027-02502', target_type: 'volunteer', channel: 'push', status: 'sent', created_at: '2027-07-29 11:21' },
  { notification_id: 2, case_id: 'KMP-2027-02502', target_type: 'center', channel: 'inapp', status: 'delivered', created_at: '2027-07-29 11:21' },
  { notification_id: 3, case_id: 'KMP-2027-01940', target_type: 'command', channel: 'inapp', status: 'delivered', created_at: '2027-07-29 10:32' },
  { notification_id: 4, case_id: 'KMP-2027-01915', target_type: 'family', channel: 'sms', status: 'queued', created_at: '2027-07-29 08:18' },
]

// ── Dashboard stats ─────────────────────────────────────────────────────────────
export const DASHBOARD_STATS = {
  total: 2500,
  by_status: { reported: 612, matched: 188, reunited: 1394, pending: 142, transferred: 31, unresolved: 98, potential_match: 23, volunteer_dispatched: 9, verified: 3 },
  by_center: Object.fromEntries(CENTERS.map((c, i) => [c.name, [410, 388, 360, 295, 240, 210, 180, 120, 60, 37][i]])),
  by_language: { Hindi: 640, Marathi: 410, Bengali: 305, Tamil: 280, Telugu: 245, Kannada: 190, Gujarati: 170, Maithili: 120, Bhojpuri: 95, Awadhi: 45 },
  // community extras used by the dashboard add-on counters
  community_today: 17,
  volunteers_active: VOLUNTEERS.filter((v) => v.status === 'active').length,
  avg_dispatch_min: 5.2,
}

// ── Search results (finder lookup) ──────────────────────────────────────────────
export function searchRecords({ case_id, name, q }) {
  const needle = (case_id || name || q || '').trim().toLowerCase()
  if (!needle) return { items: [] }
  const items = FOUND.filter(
    (f) =>
      f.case_id.toLowerCase().includes(needle) ||
      (f.languages || []).some((l) => l.toLowerCase().includes(needle)) ||
      (f.found_at_center || '').toLowerCase().includes(needle),
  )
  return { items }
}

export { CENTERS_GEOJSON }
