# Implementation Plan — CrowdOS / Reunify

> **This is the HOW.** [plan.md](plan.md) is the WHAT and WHY (product + features). This document is the engineering execution plan: repo layout, the API contract that lets us build in parallel, per-stream task lists, the multi-agent build sequence, and definition-of-done.

---

## 0. ⚠️ Read this first — "train the matching model" means *build + calibrate*, not *train from scratch*

The brief (README line 94) is explicit: **use pre-trained models, do NOT train from scratch. The data is for testing the pipeline, not training.**

So when we say "the matching model", concretely we mean:

| We DO | We do NOT |
|---|---|
| Use a **pre-trained** multilingual encoder (LaBSE) to turn records into vectors | Train/fine-tune any model on the 2,500 rows |
| Build a **FAISS index** of those vectors (enrollment) | Update any model weights |
| **Calibrate** match thresholds + clue-weights using the **8% `is_duplicate_report` labels** | Treat the labels as a training set |
| Use a **pre-trained** face model (InsightFace) and **enroll** templates | Train a face recognizer |

"It gets better with data" in production = **more enrollments + recalibrated thresholds**, never retraining. This is a *deployability win*, and it's exactly what the brief asks for.

---

## 1. Repository structure (monorepo — disjoint folders enable parallel agents)

```
crowdos-reunify/
├─ data/                      # READ-ONLY ref to cloned CSVs (../claude-impact-labs-data/.../data)
├─ shared/
│  ├─ api-contract.md         # the integration seam — ALL streams build against this
│  └─ openapi.json            # (optional) machine-readable contract
├─ ml/                        # ── STREAM A (owner: ML agent) ──
│  ├─ embeddings.py           # LaBSE encode(record) -> vector
│  ├─ index.py                # FAISS build / search / blocking
│  ├─ linkage.py              # Fellegi–Sunter clue fusion (handles missing fields)
│  ├─ geocode.py              # gazetteer: last_seen + 10 centers -> {zone, lat, lng}
│  ├─ match.py                # combine text + (later) face into ranked candidates
│  ├─ eval.py                 # dedup eval vs is_duplicate_report -> P/R/F1, Recall@k
│  └─ service.py              # FastAPI sub-app: /match, /enroll-text, /search
├─ backend/                   # ── STREAM B (owner: backend agent) ──
│  ├─ main.py                 # FastAPI app, mounts ml/service + routes
│  ├─ db.py                   # SQLite schema + registry (plan.md §12)
│  ├─ face.py                 # InsightFace enroll/compare — TEMPLATES ONLY
│  ├─ sync.py                 # opportunistic center↔center sync (last-write-wins)
│  └─ routes/
│     ├─ cases.py             # create/list missing & found
│     ├─ found.py             # public found-list (safety-filtered)
│     ├─ leads.py             # "I know this person" submit + authority queue
│     ├─ dashboard.py         # counters, queues
│     └─ geo.py               # centers GeoJSON + KML export
├─ frontend/                  # ── STREAM C (owner: frontend agent) ──
│  ├─ (React + Vite + Tailwind + Leaflet)
│  └─ src/routes/  operator/  dashboard/  found-public/  board-kiosk/  map/
├─ scripts/
│  ├─ load_data.py            # CSV -> SQLite (Phase 0)
│  └─ export_kml.py           # centers + hotspots -> KML / GeoJSON
├─ .env.example               # ANTHROPIC_API_KEY=... (never commit real .env)
├─ .gitignore                 # .env, *.db, models/, node_modules/, __pycache__/
├─ requirements.txt
└─ README.md
```

**Why this layout:** each parallel agent owns **one top-level folder** (`ml/`, `backend/`, `frontend/`). No two agents edit the same file, so there are **no merge conflicts** — they integrate only through the API contract in `shared/`.

---

## 2. The multi-agent build sequence (this is the orchestration)

Parallelism only works after a small serial setup. Three phases:

### Phase 0 — Serial scaffold (I do this first, alone)
1. Create the repo skeleton above + `.gitignore` + `.env.example` + `requirements.txt`.
2. `scripts/load_data.py`: load the 5 CSVs into `registry.db` (SQLite) using the schema in plan.md §12.
3. **Freeze `shared/api-contract.md`** (§3 below) — the seam every stream builds against.
4. Stub each service so streams can run independently (e.g. backend returns fake matches until `ml/` is ready).

> Phase 0 must finish before fan-out. Everything downstream depends on the schema + contract being fixed.

### Phase 1 — Parallel fan-out (3 agents, concurrent)
| Agent | Owns | Builds |
|---|---|---|
| **Agent A — Matching** | `ml/` | embeddings → FAISS + blocking → Fellegi–Sunter → geocode → **eval vs the 202 dup labels** |
| **Agent B — Backend** | `backend/` | SQLite registry, all routes, face enroll/compare (templates), sync stub |
| **Agent C — Frontend** | `frontend/` | dashboard, public found-view, leads form + queue, board kiosk, Leaflet map |

Each agent is given: this doc, the frozen contract, and its folder. They build against the contract using stubs for the other streams.

### Phase 2 — Integration (serial again)
1. Wire `frontend` → `backend` → `ml` for real.
2. Run the **end-to-end demo path** (plan.md §16) and the **eval** to get the headline number.
3. Privacy/safety pass (minors rules, leads-not-reveals, no raw images shared).

---

## 3. API contract (the integration seam — frozen in Phase 0)

All endpoints JSON over HTTP. Backend is the single front door; it calls `ml/` internally.

```
POST /cases
  body:  { type:"missing"|"found", name?, gender, age_band, language[],
           state?, district?, last_seen_location?, reporting_center,
           found_at_center?, reporter_mobile?, physical_description? }
  resp:  { case_id, geocoded:{zone,lat,lng}, is_minor }

POST /cases/{id}/photo            # found person photo -> face template (Stream B)
  body:  multipart image
  resp:  { ok:true, has_template:true }        # raw image stored encrypted+local only

GET  /match/{case_id}             # ranked candidates (Stream A via B)
  resp:  { candidates:[ { case_id, score, found_at_center, photo_url?, why:[fields] } ] }

GET  /found?center=&age_band=&gender=&lang=    # public list, SAFETY-FILTERED (Stream B)
  resp:  { items:[ { case_id, display:"photo"|"text_only", photo_url?, found_at_center,
                     zone, lat, lng, time_found, age_band, languages[] } ] }
                     # minors -> display:"text_only", no photo_url

POST /leads                        # "I know this person" (Stream B)
  body:  { case_id, claimant_relationship, claimant_contact, evidence[] }
  resp:  { lead_id, status:"new" }              # LEAD only — no PII returned to claimant

GET  /leads                        # authority review queue
GET  /dashboard/stats              # {reported,found,matched,reunited,pending,unresolved, by_center, by_language}
GET  /geo/centers                  # GeoJSON FeatureCollection (centers + hotspots)
GET  /export/kml                   # KML file download
```

**Contract rules:** additive changes only during Phase 1; any breaking change is announced and re-frozen. The frontend codes against these shapes with a stub server until the backend is live.

---

## 4. Stream A — Matching engine (pre-trained + calibrated)

- **Encode** (`embeddings.py`): LaBSE / `multilingual-e5-small` over `name + physical_description + last_seen_location + age_band + gender`. Cache vectors in the DB.
- **Index + blocking** (`index.py`): FAISS (or HNSW). Block candidates by `age_band × gender × ±48h` window before scoring — keeps it real-time at scale.
- **Fuse clues** (`linkage.py`): Fellegi–Sunter (`splink` or a small hand-rolled scorer). Rare matches weigh more; **missing fields are skipped, not penalized** (handles 15% no-name, 20% no-mobile).
- **Geocode** (`geocode.py`): gazetteer mapping the 20 `last_seen_location` names **and the 10 centers** → `{zone, lat, lng}` (name-match against zones/police/chokepoints; small manual file for gaps).
- **Eval** (`eval.py`): run over all 2,500; positives = the ~202 `is_duplicate_report=True`. Output **Precision / Recall / F1 + Recall@3**. Calibrate the score threshold here. ← **the money number.**
- **Definition of done:** `python -m ml.eval` prints the headline metric; `/match/{id}` returns ranked candidates < 300ms.

## 5. Stream B — Backend, registry, face, sync

- **DB** (`db.py`): SQLite per plan.md §12, incl. `center_lat/lng` and the `leads` table.
- **Routes**: all of §3.
- **Face** (`face.py`): InsightFace → **template vector only**; raw image encrypted + local + auto-purge on reunification; **no raw image crosses the sync boundary**.
- **Safety logic** lives here: `/found` filters minors to `text_only`; `/leads` stores a lead and **never returns PII to the submitter**.
- **Sync** (`sync.py`): push/pull records + templates between center nodes; last-write-wins.
- **DoD:** all endpoints return contract-shaped JSON (stubbed match is fine until A lands).

## 6. Stream C — Frontend (React + Vite + Leaflet)

One codebase, routed surfaces:
- **/operator** — intake form (any language) + photo capture + "possible match" panel with the found photo ("Is this your mother?").
- **/dashboard** — counters, match queue, **leads queue**, escalation queue, by-center/by-language.
- **/found-public** — public found-view: cards, filters, **minor safety rules**, **"I might know this person"** button → leads form.
- **/board-kiosk** — full-screen auto-refreshing board for ghats/help desks ("safe at Center X").
- **/map** — Leaflet map pinning the center for each found person + last-seen points; KML download link.
- Offline: build as a PWA; cache the shell so an operator device works with no network.
- **DoD:** every surface renders against the stub server, then against the live backend.

---

## 7. Tech stack & setup

```bash
# backend + ml (Python 3.11+)
python -m venv .venv && source .venv/Scripts/activate   # Windows Git Bash
pip install -r requirements.txt
# requirements: fastapi uvicorn pydantic sentence-transformers faiss-cpu
#               splink insightface onnxruntime faster-whisper anthropic python-dotenv

python scripts/load_data.py            # CSV -> registry.db
uvicorn backend.main:app --reload      # API at :8000

# frontend
cd frontend && npm install && npm run dev   # Vite at :5173
```

Optional connected copilot: Anthropic SDK, `claude-haiku-4-5` (bulk free-text → structured fields), `claude-opus-4-8` (hard adjudication / ops Q&A). Cloud-only; the core never depends on it.

---

## 8. Security & privacy (AuraKit rules + brief's "privacy by design")

- **Secrets:** `ANTHROPIC_API_KEY` and all keys via **environment / `.env`**; `.env` is **gitignored** before any commit. No hardcoded secrets.
- **SQL:** parameterized queries / ORM only — never string-concatenate user input.
- **Input validation:** Pydantic models validate every request body, query, and uploaded file (MIME + size).
- **Biometrics:** store **face templates, never raw images** for matching; raw photo encrypted + local + auto-purged on reunification; templates only cross the sync boundary.
- **Minors:** never on open boards / public web view as a photo; staffed-desk + guardian verification only.
- **Leads = leads, not reveals:** claimant never receives PII; authorities initiate contact; minor-related claims handled offline.
- **No PII in logs or LLM prompts** beyond what's strictly needed; responses return only necessary fields.
- **Errors:** no stack traces / internal paths in API responses.

---

## 9. Definition of done (whole project)

- [ ] `python -m ml.eval` prints **"reunited X/10 cross-center duplicate cases"** (P/R/F1 + Recall@3).
- [ ] End-to-end demo path works (plan.md §16): report at B → match surfaces found person at A with photo → confirm.
- [ ] Public found-view + a submitted **lead** appears in the authority queue.
- [ ] Map pins the correct center; KML/GeoJSON downloads and opens in Google Maps.
- [ ] One center node runs **with the network off**.
- [ ] Privacy pass: minors text-only, leads return no PII, no raw images in sync.

---

## 10. Milestones (hackathon hours, indicative)

| Window | Goal |
|---|---|
| H0–H1 | **Phase 0**: scaffold + load data + freeze contract |
| H1–H5 | **Phase 1** (parallel): A hits the eval number; B serves all routes; C renders all surfaces on stubs |
| H5–H7 | **Phase 2**: integrate live; demo path green |
| H7–H8 | Map/KML + leads polish; offline proof; privacy pass; demo rehearsal |

---

## 11. Add-on — Community-Assisted Reporting

Full spec: [community-reporting.md](community-reporting.md). It is **additive** — no redesign. It folds into the three existing streams (no new stream):

- **Stream A** — `GET /centers/nearest` (haversine over `centers`/`zones`) + `POST /search/face` ranking (reuses embeddings/face).
- **Stream B** — `/community/report-lost`, `/community/report-found`, `/search`, `/volunteers`, `/assignments`, `/cases/{id}/verify`, `/notifications`; new tables `volunteers` / `assignments` / `notifications` / `case_events`; rule-based dispatch; offline-queued notifications.
- **Stream C** — the two report flows (entry screen → capture → details → map pin → success), the volunteer view (`assignment-card`), and dashboard additions (Community Reports feed, Volunteer map, Dispatch board, Alerts).

Contract + schema already amended: [shared/api-contract.md](shared/api-contract.md) (Community-Assisted Reporting section), [shared/schema.sql](shared/schema.sql) (new columns + tables). Build to those. Safety: community reports are unverified by default (review/dispatch queue, never auto-reunion); minors never auto-released; `reporter_contact` protected.
```
