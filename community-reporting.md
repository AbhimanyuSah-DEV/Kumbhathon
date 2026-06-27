# Add-on — Community-Assisted Reporting

> An **enhancement** to the Missing Person module, not a redesign. It adds two new *who-can-report* paths — a Good Samaritan reporting someone lost, and anyone reporting a person found — on top of the existing matching, face, geocoding, dashboard, and offline machinery ([plan.md](plan.md), [implementation.md](implementation.md), [design.md](design.md)). Schema and contract changes are strictly **additive** (see [shared/schema.sql](shared/schema.sql), [shared/api-contract.md](shared/api-contract.md)).

**Core principle:** community reports are **unverified by default**. They enter a review/dispatch queue and become a reunion only after a volunteer/operator verifies in person. No public report ever auto-confirms a handover — especially for minors.

---

## 1. Updated user journeys

**A. "Report Someone Who Is Lost" (Good Samaritan → lost person)**
Helper (pilgrim/shopkeeper/volunteer/police) opens the app or a kiosk → taps **Report Someone Who Is Lost** → captures a photo → enters basic details (approx age, gender, clothing, language, identifying/medical notes) → GPS auto-captured (or pins on map) → optional helper contact → submit.
System: detects **nearest centre + zone**, creates a **community-origin missing case** (`origin="community-lost"`, status `reported`), **dispatches the nearest available, language-matched volunteer**, notifies that centre + Command Centre, and returns a **case ID + navigation to the nearest centre**. Helper can wait with the person or walk them in; the volunteer can come to the pin.

**B. "I Found a Missing Person" (finder → existing case)**
Finder taps **I Found a Missing Person** → first **searches existing missing records** (case ID / name / description / **photo face-match**) → if a candidate appears, links to it; else creates a new `origin="community-found"` case → captures GPS + photo + condition remarks → submit.
System: runs the **matcher**, sets status `potential_match` (or `found` if unmatched), notifies the **assigned volunteer + nearest centre + Command Centre + registered family** (if matched) → volunteer dispatched → on-site **verify** → `verified` → `reunited`.

Existing operator/family journeys are untouched.

## 2. Required backend changes

- Extend `POST /cases` (don't replace) to accept `origin` + `reporter_role` + helper/GPS fields; add the two `POST /community/*` convenience endpoints that wrap it with auto-routing + dispatch + notify.
- **Nearest-centre service** — reuse Stream A's geocoder + a haversine nearest-point over the `centers`/`zones` tables.
- **Volunteer registry + assignment service** (new tables, rule-based dispatch).
- **Notification service** (queue + multi-channel, offline-tolerant).
- **Found flow** — search endpoint (text + optional face) → match trigger → lifecycle transitions.
- Everything works at a single offline node; cross-node sync is opportunistic.

## 3. Database schema modifications (all additive — see schema.sql)

- **`cases`** gains columns: `origin`, `reporter_role`, `reporter_name`, `reporter_contact`, `report_lat`, `report_lng`, `nearest_center`, `assigned_volunteer_id`, `clothing`, `medical_notes`, `verified_at`, `verified_by`. (Existing columns unchanged; old rows leave these NULL.)
- **New `volunteers`** — id, name, role, languages, home_center, current_lat/lng, status, contact.
- **New `assignments`** — case_id, volunteer_id, assigned_at, status (`dispatched|enroute|onsite|completed|reassigned|declined`), eta.
- **New `notifications`** — case_id, target_type (`volunteer|center|command|family`), channel, payload, status, timestamps.
- **New `case_events`** — append-only audit log (created/status_change/assigned/verified/merged/flagged) — powers the new lifecycle and abuse forensics.
- **Status vocabulary extended additively:** `potential_match`, `volunteer_dispatched`, `verified` join the existing set. (`type` stays `missing|found`; community reports are still one of those, so the CHECK constraint is untouched.)

## 4. New APIs / endpoints (additive — see api-contract.md)

| Endpoint | Purpose |
|---|---|
| `POST /community/report-lost` | Feature 1 — create community-lost case + nearest-centre + dispatch + notify |
| `POST /community/report-found` | Feature 2 — create/link found case + run match + notify |
| `GET /search?case_id=&name=&q=` | Finder lookup of existing missing records |
| `POST /search/face` (multipart) | Face-match search (templates; reuses Stream A/B) |
| `GET /centers/nearest?lat=&lng=` | Nearest centre + zone + distance + route hint |
| `POST /volunteers` · `GET /volunteers` · `POST /volunteers/{id}/status` | Volunteer registry + live status |
| `POST /assignments` · `GET /assignments` · `POST /assignments/{id}/status` | Dispatch lifecycle |
| `POST /cases/{id}/verify` | Volunteer on-site verification → `verified` (guardian proof for minors) |
| `GET /notifications` | Command-centre notification queue |

Reuses existing `/match`, `/cases/{id}/photo`, `/found`, `/leads`, `/geo/*`.

## 5. Dashboard enhancements (additive to the existing dashboard)

- **Community Reports feed** — live incoming helper/finder reports (`queue-list-item`).
- **Volunteer map** — live volunteer markers + active assignments on the existing `map-panel`.
- **Dispatch board** — columns: dispatched → en route → on site → completed (`assignment-card`).
- **Potential-match review** — finder matches awaiting verification → Verify / Reject.
- **Alerts** — toast/badge on new community report, potential match, person verified.
- **Counters** — community reports today, volunteers active, avg dispatch time.
All reuse design.md components; new ones: `volunteer-marker`, `assignment-card`, `alert-toast`.

## 6. Notification workflow

- **Triggers:** community-lost report → nearest-centre volunteer team + Command. Found/potential-match → assigned volunteer + centre + Command + (matched) family. Status changes → relevant parties.
- **Channels:** in-app/dashboard (always-on at Command), volunteer-app push, SMS/IVR to *registered* family contacts (connected tier), PA-board for found persons (existing).
- **Offline-tolerant:** notifications **queue locally** and fire on reconnect; the Command dashboard is the always-available channel.
- **Storm control:** dedupe per case + rate-limit so one event can't flood volunteers.

## 7. Volunteer assignment logic (rule-based — no training)

On a community report, pick the **nearest `active` volunteer** to the report GPS, **preferring a language match** (we have the person's language) and lowest current load. Provide route + ETA. Fallbacks: no individual free → notify the whole nearest-centre team; **minor/vulnerable → escalate to police** in parallel. Reassign on decline/timeout. Priority order: minors & medical > elderly > others.

## 8. Case lifecycle updates

```
reported ─┬─(community-lost)→ volunteer_dispatched → onsite ─────────────→ reunited
          └─(community-found)→ potential_match → volunteer_dispatched →
                                onsite → verified → reunited
   (existing: pending · transferred · unresolved remain valid throughout)
```
Every transition writes a `case_events` row (who/when/why). **Minors require a guardian-verification gate before `reunited`.** Duplicate community + family reports of the same person are auto-merged by the matcher (see §9).

## 9. AI opportunities (all pre-trained — consistent with the brief)

- **Face matching** (InsightFace, templates only) now powers the finder's "search by photo" **and** the automatic potential-match — its strongest use case.
- **Duplicate detection / auto-merge** — a helper's report may duplicate a family's report of the same person. The existing matcher merges them (community reports *raise recall*); still validated on the 8% duplicate labels.
- **Multilingual intake** (Whisper + IndicTrans2) — helper and lost person may not share a language; structure free-text via Claude Haiku (connected).
- **Vulnerability triage** (existing rule score) auto-prioritises minor/elderly community reports for dispatch.
- **Capture-time checks** — face-detect/quality + optional liveness/anti-spoof to reject unusable or fake photos.

## 10. Security & abuse prevention (this opens reporting to the public)

- **Unverified by default** — community reports enter a review/dispatch queue; **never an auto-reunion**.
- **Auth:** volunteers/police authenticate (role-based); guests get a signed, short-lived token bound to device + GPS. Operators/Command full auth.
- **Geofence** — reports outside the event bounding box (we have the coords) are rejected/flagged as spam.
- **Rate-limit** per device/IP/GPS; flag bursts, contradictory or repeated reports via `case_events`.
- **Minor protection** — found-claims on minors are never auto-released; **police/volunteer + guardian proof** mandatory.
- **PII discipline** — helper/finder contact is protected, never shown to other users (the leads-not-reveals rule extends here); face templates only, minors never shown publicly, auto-purge on reunification.
- **Standard hardening** — Pydantic validation, parameterized SQL, no PII in logs/prompts, secrets in env only.

## 11. Offline-first considerations

- Kiosk/operator community reporting works **fully offline**: report stored locally, nearest-centre computed from local geo tables, queued for sync; notifications queue and fire on reconnect.
- **On-device face match** (templates) works at the node with no network.
- Guest *mobile* reporting is connected-tier; offline it degrades to static "go to the nearest centre" guidance + bundled offline map tiles.
- Sync: community reports / assignments / notifications sync last-write-wins; `case_events` ordering resolves case conflicts. Dashboard shows a **pending-sync count**.

## 12. Edge cases & failure scenarios

- **No shared language / non-verbal person** → rely on photo + face + description; flag vulnerable.
- **Same person reported by family + helper + finder** → matcher merges into one timeline.
- **Multiple finders, same person** → dedupe to one assignment.
- **Helper leaves before volunteer arrives** → case persists with last GPS + photo; board + public-view fallback.
- **Minor found by a stranger** → never hand to claimant; police/volunteer + guardian verification.
- **False/malicious report** → review queue + abuse flags; no auto-reunion; audit trail.
- **No GPS** → manual map pin; if none, assign by current centre.
- **Network down** → queue; show pending-sync count.
- **No volunteer free** → escalate to centre team / police.
- **Unusable photo** → still create the case from description; prompt recapture.

## 13. UI/UX wireframe suggestions (map to design.md components)

- **Entry:** two large buttons — *Report Someone Who Is Lost* / *I Found a Missing Person* (44px+, icon + label, multilingual).
- **Report-lost:** photo capture → details form (large fields, language picker, medical toggle) → map with auto-GPS pin → optional contact → **success screen**: case ID, "Nearest centre: Adgaon — 300 m", route, "A volunteer has been notified."
- **Report-found:** search bar (case ID / name) + **Search by photo** → results as `found-person-card`s → *None of these → create found report* → photo + GPS + remarks → "Potential match found — authorities notified" + status.
- **Volunteer view:** incoming `assignment-card` — person photo, location, route, language, buttons *Accept / En route / On site / Verified*.
- **Dashboard:** Community Reports feed, Volunteer map, Dispatch board, Alerts — all additive.
- All obey design.md: operator/cream density, status = icon + label, minors text-only, reassurance tone ("safe").

## 14. Integration points with CrowdOS

- **Reuses:** `registry.db` + the matcher (Stream A), face templates (Stream B), the geocoder (nearest centre/zone), the dashboard + public boards/found-view (Stream C), the leads concept, and the offline sync layer.
- **Slots into the existing streams** (no new stream):
  - **Stream A** — `centers/nearest` + face-search ranking (reuses embeddings/face).
  - **Stream B** — `/community/*`, `volunteers`/`assignments`/`notifications` tables + services, lifecycle, verify.
  - **Stream C** — the two report flows, volunteer view, dashboard additions.
- The frozen **contract gains endpoints**, the **schema gains tables/columns** — both additive; no redesign.
- Volunteers + assignments + notifications are **reusable CrowdOS infrastructure** (future crowd-density alerts, evacuation routing).
