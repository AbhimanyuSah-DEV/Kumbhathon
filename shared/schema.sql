-- FROZEN in Phase 0. Single source of truth for the SQLite registry.
-- Both scripts/load_data.py (Phase 0) and backend/db.py (Stream B) use this.
-- Schema mirrors plan.md §12. Additive changes only during Phase 1.

-- ── cases: every missing & found person ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS cases (
  case_id              TEXT PRIMARY KEY,
  type                 TEXT NOT NULL CHECK (type IN ('missing','found')),
  status               TEXT NOT NULL,        -- reported|matched|reunited|pending|transferred|unresolved
  status_raw           TEXT,                 -- original status string from source
  name                 TEXT,                 -- ~15% NULL (expected)
  gender               TEXT,                 -- Male|Female|Unknown
  age_band             TEXT,                 -- 0-12|13-17|18-40|41-60|61-70|71-80|80+
  is_minor             INTEGER,              -- 0/1 derived (age_band in 0-12,13-17)
  language             TEXT,                 -- primary spoken language
  languages            TEXT,                 -- JSON array of languages
  state                TEXT,
  district             TEXT,
  last_seen_location   TEXT,
  geocoded_zone        TEXT,                 -- filled by Stream A (geocode.py)
  last_seen_lat        REAL,                 -- filled by Stream A
  last_seen_lng        REAL,                 -- filled by Stream A
  reporting_center     TEXT,
  found_at_center      TEXT,
  center_lat           REAL,                 -- filled by Stream A (geocode centers)
  center_lng           REAL,                 -- filled by Stream A
  reporter_mobile      TEXT,                 -- ~20% NULL (expected)
  physical_description TEXT,
  resolution_hours     REAL,                 -- NULL when unresolved
  is_duplicate_report  INTEGER,              -- 0/1  ← EVAL LABEL (8%); do NOT train on it
  remarks              TEXT,
  reported_at          TEXT,                 -- YYYY-MM-DD HH:MM
  text_embedding       BLOB,                 -- filled by Stream A (embeddings.py)
  photo_ref            TEXT,                 -- encrypted local path | NULL (Stream B)
  face_template        BLOB,                 -- filled by Stream B (face.py) — TEMPLATE, not image
  public_display       TEXT,                 -- JSON: { consent: bool, minor_policy: str }
  -- community-assisted reporting (additive; old rows leave these NULL)
  origin               TEXT,                 -- center|family|self|community-lost|community-found
  reporter_role        TEXT,                 -- family|self|samaritan|volunteer|police|shopkeeper|operator
  reporter_name        TEXT,
  reporter_contact     TEXT,                 -- helper/finder contact; protected, never shown publicly
  report_lat           REAL,                 -- where the report was made / person was seen
  report_lng           REAL,
  nearest_center       TEXT,
  assigned_volunteer_id INTEGER,
  clothing             TEXT,
  medical_notes        TEXT,
  verified_at          TEXT,
  verified_by          TEXT,
  created_at           TEXT,
  matched_with_case_id TEXT,
  reunited_at          TEXT
);
CREATE INDEX IF NOT EXISTS idx_cases_block ON cases (age_band, gender);  -- blocking for the matcher
CREATE INDEX IF NOT EXISTS idx_cases_status ON cases (status);
CREATE INDEX IF NOT EXISTS idx_cases_dup ON cases (is_duplicate_report);

-- ── leads: public "I know this person" submissions ───────────────────────────
CREATE TABLE IF NOT EXISTS leads (
  lead_id               INTEGER PRIMARY KEY AUTOINCREMENT,
  case_id               TEXT,
  claimant_relationship TEXT,
  claimant_contact      TEXT,                -- authorities contact THEM; never returned to claimant
  evidence              TEXT,                -- JSON array (district, marks, clothing, family names)
  submitted_at          TEXT,
  status                TEXT DEFAULT 'new',  -- new|reviewing|verified|rejected
  reviewed_by           TEXT,
  FOREIGN KEY (case_id) REFERENCES cases(case_id)
);

-- ── geo reference (from the Kumbhathon CSVs) ─────────────────────────────────
CREATE TABLE IF NOT EXISTS zones (
  zone_name TEXT, centroid_lat REAL, centroid_lng REAL, approx_boundary_points INTEGER
);
CREATE TABLE IF NOT EXISTS cctv (
  camera_id TEXT, longitude REAL, latitude REAL
);
CREATE TABLE IF NOT EXISTS police_stations (
  station_name TEXT, longitude REAL, latitude REAL
);
CREATE TABLE IF NOT EXISTS chokepoints (
  location_name TEXT, category TEXT, longitude REAL, latitude REAL
);

-- ── centers: the 10 reporting centers (coords filled by Stream A geocoder) ────
CREATE TABLE IF NOT EXISTS centers (
  center_name TEXT PRIMARY KEY, lat REAL, lng REAL, source TEXT
);

-- ── Community-assisted reporting (additive — see community-reporting.md) ──────
CREATE TABLE IF NOT EXISTS volunteers (
  volunteer_id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT, role TEXT,                       -- volunteer|police|center_staff
  languages TEXT,                             -- JSON array
  home_center TEXT, current_lat REAL, current_lng REAL,
  status TEXT DEFAULT 'active',               -- active|busy|offline
  contact TEXT
);
CREATE TABLE IF NOT EXISTS assignments (
  assignment_id INTEGER PRIMARY KEY AUTOINCREMENT,
  case_id TEXT, volunteer_id INTEGER, assigned_at TEXT,
  status TEXT DEFAULT 'dispatched',           -- dispatched|enroute|onsite|completed|reassigned|declined
  eta_minutes REAL,
  FOREIGN KEY (case_id) REFERENCES cases(case_id),
  FOREIGN KEY (volunteer_id) REFERENCES volunteers(volunteer_id)
);
CREATE TABLE IF NOT EXISTS notifications (
  notification_id INTEGER PRIMARY KEY AUTOINCREMENT,
  case_id TEXT, target_type TEXT,             -- volunteer|center|command|family
  target_id TEXT, channel TEXT,               -- inapp|push|sms|ivr|board
  payload TEXT,                               -- JSON
  status TEXT DEFAULT 'queued',               -- queued|sent|delivered|failed
  created_at TEXT, delivered_at TEXT
);
CREATE TABLE IF NOT EXISTS case_events (
  event_id INTEGER PRIMARY KEY AUTOINCREMENT,
  case_id TEXT, type TEXT,                     -- created|status_change|assigned|verified|merged|flagged|note
  actor TEXT, payload TEXT, created_at TEXT,
  FOREIGN KEY (case_id) REFERENCES cases(case_id)
);
CREATE INDEX IF NOT EXISTS idx_assign_case ON assignments(case_id);
CREATE INDEX IF NOT EXISTS idx_notif_case  ON notifications(case_id);
CREATE INDEX IF NOT EXISTS idx_events_case ON case_events(case_id);
