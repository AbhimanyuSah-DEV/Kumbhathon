# Reunify — Cross-Center Missing-Person Reunification

> A module of **CrowdOS**, built for the Nashik–Trimbakeshwar Simhastha Kumbh Mela 2027.
> *(Name is a placeholder — "Setu", meaning "bridge", is a candidate.)*

---

## 1. The problem (from the brief)

Over **80 million pilgrims** attend. Thousands go missing daily — mostly **elderly people separated from family**. Today, lost-and-found centers keep **separate paper/registers with no cross-search**: a person *found* and registered at **Center A** is invisible to a family *searching* at **Center B**. They are both in the system, but blind to each other.

**Our job: close that gap.** Match the family who is searching with the person who has been found — automatically, across centers, across languages, even with missing details — and put a photo in front of the family to confirm.

---

## 2. What we are building

A **unified, searchable, offline-first registry** shared across all centers, with six pillars:

1. **Cross-center matching engine** — understands every "missing" and "found" report and links them, even across languages, spellings, and missing fields. *(Model 1 — the core.)*
2. **Photo capture + cross-center photo viewing** — authorities at Center A photograph a found person; when the data matches, the searching family at Center B sees that photo to confirm.
3. **Public display boards** — screens at help desks, ghats, and chokepoints showing *found* people and **where they are now**, so wandering families can spot their person.
4. **Authority dashboard** — live view of everyone reported, found, matched, reunited, and still pending.
5. **Public found-persons view + "I know this person" leads + locate-on-map** — a web page listing people found at each center, a way for anyone who recognizes a person to send authorities a lead, and a map that pins the exact center using the coordinates we have.
6. **Community-Assisted Reporting (add-on)** — any Good Samaritan / volunteer / police / shopkeeper can **report someone who is lost** or **report finding a person**; the system auto-routes to the nearest centre, dispatches a language-matched volunteer, and notifies all parties. Full spec: [community-reporting.md](community-reporting.md).

---

## 3. Design principles (non-negotiable — straight from the judging criteria)

| Principle | What it means for us |
|---|---|
| **Pre-trained models only** | We do **not** train from scratch. 2,500 rows is for *testing the pipeline*, not training. Every model is off-the-shelf. |
| **Offline-first** | Networks collapse on bathing (Snan) days. The matching core, photo capture, and local registry **must run on a laptop/tablet with no internet**. Centers sync when a network is available. |
| **Don't assume a smartphone** | The at-risk group (elderly, rural, multilingual) often has no phone. The **operator/volunteer** is the user. Pilgrims interact through a human + a public board, not an app. (Relatives *elsewhere* may have phones — the public web view serves them.) |
| **Privacy & child-safety by design** | Store **face templates (encrypted vectors), never raw photos**, for matching. Treat **minors differently** from adults on public displays (see §9, §11). Public claims are **leads, not reveals** (§11). Auto-delete on reunification. |
| **Works with messy data** | 15% have no name, 20% no mobile, descriptions are vague, 10 languages (≈80% are neither Marathi nor Hindi). The system must degrade gracefully, never crash on a blank field. |

---

## 4. The data we have

From `claude-impact-labs-data/claude-impact-lab-mumbai-2026/data/`:

- `Synthetic_Missing_Persons_2500.csv` — 2,500 fake records (Jul 1–Aug 14, 2027). Fields: name (15% blank), gender, age_band, state, district, language, last_seen_location, reporting_center, mobile (20% blank), physical_description, status, resolution_hours, **`is_duplicate_report` (8% — our test labels)**, remarks.
- `CCTV_Locations.csv` — 1,280 cameras across 32 zones (coordinates only).
- `Zone_Boundaries.csv` — 32 zones (centroids).
- `Police_Stations.csv` — 14 stations (real coordinates).
- `Chokepoints_Parking.csv` — 85 points (where crowds peak and separations cluster).

> ⚠️ **No photos exist in the data.** We add a `photo` / `face_template` field to the schema. For the demo, face matching uses **consented/sample faces** (e.g. a public face dataset) — never real pilgrim images.
> ⚠️ **No explicit center coordinates** — the 10 reporting centers are geolocated by matching their names to the coordinate data (e.g. "Adgaon Kho-Ya-Paya" → Adgaon area), or via a small hand-made centers file. See §11.3.

---

## 5. System architecture (two tiers)

```
        ┌──────────────────────── CONNECTED TIER (when network is up) ───────────────────────┐
        │  Control Dashboard  •  Public Boards  •  Public Found-View + Leads  •  Claude copilot │
        └───────────────▲───────────────────────▲────────────────────────────▲───────────────┘
                        │ opportunistic sync     │ push found-person cards     │ (cloud, optional)
        ┌───────────────┴────────────────────────┴────────────────────────────┴───────────────┐
        │                         OFFLINE CORE (runs on each center's laptop)                   │
        │                                                                                       │
        │   Operator App  ──▶  Intake (text/voice, any language)  ──▶  Local Registry (SQLite)  │
        │   (Center A / B)        + Photo capture → face template        + vector index (FAISS) │
        │                                   │                                                   │
        │                                   ▼                                                   │
        │                       Matching Engine (Model 1 + Model 2)                             │
        │                       "this found person ≈ this missing report"                       │
        └───────────────────────────────────────────────────────────────────────────────────-─┘
                 Center A node  ⇄  Center B node  ⇄  …  (sync records + templates, peer-to-peer or via hub)
```

- **Offline core** = each center runs a local node. Matching, intake, and photo capture work with **zero internet**.
- **Sync** = when any network appears, centers exchange records + face *templates* (small, not raw photos) so the registry becomes truly cross-center. Last-write-wins is fine for the hackathon.
- **Connected tier** = dashboard, public boards, the public found-view + leads page, and the optional Claude copilot. They make things better but the core never depends on them.

---

## 6. ML models (all pre-trained)

| # | Model | Off-the-shelf choice | Runs offline? | Job |
|---|---|---|---|---|
| 1a | Multilingual text embeddings | **LaBSE** or `multilingual-e5-small` | ✅ | Turn each record into "meaning numbers" so similar records sit close together, across languages. |
| 1b | Vector search | **FAISS** / **HNSW** / `sqlite-vec` | ✅ | The searchable cross-center registry; find nearest records instantly. |
| 1c | Probabilistic record linkage | **Fellegi–Sunter** (`splink`) | ✅ | Combine clues (name, age_band, gender, last_seen) and **down-weight missing fields** instead of failing. |
| 1d | Name transliteration / phonetics | **IndicTrans2** + phonetic keys | ✅ | "Lakshmi / Laxmi / लक्ष्मी" should collide. |
| 2 | Face embeddings | **InsightFace / ArcFace** | ✅ (on-device) | Photo-to-photo match for the reporter-less / no-name found people. Stores **templates, not images**. |
| 3 | Speech + translation | **Whisper** + **IndicTrans2 / NLLB** | ✅ (small models) | Volunteer/family speaks any of 10 languages → one canonical record. |
| 4 | LLM copilot *(connected tier only)* | **`claude-haiku-4-5`** (cheap, high-volume free-text → structured fields); **`claude-opus-4-8`** (hard match adjudication, ops Q&A) | ❌ cloud | Enhancement, never a dependency. Degrades gracefully offline. |

---

## 7. Core flow — the cross-center match (Model 1)

**Story:** Lakshmi, 68, Tamil-speaking, separated near Ramkund Ghat.

1. **Family → Center B** files: *"Missing: Lakshmi, ~65, female, Tamil, green saree, last seen Ramkund."*
2. **Volunteer → Center A** registers a found confused woman: *"Found: elderly woman, no name, doesn't speak Hindi, green saree"* + **photo**.
3. Both records become "meaning pins" in the shared registry.
4. When the family's report is filed, the engine returns the **closest found-person records** — Lakshmi's found-record at Center A ranks near the top (high similarity), even though the words and languages differ and the name is missing.
5. The engine **weighs clues like a detective** (rare matches count more; missing fields are skipped) and shows the operator at Center B: *"Possible match — found woman, safe at Center A (Adgaon), 87% similar."*
6. Operator shows the family the **photo** → family confirms → reunion dispatched.

**Speed at scale:** we only compare people in the **same bucket** (similar age band, gender, nearby time window) — like searching the right drawer, not the whole cabinet.

---

## 8. Photo capture & cross-center viewing

**At Center A (found person):**
- Authority/volunteer opens the **operator app on a tablet** and takes a photo of the found person.
- The photo is converted **on-device into a face template** (a vector). The template is stored with the found record; the raw image is kept **encrypted and local**, minimised, and auto-deleted on reunification.
- Consent: implied for the reunification purpose for adults who cannot self-identify; **extra safeguards for minors** (§9, §11).

**At Center B (searching family):**
- The family describes the person (text/voice, any language) **and/or** the operator photographs a picture the family is carrying (e.g. on their own phone or a printed photo).
- The engine runs **text match (Model 1) + face match (Model 2)** together.
- On a confident match, the **Center B operator sees the found person's photo** and shows it to the family: *"Is this your mother?"*
- **Verification before handover:** the family must confirm identifying details (and, for minors, prove guardianship) before the person is released. The match suggests; a human confirms.

---

## 9. Public display boards (with safety rules)

Screens at **help desks, major ghats, transfer nodes, and chokepoints** show *found* people so families wandering nearby can spot them.

Each card shows: **photo, "Found — safe at Center A (Adgaon)", time found, case ID, age band, languages spoken.** The "**where the person is found**" line is the whole point — it routes the family to the right center.

**Safety rules (this is what earns privacy points):**

| Who | On open public boards? | How they're displayed |
|---|---|---|
| **Adult, can't self-identify** (e.g. elderly, disoriented) | ✅ Yes | Photo + "safe at Center X" + case ID. This is legitimate, life-saving lost-and-found practice. |
| **Adult, opted out** | ❌ No | Text-only card: "An adult is safe at Center X — describe them at any help desk." |
| **Minor (0–17)** | ❌ **Never on open billboards** | Shown **only at staffed help desks**; public boards show **"A child is safe at Center X"** (age band + gender, **no face**). Release **only after guardian verification**. This prevents an impostor claiming a child. |

Plus: cards **auto-disappear on reunification**, photos have a short retention window, and every board card carries a "this person is **safe** — go to Center X" framing (reassurance, not alarm).

---

## 10. Authority dashboard

A live control-center view (connected tier):

- **Counters:** reported · found · matched · reunited · pending · unresolved (today / cumulative).
- **Map:** cases by zone and hotspot (using a geocoder that turns `last_seen_location` text like "Ramkund Ghat" into a zone), overlaid with the 14 police stations and 85 chokepoints.
- **Match queue:** pending candidate matches for operators to confirm/reject (this trains nothing — humans decide; it just routes work).
- **Leads queue:** "I know this person" submissions from the public, for authorities to verify and act on (see §11.2).
- **Escalation queue:** the most vulnerable first — no name + (very young or very old) + no phone + non-local language.
- **Center load & language demand:** which center is overwhelmed, which languages are in demand → staffing.
- **Optional Claude copilot:** *"Show me all unresolved over-70 cases near Trimbak Road from this morning."*

---

## 11. Public found-view, "I know this person" leads & locate-on-map

Three connected capabilities, all on the web dashboard.

### 11.1 Public found-persons view
A web page (kiosk near help desks **and** a shareable link) that lists everyone currently **found and safe**, grouped by center.

- **Extends reach beyond the grounds:** relatives back home — across the **20 states / 100 districts** people come from — can browse remotely and recognize someone before they even reach Nashik.
- **Filter / search:** by center, zone, age band, gender, language, time found.
- **Same safety rules as the boards (§9):** adults shown with photo; **minors text-only, no face**; opt-outs honored; cards vanish on reunification.
- **Each card shows:** "Found — safe at **[Center, zone]**", time found, case ID, age band, languages, a **map pin** (§11.3), and an **"I might know this person"** button (§11.2).

### 11.2 "I know this person" leads — *crowdsourced recognition, safely*
Anyone who recognizes a found person taps **"I think I know / I may be related to this person."**

- They submit: their **relationship** to the person, **their own contact**, and **identifying details only someone who truly knows the person would have** (home district, distinguishing marks, what the person was wearing, names of family members).
- This creates a **lead** in the authority Leads queue (§10) — **never an automatic match, reveal, or handover.**
- Authorities review the lead, **cross-check the details** against the record (and the found person's own account if they can speak), then **contact the claimant.**
- **Why this matters:** at a gathering this large, a **fellow-villager or neighbour from the same district** may recognize a confused elderly person *before the immediate family has even filed a report.* That's a powerful, realistic reunification accelerator the centers can't get from registers alone.

**Safeguards (what turns a risky feature into a defensible one):**

| Risk | Safeguard |
|---|---|
| Impostor / trafficker claiming a person | It's a **lead, not a reveal** — the claimant never receives the person's PII or pickup location; **authorities initiate contact** and verify identity in person. |
| False / opportunistic claims | Submitted identifying details become **verification questions**; multiple or contradictory claims are flagged and triaged. |
| Claims on minors | **Never auto-processed.** Handled **offline by authorities** with **guardianship proof**; minors are never face-revealed publicly, so claims rely on description, not a broadcast photo. |
| Spam / abuse | Rate-limit submissions, require a **verifiable contact**, log every claim with timestamp, flag suspicious patterns. |

### 11.3 Locate-the-center on a map
We already hold coordinates for **zones, CCTV, police stations, and chokepoints**. Reporting centers are geolocated by **matching their names to that coordinate data** (e.g. "Adgaon Kho-Ya-Paya" → Adgaon; "Ramkund Kho-Ya-Paya Kendra" → Ramkund) or via a small hand-made centers-coordinates file.

- Every found-person card and dashboard entry **pins the exact center on an interactive map** (Leaflet/Mapbox), with nearest landmarks and the route from major chokepoints — so a family can **navigate straight there.**
- The geocoder also places each `last_seen_location` (text) onto the map, connecting "last seen here" to "now safe here."
- **KML / GeoJSON export** of all centers + hotspots, so the same points open in **Google Earth / Google Maps** or any GIS viewer.
- "Where is the person?" is answered visually: a pin that says **"safe here — Center A (Adgaon)."**

---

## 12. Data model (registry record)

```
case_id            (KMP-2027-XXXXX)
type               "missing" | "found"
status             reported | matched | reunited | pending | transferred | unresolved
name               text | null            (15% null)
gender             Male | Female | Unknown
age_band           0-12 | 13-17 | 18-40 | 41-60 | 61-70 | 71-80 | 80+
is_minor           derived (age_band in {0-12, 13-17})
language[]         list of spoken languages
state, district    origin
last_seen_location text  →  geocoded_zone, lat, lng   (via gazetteer)
reporting_center   which center filed it
found_at_center    where a found person is now
center_lat, center_lng   geocoded center location      (§11.3)
reporter_mobile    text | null            (20% null)
physical_description text (vague/blank)   → structured fields via Claude (connected)
text_embedding     vector                 (Model 1a)
photo_ref          encrypted local blob | null
face_template      vector | null          (Model 2)  ← stored, raw image is NOT shared
public_display     consent flag + minor policy
created_at, matched_with_case_id, reunited_at

# Public recognition leads (§11.2)
lead_id, case_id, claimant_relationship, claimant_contact,
claimant_evidence[]  (district, marks, clothing, family names),
submitted_at, status (new | reviewing | verified | rejected), reviewed_by
```

---

## 13. How we prove it works (evaluation)

The dataset already flags **~8% of records as "same person registered at two centers"** (`is_duplicate_report`, ≈202 cases). That is our **ground-truth test set** for the matcher.

- Run Model 1 over all 2,500 records.
- Treat the flagged same-person pairs as the correct answers.
- Report **Precision / Recall / F1**, plus **Recall@k** (was the true match in the top 3 suggestions?).
- Headline metric for the demo: *"Reunify automatically reconnected X out of 10 cross-center cases."*

Face matching (Model 2) is demoed separately on **consented/sample images** (since the dataset has none), showing a correct photo match surfaces on a text match.

---

## 14. Tech stack

- **Local node / backend:** Python + **FastAPI**, **SQLite** (+ `sqlite-vec` or FAISS), `sentence-transformers`, `insightface`, `faster-whisper`, `splink`.
- **Operator app & public board:** lightweight web (React/Next.js **PWA** for offline; or plain HTML kiosk for the board). Public board = full-screen auto-refreshing card view.
- **Dashboard & public found-view:** React (or **Streamlit** if speed matters more than polish for the demo).
- **Maps:** **Leaflet** (or Mapbox) for the interactive map; **GeoJSON / KML export** of centers + hotspots for Google Earth/Maps.
- **Sync:** simple REST push to a hub, or peer-to-peer file sync; last-write-wins.
- **Connected copilot:** Anthropic SDK → `claude-haiku-4-5` (bulk extraction) / `claude-opus-4-8` (hard reasoning), with structured outputs. Minimise PII sent.

---

## 15. Build plan (hackathon phases)

**Phase 0 — Setup (first hour)**
- [ ] Load all 5 CSVs; build the geocoding gazetteer (20 `last_seen_location` names + 10 centers → zone/coords).
- [ ] Define the registry schema; load the 2,500 records into SQLite.

**Phase 1 — The core (Model 1) — *highest priority***
- [ ] Embed name + description + last_seen with LaBSE; build the FAISS index.
- [ ] Add blocking (age_band × gender × time window) + Fellegi–Sunter field fusion.
- [ ] **Run the dedup eval against the 8% labels → get the Precision/Recall/F1 number.** ← the money slide.

**Phase 2 — Photos**
- [ ] Operator app: capture photo → on-device face template (InsightFace) → attach to found record.
- [ ] Cross-center viewing: on a confident match, show the found photo at the searching center.
- [ ] Face-match demo on sample/consented images.

**Phase 3 — Boards, dashboard, public view, leads & map**
- [ ] Public board page: found-person cards with "safe at Center X", minor-safety rules enforced.
- [ ] Dashboard: counters, match queue, escalation queue, leads queue.
- [ ] **Public found-persons view** (filterable, safety rules applied).
- [ ] **"I know this person" lead form + authority review queue** (with all §11.2 safeguards).
- [ ] **Map** with center pins + last-seen pins; **KML/GeoJSON export**.

**Phase 4 — Offline + sync + polish**
- [ ] Prove a center node works with internet off; sync two center nodes.
- [ ] (Optional, connected) Whisper voice intake; Claude copilot.
- [ ] Demo script + privacy one-pager.

---

## 16. Demo script (6 minutes)

1. **The gap:** show two centers with separate registers — family at B, found grandmother at A, no connection.
2. **Reunify:** file the family's report at B → engine instantly surfaces the found grandmother at A with her photo → "Is this your mother?" → reunited.
3. **Public board:** show the ghat screen — *"Found, safe at Center A (Adgaon)"* — and the **minor-safety difference** (child shown text-only).
4. **Public view + lead:** a neighbour browsing the web found-view recognizes a found elder, submits *"I'm from his village, his home district is Nalanda, he had a limp"* → it lands in the authority **Leads queue** → authorities verify and contact the neighbour.
5. **Map:** click the case → the **map pins Center A (Adgaon)** so the family knows exactly where to go; show the KML/GeoJSON opening in Google Maps.
6. **Dashboard:** live counters, hotspots, escalation queue.
7. **Proof:** *"On the provided data, Reunify auto-matched X / 10 of the known cross-center duplicate cases."*
8. **Offline:** pull the network cable — core still matches.

---

## 17. Privacy & safety summary (one place, for the judges)

- Face data stored as **encrypted templates, never shareable raw images**; cross-center sync sends templates, not photos.
- **Minors are never broadcast** on open boards or the public web view — staffed-desk only + **guardian verification before release**.
- **"I know this person" claims are leads, not reveals** — the claimant never receives the person's PII or location; **authorities initiate contact** and verify in person. Minor-related claims are handled offline with guardianship proof.
- **Consent + opt-out** for adults; **auto-deletion** on reunification; short retention windows.
- **Match suggests, human confirms** — no automated handover.
- **Minimal-PII** to any cloud service; the core runs fully offline.
- **Abuse controls** on public submissions: rate-limit, verifiable contact, full audit log.

---

## 18. Out of scope / honest limits

- Dataset is **synthetic** and has **no photos** — face matching is demoed on sample data; the *pipeline* is what's evaluated, not learned weights.
- **No explicit center coordinates** — centers are geolocated by name-matching to the coordinate data, or a small manual file; positions are approximate.
- We **don't train** any model (per the brief).
- Sync conflict resolution is simplified (last-write-wins) for the hackathon.
- Public-board/kiosk hardware and placement are assumed, not built.

---

## 19. Future (CrowdOS roadmap)

Reunify is the first CrowdOS module. The same registry + matching + display + dashboard + map pattern extends to crowd-density alerts (from CCTV), evacuation routing, and other mass gatherings (Hajj, Olympics, railways). Only the gazetteer and config change.
