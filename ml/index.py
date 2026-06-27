"""
index.py — blocking + vector candidate retrieval + haversine nearest-center.

Blocking (keeps matching real-time at scale): a query case only compares against
candidates in the SAME  age_band x gender  bucket whose `reported_at` is within
+/-48h. This is the §4 blocking key. Within a block we rank by text-vector cosine
(FAISS inner-product if faiss is importable, else a numpy dot product — identical
results, the index is just a speed-up).

Also exposes `nearest_center(lat,lng)` (haversine over the geocoded centers) for the
community add-on's GET /centers/nearest.
"""
from __future__ import annotations

import math
import sqlite3
from functools import lru_cache
from pathlib import Path
from typing import Optional

import numpy as np

from .embeddings import build_corpus_vectors, active_backend, CorpusVectors
from .linkage import _parse_dt

ROOT = Path(__file__).resolve().parent.parent
DB_PATH = ROOT / "registry.db"

# columns the matcher needs (kept narrow — no face_template/embedding blobs)
_COLS = ("case_id", "type", "status", "name", "gender", "age_band", "language",
         "state", "district", "last_seen_location", "physical_description",
         "reporting_center", "found_at_center", "reported_at", "is_minor",
         "is_duplicate_report")


def _con() -> sqlite3.Connection:
    c = sqlite3.connect(DB_PATH)
    c.row_factory = sqlite3.Row
    return c


class MatchIndex:
    """In-memory corpus + vectors + blocking maps. Built once, reused per query."""

    def __init__(self, records: list[dict]):
        self.records = records
        self.by_id = {r["case_id"]: i for i, r in enumerate(records)}
        self.cv: CorpusVectors = build_corpus_vectors(records)
        self.backend = self.cv.backend
        self._dt = [_parse_dt(r.get("reported_at")) for r in records]
        # blocking buckets: (age_band, gender) -> list[row index]
        self._blocks: dict[tuple, list[int]] = {}
        for i, r in enumerate(records):
            self._blocks.setdefault((r.get("age_band"), r.get("gender")), []).append(i)
        self._faiss = None
        self._try_faiss()

    def _try_faiss(self):
        if active_backend() != "labse":
            return  # FAISS only pays off for dense LaBSE vecs; tfidf uses numpy
        try:
            import faiss
            idx = faiss.IndexFlatIP(self.cv.matrix.shape[1])
            idx.add(self.cv.matrix)
            self._faiss = idx
        except Exception:
            self._faiss = None

    def block_candidates(self, qi: int, window_h: float = 48.0) -> list[int]:
        """Indices in the same age_band x gender bucket within +/- window_h hours."""
        q = self.records[qi]
        qdt = self._dt[qi]
        out = []
        for j in self._blocks.get((q.get("age_band"), q.get("gender")), ()):
            if j == qi:
                continue
            if qdt is not None and self._dt[j] is not None:
                if abs((qdt - self._dt[j]).total_seconds()) / 3600.0 > window_h:
                    continue
            out.append(j)
        return out

    def cosines(self, qi: int, cand: list[int]) -> np.ndarray:
        """Cosine of query vs each candidate (vectors are L2-normalised => dot)."""
        if not cand:
            return np.zeros(0, dtype="float32")
        qv = self.cv.matrix[qi]
        return self.cv.matrix[cand] @ qv

    def block_candidates_for(self, rec: dict, window_h: float = 48.0,
                             exclude_ids: tuple = ()) -> list[int]:
        """Block indices for an EXTERNAL record (not in the corpus)."""
        from .linkage import _parse_dt
        qdt = _parse_dt(rec.get("reported_at"))
        out = []
        for j in self._blocks.get((rec.get("age_band"), rec.get("gender")), ()):
            if self.records[j]["case_id"] in exclude_ids:
                continue
            if qdt is not None and self._dt[j] is not None:
                if abs((qdt - self._dt[j]).total_seconds()) / 3600.0 > window_h:
                    continue
            out.append(j)
        return out

    def rank_external(self, rec: dict, top_k: int = 5, window_h: float = 48.0,
                      exclude_ids: tuple = ()):
        """Rank corpus candidates for an EXTERNAL record. Returns [(idx, score, why)]."""
        from .linkage import score_pair
        cand = self.block_candidates_for(rec, window_h, exclude_ids)
        if not cand:
            return []
        qv = self.cv.encode_one(rec)
        cos = self.cv.matrix[cand] @ qv
        scored = [(j, *score_pair(rec, self.records[j], float(c)))
                  for j, c in zip(cand, cos)]
        scored.sort(key=lambda t: t[1], reverse=True)
        return scored[:top_k]


@lru_cache(maxsize=1)
def get_index() -> MatchIndex:
    """Load all cases once and build the index (cached for the process)."""
    with _con() as con:
        rows = [dict(r) for r in con.execute(
            f"SELECT {','.join(_COLS)} FROM cases")]
    return MatchIndex(rows)


# ── haversine nearest-center (community add-on) ─────────────────────────────────
def _haversine_m(lat1, lng1, lat2, lng2) -> float:
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    a = (math.sin(math.radians(lat2 - lat1) / 2) ** 2
         + math.cos(p1) * math.cos(p2) * math.sin(math.radians(lng2 - lng1) / 2) ** 2)
    return 2 * r * math.asin(math.sqrt(a))


def _bearing(lat1, lng1, lat2, lng2) -> str:
    dlng = math.radians(lng2 - lng1)
    y = math.sin(dlng) * math.cos(math.radians(lat2))
    x = (math.cos(math.radians(lat1)) * math.sin(math.radians(lat2))
         - math.sin(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.cos(dlng))
    deg = (math.degrees(math.atan2(y, x)) + 360) % 360
    dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"]
    return dirs[round(deg / 45) % 8]


def nearest_center(lat: float, lng: float) -> Optional[dict]:
    """Nearest geocoded center to a point. Returns name/lat/lng/distance_m/zone/route_hint."""
    with _con() as con:
        centers = con.execute(
            "SELECT center_name, lat, lng FROM centers WHERE lat IS NOT NULL").fetchall()
        if not centers:
            return None
        best, bestd = None, float("inf")
        for c in centers:
            d = _haversine_m(lat, lng, c["lat"], c["lng"])
            if d < bestd:
                best, bestd = c, d
        # nearest zone for context
        zone, zd = None, float("inf")
        for z in con.execute("SELECT zone_name, centroid_lat, centroid_lng FROM zones "
                             "WHERE centroid_lat IS NOT NULL"):
            d = _haversine_m(lat, lng, z["centroid_lat"], z["centroid_lng"])
            if d < zd:
                zone, zd = z["zone_name"], d
    direction = _bearing(lat, lng, best["lat"], best["lng"])
    return {
        "name": best["center_name"], "lat": best["lat"], "lng": best["lng"],
        "distance_m": round(bestd), "zone": zone,
        "route_hint": f"{round(bestd)} m {direction}",
    }
