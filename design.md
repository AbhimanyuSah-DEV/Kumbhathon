# Design System — CrowdOS / Reunify

> Adapted from the Anthropic / Claude.com design language for a **life-critical public-safety reunification tool**. See [plan.md](plan.md) (product) and [implementation.md](implementation.md) (engineering). Stream C (frontend) builds against this.

---

## 0. How this adapts the Anthropic design language (read first)

We **keep the Anthropic visual DNA** — warm **cream canvas**, **coral** accent, **dark-navy** product surfaces, **serif-display + humanist-sans** pairing, and the whole token system. Reason: it's the Claude Impact Lab aesthetic, and its *warmth* is right for frightened families — far better than the cold, clinical look most emergency software ships with.

But this is an **operational emergency tool**, not a marketing site, so we make five deliberate changes (veto any of them):

| # | Change | Why |
|---|---|---|
| 1 | **Indic scripts → Noto fonts.** Serif display is Latin/brand only; all Indic text (Devanagari, Tamil, Telugu, Bengali, Kannada, Gujarati…) uses **Noto Sans / Noto Serif**. | The 10 languages don't render in Copernicus/Tiempos. Non-negotiable for our users. |
| 2 | **Accessibility raised to life-critical.** Min **44×44px** targets (the source admits its 36px is sub-WCAG), AA+ contrast, **status never by color alone** (icon + label always). | Users are elderly, distressed, non-literate, often outdoors in glare. |
| 3 | **Status is first-class; coral is NOT alarm.** Safe/found = calm teal/green, pending = amber, **red only for true error/critical escalation**, **offline = neutral grey** (offline is expected, not an error). | Operational state is the core of the product; alarmist red everywhere would terrify families. |
| 4 | **Marketing components dropped, operational ones added.** Out: pricing tiers, connector tiles, marketing callouts. In: status badge, connection pill, match-candidate card, found-person card (+ minor-safe variant), board card, lead form/review, queues, stat counters, data table, map legend, language switcher. | We're not selling; we're reuniting people. |
| 5 | **Four density modes**, not one editorial rhythm: spacious **Public**, compact **Operator**, max-contrast big-type **Board/Kiosk**, dense **Dashboard**. | A ghat board read from 10 m and an operator intake form have opposite needs. |

**Tone above all:** reassurance, not alarm. Every found person is framed **"SAFE at Center X."** Calm colors carry status; red is rare.

---

## 1. Color tokens (CSS variables)

```css
:root {
  /* Brand & accent */
  --primary:           #cc785c;  /* coral — primary CTAs only, NEVER an alarm color */
  --primary-active:    #a9583e;  /* press/hover-darker; use for better text contrast */
  --primary-disabled:  #e6dfd8;
  --accent-teal:       #5db8a6;  /* "active/connected", safe-status accent */
  --accent-amber:      #e8a55a;  /* pending highlights, category accents */

  /* Surfaces */
  --canvas:               #faf9f5;  /* default app floor — warm cream, never pure white */
  --surface-soft:         #f5f0e8;
  --surface-card:         #efe9de;
  --surface-cream-strong: #e8e0d2;
  --surface-dark:         #181715;  /* board/kiosk, map, data panels, footer */
  --surface-dark-elevated:#252320;
  --surface-dark-soft:    #1f1e1b;
  --hairline:             #e6dfd8;
  --hairline-soft:        #ebe6df;

  /* Text */
  --ink:           #141413;  /* headlines, primary text */
  --body-strong:   #252523;
  --body:          #3d3d3a;
  --muted:         #6c6a64;
  --muted-soft:    #8e8b82;
  --on-primary:    #ffffff;
  --on-dark:       #faf9f5;  /* cream-tinted white on dark */
  --on-dark-soft:  #a09d96;

  /* Semantic / STATUS (elevated to first-class — see §4.1) */
  --success:  #5db872;  /* reunited, safe */
  --warning:  #d4a017;  /* pending */
  --error:    #c64545;  /* validation error, critical escalation only */
  --info:     #5db8a6;  /* found/active (reuses teal) */
  --neutral:  #6c6a64;  /* offline, unresolved — calm, not alarming */
}
```

**Contrast guardrail:** white on coral `--primary` is ~3:1 — acceptable for **large/UI text only**. For any small or safety-critical label on coral, use `--primary-active` (darker) or dark ink. Verify every status badge at AA.

---

## 2. Typography

### 2.1 Font families (with Indic strategy)

```css
--font-display: "Tiempos Headline", "Cormorant Garamond", Georgia, serif;     /* Latin/brand only */
--font-sans:    "Inter", "Noto Sans", -apple-system, "Segoe UI", sans-serif;  /* body, UI */
--font-indic:   "Noto Sans Devanagari", "Noto Sans Tamil", "Noto Sans Telugu",
                "Noto Sans Bengali", "Noto Sans Kannada", "Noto Sans Gujarati",
                "Noto Sans", sans-serif;                                       /* all Indic text */
--font-mono:    "JetBrains Mono", "Noto Sans Mono", monospace;                /* case IDs, coords */
```

- **Serif display** (Tiempos/Cormorant Garamond, weight 400, negative tracking) → brand wordmark, landing/public section heads, **Latin only**.
- **Inter / Noto Sans** → all body, navigation, buttons, labels, and **all non-Latin text**.
- **Board/Kiosk critical text uses heavy SANS, not serif** — a 400-weight serif is hard to read at distance; `"SAFE — Center A"` and names render in Inter/Noto Sans 600–700 at large sizes (§4.3).
- **JetBrains Mono** → `KMP-2027-XXXXX` case IDs, lat/lng, code.

### 2.2 Scale

| Token | Size | Weight | Line | Tracking | Use |
|---|---|---|---|---|---|
| `display-xl` | 64 | 400 | 1.05 | -1.5 | Landing hero (serif, Latin) |
| `display-lg` | 48 | 400 | 1.1 | -1 | Public section heads (serif) |
| `display-md` | 36 | 400 | 1.15 | -0.5 | Sub-heads, board location name |
| `display-sm` | 28 | 400 | 1.2 | -0.3 | Card headlines |
| `board-hero` | 40–72 | **700** | 1.05 | -0.5 | **Board "SAFE AT CENTER X" — SANS** |
| `title-lg` | 22 | 500 | 1.3 | 0 | Panel titles (sans) |
| `title-md` | 18 | 500 | 1.4 | 0 | Card titles, intro |
| `title-sm` | 16 | 500 | 1.4 | 0 | List labels, tile titles |
| `body-md` | 16 | 400 | 1.55 | 0 | Default running text |
| `body-sm` | 14 | 400 | 1.55 | 0 | Secondary, fine print |
| `caption` | 13 | 500 | 1.4 | 0 | Captions, status labels |
| `caption-uc` | 12 | 500 | 1.4 | 1.5 | Tags, "NEW", category |
| `mono` | 14 | 400 | 1.6 | 0 | Case IDs, coordinates |
| `button` | 14 | 500 | 1.0 | 0 | Buttons |
| `nav-link` | 14 | 500 | 1.4 | 0 | Nav items |

> Display stays weight 400 (never bold) on Latin serif. The exception is `board-hero`, which is **sans 700** by design (legibility wins over editorial voice on a distance-read board).

---

## 3. Spacing, radius, elevation

- **Base 4px.** Tokens: `xxs`4 · `xs`8 · `sm`12 · `md`16 · `lg`24 · `xl`32 · `xxl`48 · `section`96.
- **Density by mode:** Public = `section`(96) between bands; **Operator/Dashboard = tighter** `lg`–`xl`(24–32) so more fits on one screen; Board = generous (huge type needs air).
- **Radius:** `xs`4 · `sm`6 · `md`8 (buttons, inputs) · `lg`12 (cards) · `xl`16 (hero/board cards) · `pill`9999 (badges) · `full` (avatars/dots).
- **Elevation = color-block first, shadow rare.** Depth comes from cream-vs-dark surface contrast + 1px `--hairline` borders. Single soft shadow `0 1px 3px rgba(20,20,19,0.08)` only on hover-elevated/floating items.

---

## 4. Product surface modes

### 4.1 Status system (the operational heart)

Every status renders as **fill color + icon + text label** — never color alone (colorblind + glare safe).

| State | Token | Icon | Label | Tone |
|---|---|---|---|---|
| Found / safe | `--info` (teal) | ✓ shield | "Safe at Center X" | calm, reassuring |
| Reunited | `--success` (green) | ✓✓ | "Reunited" | positive |
| Pending | `--warning` (amber) | ⏳ | "Pending" | gentle |
| Unresolved | `--neutral` (grey) | … | "Still searching" | calm, not red |
| Escalation / vulnerable | `--error` (red) | ! | "Priority" | rare, deliberate |

### 4.2 Connection pill (offline-first signal)
Top of every operator/dashboard screen: a small pill showing **Online** (teal dot), **Syncing** (amber dot, pulsing), or **Offline** (grey dot). **Offline is grey, never red** — it's the expected mode on Snan days. Text label beside the dot.

### 4.3 Board / Kiosk mode
For ghat/help-desk screens read from a distance, by distressed or non-literate people:
- Surface: **`--surface-dark`** (max contrast) OR high-contrast cream — choose by ambient light.
- **Huge photo** (adult, found) + `board-hero` **SANS 700** `"SAFE — Center A (Adgaon)"` + case ID in mono + age band + language chips.
- Auto-rotating carousel of found persons; auto-removes on reunification.
- **Minor variant (no photo):** see `minor-safe-card` (§5).
- Bilingual at minimum (English + local), cycling through the person's likely languages.

### 4.4 Operator mode
Compact cream surface, **large 44px+ tap targets**, one clear primary action per screen, plain language, error-tolerant. Intake form → photo capture → match panel.

### 4.5 Dashboard mode
Dense cream surface with dark data panels: stat counters, queues, data table, map. 24px rhythm.

---

## 5. Components

### Kept from the brand system
- **`top-nav`** — 56–64px cream bar; spike-mark + "Reunify" wordmark left; mode switch (Operator / Dashboard / Board) + **language switcher** + **connection pill** right.
- **`button-primary`** — coral `--primary`, white text, `md`(8) radius, **height 44px** (raised from 40), 12×20 padding. Active → `--primary-active`.
- **`button-secondary`** — cream + 1px hairline, ink text, 44px.
- **`button-secondary-on-dark`** — `--surface-dark-elevated` bg on dark surfaces.
- **`button-icon-circular`** — **44×44** (raised from 36 for WCAG), cream + hairline.
- **`text-link`** — inline coral links.
- **`text-input`** / **`text-input-focused`** — cream, hairline, `md` radius, **height 44px**; focus → coral border + 3px coral@15% ring. Pydantic-validated server-side.
- **`badge-pill`** (category) / **`badge-coral`** ("NEW"/"PRIORITY") / **`language-chip`** (which languages a person speaks).
- **`footer`** — slim dark footer; spike-mark + "CrowdOS"; partners (Kumbhathon, Govt. of Maharashtra). Never inverts.

### New — operational
- **`status-badge`** — §4.1; fill + icon + label; `pill` radius; AA-verified.
- **`connection-pill`** — §4.2.
- **`stat-counter-card`** — dashboard tile: big number (`display-sm`) + label + delta. Cream, hairline, `lg` radius, `xl` padding.
- **`match-candidate-card`** — the *"Is this your mother?"* panel. Found person's **photo** (large), **match score**, **"why" chips** (matching fields: name·age·last-seen·language), and **Confirm / Not a match** buttons. The match *suggests*; a human confirms. Cream or dark.
- **`found-person-card`** — public found-view + board. Photo, `status-badge` "Safe at Center X", time found, case ID (mono), age band, language chips, **"I might know this person"** button (→ `lead-form`). Honors `display:"photo"` from the API.
- **`minor-safe-card`** — **no photo, no face.** Distinct styling (icon, soft surface): *"A child is safe at Center X — please ask at the help desk."* + age band + case ID. Honors `display:"text_only"`. Release only via guardian verification.
- **`lead-form`** — public "I know this person": relationship, contact, evidence fields (home district, marks, clothing, family names). Plain-language helper text. Submits a **lead**, returns no PII.
- **`lead-review-card`** — authority queue item: claim details + the record side-by-side, evidence checklist, Verify / Reject, "Contact claimant" action.
- **`queue-list-item`** — match queue / leads queue / escalation queue row: avatar-or-icon, summary, `status-badge`, timestamp, action. Escalation queue surfaces vulnerable cases first.
- **`data-table`** — dashboard records table: sortable, status-badged rows, zebra via `--surface-soft`, sticky header. Horizontal scroll on mobile (never wrap critical columns).
- **`map-panel`** + **`map-pin`** + **`map-legend`** — Leaflet on `--surface-dark`. Center pins (coral), hotspot pins (amber), last-seen pins (neutral). Legend always visible. "Safe here — Center A" callout on pin click. KML/GeoJSON export button.
- **`photo-capture-control`** — operator camera tile: capture → preview → confirm. Shows "stored securely, used only to reunite" microcopy. Produces a template; raw image stays encrypted/local.
- **`escalation-flag`** — small red `!` chip on vulnerable cases (no name + very young/old + no phone + non-local language).
- **`intake-form`** — operator: large fields, voice-input button (Whisper), language auto-detect, optional-field tolerance (no red errors for blank name/phone — they're expected).

---

## 6. Accessibility (life-critical — elevated above source)

- **Touch targets ≥ 44×44px** everywhere (source's 36px is rejected).
- **Contrast:** AA minimum for all text; **AAA / large-type for Board mode**. Re-check white-on-coral; prefer `--primary-active`.
- **Status never by color alone** — always icon + text label.
- **Scripts:** all 10 languages are **left-to-right** (Hindi, Bengali, Kannada, Maithili, Gujarati, Telugu, Bhojpuri, Awadhi, Tamil, Marathi) — **no RTL needed**. Ensure Noto fonts load before render to avoid tofu (□□□) boxes.
- **Plain language + icons** for non-literate users; never icon-only for critical actions (icon + label).
- **Voice input** (Whisper) as a first-class intake path, not an afterthought.
- **Glare/outdoor:** Board mode favors maximum contrast; avoid mid-tone text on mid-tone fills.
- **Distress UX:** one obvious primary action per operator screen; reassuring copy ("safe", "we'll help you find them").

---

## 7. Tone & microcopy

- Lead with **safety and hope**: "Found — safe at Center A", "We're helping reunite families."
- Never alarmist. Red is rare and reserved. Offline says "Working offline — will sync when connected", not an error.
- Respect dignity: found people are "guests being cared for", not "items". No mugshot framing on photos.

---

## 8. Do's & Don'ts

**Do**
- Anchor on the cream canvas; reserve coral for primary CTAs only.
- Serif display for Latin brand/section heads; **Noto Sans for all Indic and all Board-critical text**.
- Always pair status color with an icon **and** a text label.
- Use 44px+ targets; verify AA contrast on every status badge.
- Show real product chrome (the map, the match panel) on dark surfaces.
- Frame every found person as **SAFE**.

**Don't**
- Don't use coral as an alarm/error color, or paint red everywhere.
- Don't show a **minor's photo** on public boards or the public web view.
- Don't render Indic text in the serif display font (tofu boxes / wrong shaping).
- Don't convey status by color alone, or shrink targets below 44px.
- Don't make "offline" look like a failure — it's the expected mode.
- Don't carry over pricing tiers, connector tiles, or marketing callouts — they have no place here.

---

## 9. Reconciliation with implementation.md (so Stream C can build)

| API contract field | Design component |
|---|---|
| `GET /found` → `display:"photo"` | `found-person-card` (with photo) |
| `GET /found` → `display:"text_only"` (minor) | `minor-safe-card` (no photo) |
| record `status` | `status-badge` (§4.1) |
| `GET /match/{id}` → candidates | `match-candidate-card` |
| `POST /leads` | `lead-form`; queue → `lead-review-card` |
| `GET /dashboard/stats` | `stat-counter-card` × N |
| `GET /geo/centers` + `/export/kml` | `map-panel` / `map-legend` / export button |
| online/syncing/offline state | `connection-pill` (§4.2) |
| 10 languages | `language-switcher` + `language-chip` |

Tokens ship as the `:root` CSS block in §1 + a Tailwind/theme config; components in §5 are the Stream C build list.

---

## 10. Known gaps

- **Licensed fonts** (Copernicus/StyreneB) → substitutes: Tiempos Headline / Cormorant Garamond (serif), Inter (sans), **Noto** (Indic). Confirm Noto subsets are bundled for offline use.
- **Animations/transitions** out of scope (board carousel timing, match reveal).
- **Spike-mark glyph** = logo asset (inline SVG), not a token.
- Error/success form states beyond `text-input-focused` to be finalized during the intake-form build.
- Exact Board hardware (screen size/orientation) assumed; layouts use fluid type so they adapt.
