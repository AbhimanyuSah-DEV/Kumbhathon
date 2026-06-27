# Stream C — Frontend (owner: frontend agent)

You own **`frontend/`** only. React + Vite + Tailwind + Leaflet. Code against `shared/api-contract.md` (use `backend/main.py` as a live stub server). Tokens are seeded in `src/tokens.css`; full system in [design.md](../design.md).

**Build the four modes (design.md §4) and their routes:**
- `/operator` — intake (any language, voice via Whisper later) + photo capture + `match-candidate-card` ("Is this your mother?").
- `/dashboard` — `stat-counter-card`s, match queue, leads queue, escalation queue, `data-table`.
- `/found-public` — public found-view: `found-person-card` / **`minor-safe-card`** (text-only, no face), filters, "I might know this person" → `lead-form`.
- `/board-kiosk` — full-screen, big SANS type, high contrast, "SAFE — Center X", auto-rotate.
- `/map` — Leaflet from `/geo/centers`, center + hotspot pins, legend, KML link.

**Hard rules (design.md §6):** 44px+ targets, AA contrast, status = icon + label (never color alone), Noto fonts for Indic, minors never shown as a photo publicly, offline = neutral grey (not red). PWA shell so an operator device works offline.

Do NOT touch `ml/` or `backend/`.
