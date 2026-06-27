"""
match.py — public matcher. Combines blocking (index.py) + text cosine (embeddings.py)
+ clue fusion (linkage.py) into ranked candidates.

Public API (used by backend Stream B):
    match(case_id, top_k=5)        -> contract shape for GET /match/{case_id}
    match_record(rec, top_k=5)     -> same, for an ad-hoc record (community reports)
                                      not yet in the registry
    rank_for_index(idx, qi, ...)   -> [(cand_index, score, why)]  (used by eval.py)

Default decision threshold lives in ml/threshold.txt (written by `python -m ml.eval`,
which CALIBRATES the threshold — not the weights). Falls back to DEFAULT_THRESHOLD.
"""
from __future__ import annotations

from pathlib import Path
from typing import Optional

from .index import get_index, MatchIndex
from .linkage import score_pair

ROOT = Path(__file__).resolve().parent.parent
_THRESH_FILE = ROOT / "ml" / "threshold.txt"
DEFAULT_THRESHOLD = 0.55


def load_threshold() -> float:
    try:
        return float(_THRESH_FILE.read_text().strip())
    except Exception:
        return DEFAULT_THRESHOLD


def rank_for_index(idx: MatchIndex, qi: int, top_k: int = 5,
                   window_h: float = 48.0, restrict_type: Optional[str] = None):
    """Rank candidates for the record at corpus position `qi`.
    Returns a list of (candidate_index, score, why[]) sorted by score desc."""
    q = idx.records[qi]
    cand = idx.block_candidates(qi, window_h=window_h)
    if restrict_type:
        cand = [j for j in cand if idx.records[j].get("type") == restrict_type]
    if not cand:
        return []
    cos = idx.cosines(qi, cand)
    scored = []
    for j, c in zip(cand, cos):
        s, why = score_pair(q, idx.records[j], float(c))
        scored.append((j, s, why))
    scored.sort(key=lambda t: t[1], reverse=True)
    return scored[:top_k]


def _candidate_payload(idx: MatchIndex, j: int, score: float, why: list[str]) -> dict:
    r = idx.records[j]
    # photo_url only for adults; minors are text_only per safety rules
    photo_url = None  # dataset has no stored found photos; backend fills when a template exists
    return {
        "case_id": r["case_id"],
        "score": round(float(score), 4),
        "found_at_center": r.get("found_at_center") or r.get("reporting_center"),
        "photo_url": photo_url,
        "why": why,
    }


def match(case_id: str, top_k: int = 5) -> dict:
    """Contract shape for GET /match/{case_id}."""
    idx = get_index()
    qi = idx.by_id.get(case_id)
    if qi is None:
        return {"case_id": case_id, "candidates": []}
    ranked = rank_for_index(idx, qi, top_k=top_k)
    thr = load_threshold()
    cands = [_candidate_payload(idx, j, s, why) for j, s, why in ranked if s >= thr * 0.6]
    # keep the top few even if below the soft floor so the operator always sees leads
    if not cands and ranked:
        cands = [_candidate_payload(idx, j, s, why) for j, s, why in ranked[:3]]
    return {"case_id": case_id, "candidates": cands, "method": idx.backend}


def match_record(rec: dict, top_k: int = 5) -> dict:
    """Match an ad-hoc record (e.g. a fresh community report) not in the registry.

    We temporarily append it to a fresh index view by reusing the corpus: we encode
    the record, block against existing buckets, and score. To stay simple and correct
    we rebuild a lightweight comparison using the existing index's vectors + the new
    record's own vector.
    """
    idx = get_index()
    qv = idx.cv.encode_one(rec)
    # candidate block: same age_band x gender, within 48h
    from .linkage import _parse_dt
    qdt = _parse_dt(rec.get("reported_at"))
    cand = []
    for j in idx._blocks.get((rec.get("age_band"), rec.get("gender")), ()):
        jdt = idx._dt[j]
        if qdt is not None and jdt is not None:
            if abs((qdt - jdt).total_seconds()) / 3600.0 > 48.0:
                continue
        cand.append(j)
    if not cand:
        return {"case_id": rec.get("case_id"), "candidates": [], "method": idx.backend}
    cos = idx.cv.matrix[cand] @ qv
    scored = []
    for j, c in zip(cand, cos):
        s, why = score_pair(rec, idx.records[j], float(c))
        scored.append((j, s, why))
    scored.sort(key=lambda t: t[1], reverse=True)
    thr = load_threshold()
    cands = [_candidate_payload(idx, j, s, why) for j, s, why in scored[:top_k] if s >= thr * 0.6]
    if not cands:
        cands = [_candidate_payload(idx, j, s, why) for j, s, why in scored[:3]]
    return {"case_id": rec.get("case_id"), "candidates": cands, "method": idx.backend}
