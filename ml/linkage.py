"""
linkage.py — fuse a text-similarity score with structured field agreement into a
single match score in [0,1], plus the list of agreeing fields ("why").

This is a light, hand-rolled Fellegi-Sunter-style scorer (the brief allows a small
hand-rolled scorer in place of `splink`). Each field contributes a positive weight
when it AGREES and zero when EITHER side is missing — missing fields are skipped,
never penalised (handles the 15% no-name / 20% no-mobile rows). Rare agreements
(name, free-text description, exact last-seen) weigh more than common ones.

We DO NOT learn these weights from the labels (that would be training). They are
fixed priors; `eval.py` only calibrates the final decision THRESHOLD, which is
allowed ("calibrate thresholds, not weights" — implementation.md §0).

score = sigmoid( w_text * text_cos_centered + sum(field agreement weights) )
returned alongside `why` = the agreeing structured fields.
"""
from __future__ import annotations

import math
from datetime import datetime
from typing import Optional

from rapidfuzz import fuzz

# ── fixed weights (priors, NOT trained) ─────────────────────────────────────────
W_TEXT = 3.2          # weight on (centered) text-embedding cosine
TEXT_CENTER = 0.45    # cosine above this pushes positive, below pushes negative

# structured field agreement weights (log-odds-ish). Rare/identifying => higher.
W = {
    "name": 2.6,            # fuzzy name agreement (only when both present)
    "last_seen": 1.4,       # same last-seen place
    "description": 1.6,     # fuzzy physical-description agreement
    "language": 0.9,
    "district": 1.1,
    "state": 0.5,
    "gender": 0.4,          # (blocking already fixes this, small residual)
    "age_band": 0.5,        # (blocking already fixes this, small residual)
    "time": 0.8,            # reported within a tight window
}
BIAS = -2.4               # base log-odds so unrelated pairs score low

NAME_FUZZ_OK = 86         # rapidfuzz token_sort_ratio threshold for "same name"
DESC_FUZZ_OK = 82


def _sigmoid(x: float) -> float:
    return 1.0 / (1.0 + math.exp(-x))


def _parse_dt(s: Optional[str]) -> Optional[datetime]:
    if not s:
        return None
    for fmt in ("%Y-%m-%d %H:%M", "%Y-%m-%d %H:%M:%S", "%Y-%m-%dT%H:%M:%S"):
        try:
            return datetime.strptime(s, fmt)
        except ValueError:
            continue
    return None


def hours_apart(a: dict, b: dict) -> Optional[float]:
    da, db = _parse_dt(a.get("reported_at")), _parse_dt(b.get("reported_at"))
    if da is None or db is None:
        return None
    return abs((da - db).total_seconds()) / 3600.0


def score_pair(a: dict, b: dict, text_cos: float) -> tuple[float, list[str]]:
    """Return (score in [0,1], why[]) for candidate pair (query a, candidate b)."""
    why: list[str] = []
    logit = BIAS + W_TEXT * (text_cos - TEXT_CENTER)

    # name (only when BOTH present)
    na, nb = a.get("name"), b.get("name")
    if na and nb:
        if fuzz.token_sort_ratio(na, nb) >= NAME_FUZZ_OK:
            logit += W["name"]
            why.append("name")

    # physical description (free text, both present)
    pa, pb = a.get("physical_description"), b.get("physical_description")
    if pa and pb and fuzz.token_set_ratio(pa, pb) >= DESC_FUZZ_OK:
        logit += W["description"]
        why.append("description")

    # exact-ish categorical agreements (only when both present)
    for field, key in (("last_seen_location", "last_seen"), ("language", "language"),
                        ("district", "district"), ("state", "state"),
                        ("gender", "gender"), ("age_band", "age_band")):
        va, vb = a.get(field), b.get(field)
        if va and vb and str(va).strip().lower() == str(vb).strip().lower():
            logit += W[key]
            why.append(key)

    # time proximity (re-reports of the same person cluster in time)
    h = hours_apart(a, b)
    if h is not None and h <= 48:
        # full weight at 0h, decaying to ~0 at 48h
        logit += W["time"] * (1.0 - h / 48.0)
        why.append("time")

    return _sigmoid(logit), why
