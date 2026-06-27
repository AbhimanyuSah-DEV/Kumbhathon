# API Contract — FROZEN (Phase 0)

> The integration seam. All three streams build against this. Additive changes only during Phase 1; any breaking change must be announced and re-frozen. JSON over HTTP. Backend (`:8000`) is the single front door and calls `ml/` internally. DB schema: [shared/schema.sql](schema.sql).

**Cross-cutting rules**
- **Safety:** `/found` returns `display:"text_only"` (no `photo_url`) for **minors** (`age_band` ∈ {`0-12`,`13-17`}). Adults default to `display:"photo"`.
- **Leads are leads, not reveals:** `POST /leads` never returns the person's PII or location. Authorities contact the claimant.
- **Validation:** every request body is validated (Pydantic). Errors return `4xx` with `{ "error": "<message>" }` — never stack traces.
- **Status vocabulary:** `reported | matched | reunited | pending | transferred | unresolved`.

---

### `GET /health`
→ `{ "ok": true, "phase": 0 }`

### `POST /cases`
Create a missing or found report.
```jsonc
// body
{ "type": "missing"|"found", "name": "?", "gender": "Male|Female|Unknown",
  "age_band": "61-70", "language": "Tamil", "languages": ["Tamil"],
  "state": "?", "district": "?", "last_seen_location": "Ramkund Ghat",
  "reporting_center": "Adgaon Kho-Ya-Paya", "found_at_center": "?",
  "reporter_mobile": "?", "physical_description": "?" }
// → 200
{ "case_id": "KMP-2027-02501", "is_minor": false,
  "geocoded": { "zone": "Zone Area 1", "lat": 19.98, "lng": 73.71 } }
```

### `POST /cases/{case_id}/photo`
Multipart image of a **found** person → on-device face template.
→ `{ "ok": true, "has_template": true }` *(raw image stored encrypted + local only; template, not image, crosses sync)*

### `GET /match/{case_id}`
Ranked candidate matches for a case (Stream A via B).
```jsonc
{ "case_id": "KMP-2027-00001",
  "candidates": [
    { "case_id": "KMP-2027-01890", "score": 0.87, "found_at_center": "Adgaon Kho-Ya-Paya",
      "photo_url": "/media/...|null", "why": ["age_band","last_seen","language"] }
  ] }
```

### `GET /found?center=&age_band=&gender=&lang=`
Public found list — **safety-filtered**.
```jsonc
{ "items": [
  { "case_id": "KMP-2027-01890", "display": "photo"|"text_only",
    "photo_url": "/media/...|null", "found_at_center": "Adgaon Kho-Ya-Paya",
    "zone": "Zone Area 9", "lat": 20.01, "lng": 73.82, "time_found": "2027-07-29 06:01",
    "age_band": "61-70", "languages": ["Tamil"], "is_minor": false } ] }
```

### `POST /leads`
Public "I know this person".
```jsonc
// body
{ "case_id": "KMP-2027-01890", "claimant_relationship": "neighbour",
  "claimant_contact": "+91 …", "evidence": ["home district Nalanda","walks with a limp"] }
// → 200  (NO PII returned)
{ "lead_id": 42, "status": "new" }
```

### `GET /leads`
Authority review queue → `{ "items": [ { lead_id, case_id, claimant_relationship, claimant_contact, evidence[], submitted_at, status } ] }`

### `GET /dashboard/stats`
→ `{ "total": N, "by_status": {…}, "by_center": {…}, "by_language": {…} }`

### `GET /geo/centers`
GeoJSON `FeatureCollection` of centers (`kind:"center"`) + hotspots (`kind:"chokepoint"`) for the map.

### `GET /export/kml`
KML download of centers + hotspots (Google Earth/Maps).

---

**Stream ownership:** `POST /cases`, `/cases/{id}/photo`, `/found`, `/leads`, `/dashboard/stats`, `/geo/*`, `/export/*` → **Stream B**. `GET /match/{id}` logic → **Stream A** (exposed through B). All UI → **Stream C**, coding against these shapes (stub server in `backend/main.py` until B is live).

---

## Community-Assisted Reporting (ADDITIVE — see community-reporting.md)

Extended status values (additive): `potential_match`, `volunteer_dispatched`, `verified`. `type` stays `missing|found`.

### `POST /community/report-lost`  — Good Samaritan reports a lost person
```jsonc
// body (+ photo via multipart or follow-up POST /cases/{id}/photo)
{ "reporter_role": "samaritan|volunteer|police|shopkeeper", "reporter_name": "?",
  "reporter_contact": "?", "report_lat": 19.99, "report_lng": 73.78,
  "age_band": "71-80", "gender": "Male", "language": "Bhojpuri",
  "clothing": "?", "identifying_features": "?", "medical_notes": "?" }
// → 200
{ "case_id": "KMP-2027-02502", "origin": "community-lost", "is_minor": false,
  "nearest_center": { "name": "Adgaon Kho-Ya-Paya", "lat": 20.01, "lng": 73.82, "distance_m": 300 },
  "zone": "Zone Area 9", "navigation_hint": "300 m NE",
  "assignment": { "volunteer_id": 7, "status": "dispatched", "eta_minutes": 4 },
  "status": "volunteer_dispatched" }
```

### `POST /community/report-found`  — anyone reports finding a person
```jsonc
// body (+ photo)
{ "reporter_role": "samaritan|volunteer|police", "reporter_contact": "?",
  "report_lat": 19.98, "report_lng": 73.79, "remarks": "disoriented, no shoes",
  "matched_case_id": "?" }
// → 200
{ "case_id": "KMP-2027-02503", "origin": "community-found",
  "candidates": [ { "case_id": "KMP-2027-00777", "score": 0.83, "why": ["face","age_band"] } ],
  "status": "potential_match" }   // or "found" if unmatched
```

### `GET /search?case_id=&name=&q=`  → existing missing records (finder lookup)
### `POST /search/face` (multipart photo)  → `{ candidates:[{case_id,score,...}] }` (Stream A/B, templates)
### `GET /centers/nearest?lat=&lng=`  → `{ name, lat, lng, distance_m, zone, route_hint }`
### `POST /volunteers` · `GET /volunteers` · `POST /volunteers/{id}/status`  (status: active|busy|offline)
### `POST /assignments` · `GET /assignments` · `POST /assignments/{id}/status`  (dispatched|enroute|onsite|completed|reassigned|declined)
### `POST /cases/{case_id}/verify`  → `{ status: "verified" }`  (volunteer on-site; **guardian proof required for minors**)
### `GET /notifications`  → Command-centre queue `{ items:[{notification_id,case_id,target_type,channel,status,created_at}] }`

**Safety (carried over):** community reports are **unverified by default** → review/dispatch queue, never an auto-reunion; minors never auto-released; `reporter_contact` is protected and never returned to other users.

**Ownership:** `/community/*`, `/volunteers`, `/assignments`, `/cases/{id}/verify`, `/notifications`, `/centers/nearest` → **Stream B**; `/search/face` ranking → **Stream A**; the report flows + volunteer view + dashboard additions → **Stream C**.

---

## Connected-tier AI adjudication (ADDITIVE — optional, off by default)

### `POST /match/{case_id}/ai-verify`  → advisory Claude second-opinion on a HIGH-scoring pair
Body: `{ "candidate_id": "KMP-…", "consent": true, "include_photo": true, "override_band": false }`
```jsonc
{ "ok": true, "case_id": "KMP-…", "candidate_id": "KMP-…", "advisory": true, "text_score": 0.99,
  "data": { "ok": true, "verdict": "same|different|unsure", "confidence": 0.9, "reason": "…", "model": "claude-opus-4-8" },
  "face": { "ok": true, "verdict": "same|different|unsure", "confidence": 0.85, "reason": "…", "model": "claude-opus-4-8" } }
```
Uses the **Anthropic API (Claude, `claude-opus-4-8`)** for two advisory checks — **DATA** (the two user records, always) and **FACE** (the two photos, gated). Both **annotate** the candidate for a human; neither changes case status. `face.status:"skipped"` (with a reason) when a guard isn't met.

**Guards (enforced server-side):**
- **Off by default** — returns `{ok:false, status:"disabled"}` unless `ANTHROPIC_API_KEY` is set. Offline core is unaffected.
- **High-band gate:** `409` if the pair's text score `< AI_VERIFY_MIN_SCORE` (default `0.90`), unless `override_band:true` — so a Claude call is spent only on already-likely matches.
- **Minors:** the FACE check is **skipped** (photos never sent); the DATA (text) check still runs.
- **Consent:** the FACE check is **skipped** unless `consent:true` (explicit opt-in before any image leaves the device).
- **Photos required:** FACE skipped if either case has no enrolled photo.
- **Audit:** every call is logged locally (`case_events`) with model + both verdicts + score.

**Ownership:** endpoint + guards → **Stream B**; the Claude adapter (`ml/ai_adjudicator.py`) → **Stream A**; an "AI second opinion" action on a high-scoring match card (photo consent-gated, hidden for minors) → **Stream C**.
