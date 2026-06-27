# Stream A — Matching engine (owner: ML agent)

You own **`ml/`** only. Build the cross-center matcher — **pre-trained + calibrated, never trained from scratch** (implementation.md §0).

**Build:** `embeddings.py` (LaBSE encode) → `index.py` (FAISS + blocking on age_band × gender × ±48h) → `linkage.py` (Fellegi–Sunter, down-weight missing fields) → `geocode.py` (gazetteer: 20 last-seen names + 10 centers → zone/lat/lng; fill `cases.center_lat/lng`, `centers.lat/lng`) → `match.py` → `eval.py`.

**Inputs:** `registry.db` (schema in `shared/schema.sql`). **Output to B:** the `match(case_id)` shape in `shared/api-contract.md`.

**Definition of done:** `python -m ml.eval` prints **Precision / Recall / F1 + Recall@3** using the ~202 `is_duplicate_report=1` rows as positives. ← the headline number. `match()` < 300ms.

Do NOT touch `backend/` or `frontend/`.
