# Stream B — Backend, registry, face, sync (owner: backend agent)

You own **`backend/`** only. `main.py` is a Phase 0 stub — extend it; don't rewrite the contract.

**Build:** `db.py` (use `shared/schema.sql`) · all routes in `shared/api-contract.md` · `face.py` (InsightFace → **template only**; raw image encrypted + local + auto-purge; never sync raw images) · `sync.py` (center↔center, last-write-wins) · safety logic (`/found` → `text_only` for minors; `/leads` returns no PII).

**Inputs:** `registry.db`. **Calls:** `ml/` (Stream A) for `/match`. **Serves:** Stream C.

**Definition of done:** every endpoint returns contract-shaped JSON (stubbed match OK until A lands). Pydantic-validated bodies; no stack traces in responses; secrets from env only.

Do NOT touch `ml/` or `frontend/`.
