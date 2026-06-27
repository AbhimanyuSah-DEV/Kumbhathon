"""
Stream A — matching engine service surface.

The backend (Stream B) imports `ml.match.match` / `ml.match.match_record` and
`ml.index.nearest_center` directly (in-process, offline). This module additionally
exposes the matcher as a small standalone FastAPI sub-app for debugging or for
running Stream A as its own process.

Run standalone:  uvicorn ml.service:app --port 8100
"""
from __future__ import annotations

from fastapi import FastAPI

from .match import match as _match
from .index import nearest_center as _nearest

app = FastAPI(title="CrowdOS Matching Engine (Stream A)", version="1.0.0")


@app.get("/match/{case_id}")
def match_endpoint(case_id: str, top_k: int = 5):
    """Ranked candidate matches for a case (contract shape)."""
    return _match(case_id, top_k=top_k)


@app.get("/centers/nearest")
def centers_nearest(lat: float, lng: float):
    """Haversine nearest reporting center to a point."""
    nc = _nearest(lat, lng)
    return nc or {"error": "no centers available"}
