# CrowdOS / Reunify

Cross-center missing-person reunification for the Nashik–Trimbakeshwar Simhastha Kumbh Mela 2027.
Built for Claude Impact Lab, Mumbai 2026.

## Docs
- [plan.md](plan.md) — product & features (what / why)
- [implementation.md](implementation.md) — engineering & multi-agent build (how)
- [design.md](design.md) — design system (look & feel)
- [shared/api-contract.md](shared/api-contract.md) — the frozen integration seam
- [shared/schema.sql](shared/schema.sql) — the frozen DB schema

## Status: Phase 0 complete (scaffold + data + contract)
Phase 1 (parallel build) is **not started** yet.

## Run Phase 0 (no install needed — stdlib only)
```bash
python scripts/load_data.py     # CSVs -> registry.db
```

## Repo layout
```
ml/         Stream A — matching engine (pre-trained + calibrated)
backend/    Stream B — API, registry, face templates, sync   (stub: backend/main.py)
frontend/   Stream C — operator app, dashboard, public view, board, map
shared/     api-contract.md + schema.sql (frozen seam)
scripts/    load_data.py
data ref ->  claude-impact-labs-data/claude-impact-lab-mumbai-2026/data
```

## Build model
**Phase 0 (done):** scaffold, load data, freeze contract.
**Phase 1 (next):** 3 agents build `ml/`, `backend/`, `frontend/` in parallel against the contract — disjoint folders, no conflicts.
**Phase 2:** integrate + run the matcher eval (headline metric) + privacy pass.

## Principles (from the brief)
Pre-trained models only (no training) · offline-first core · don't assume a smartphone · privacy & child-safety by design.

## Security
Secrets via `.env` (gitignored) — never hardcoded. Face data = encrypted templates, never raw images. Minors never shown publicly as photos. Leads are leads, not reveals.
