# Deploying the Reunify API (cloud endpoint for the dashboard)

This hosts the **backend** (FastAPI + SQLite + light matcher + Claude AI adjudicator)
as a public HTTPS endpoint a separate web dashboard can call.

## Deploy on Render (free, ~5 min)

1. Go to **[dashboard.render.com](https://dashboard.render.com)** → sign in with GitHub.
2. **New ▸ Blueprint** → pick the `AbhimanyuSah-DEV/Kumbhathon` repo. Render reads
   [`render.yaml`](render.yaml) automatically (Python web service, free plan).
3. When prompted, paste your **`ANTHROPIC_API_KEY`** (the only secret — it's never in git).
4. **Apply** / **Deploy**. First build takes a few minutes (installs deps + builds the
   2,500-case DB from the bundled CSVs).
5. You get a URL like **`https://reunify-api.onrender.com`** — that's the endpoint.

Verify: open `https://reunify-api.onrender.com/health` → `{"ok": true, ...}`.

> Free tier sleeps after ~15 min idle (first request then takes ~30–60 s to wake).
> The filesystem is ephemeral: the 2,500-case baseline is always present, but records
> created at runtime reset on restart/redeploy. Fine for a demo.

## What your friend points his dashboard at

Base URL = the Render URL. CORS is open (`ALLOWED_ORIGINS=*`) so a browser dashboard on
any origin can call it. Key endpoints (full list in [shared/api-contract.md](shared/api-contract.md)):

| Method & path | Purpose |
|---|---|
| `GET /health` | liveness check |
| `GET /dashboard/stats` | counters for the dashboard overview |
| `GET /found` | public list of found people (minors are text-only) |
| `POST /cases` | create a missing/found case |
| `GET /match/{case_id}` | ranked cross-center candidate matches |
| `POST /match/{case_id}/ai-verify` | Claude second-opinion: `data` + `face` verdicts |
| `GET /geo/centers` · `GET /centers/nearest?lat=&lng=` | help-centre locations |

**AI verify example** (the LLM feature):
```bash
curl -X POST https://reunify-api.onrender.com/match/KMP-2027-00001/ai-verify \
  -H "Content-Type: application/json" \
  -d '{"candidate_id":"KMP-2027-01890","consent":true}'
# -> { "data": {"verdict":"same","confidence":0.9,...},
#      "face": {"verdict":"same","confidence":0.85,...} }   (face needs enrolled photos)
```

## Security notes
- `ANTHROPIC_API_KEY` is set in Render's dashboard only — never committed.
- To restrict who can call the API later, set `ALLOWED_ORIGINS` to the dashboard's exact
  origin (comma-separated) instead of `*`.
- The admin UI's login is a demo gate only; there is no server-side auth yet. Don't put
  real personal data on this public demo instance.
