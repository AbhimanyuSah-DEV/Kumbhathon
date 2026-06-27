"""
synth_pairs.py — build a CONTROLLED retrieval benchmark with planted cross-center
re-reports, used by eval.py as the rigorous headline metric.

WHY: the dataset's `is_duplicate_report` flag is a per-row label with NO linked
"original" record (verified: no attribute combination recovers a unique twin — the
fields were drawn independently from small pools). So that label alone cannot grade a
retrieval matcher. To honestly measure the product capability the brief cares about —
"the SAME person re-reported at a DIFFERENT center gets matched" — we plant realistic
duplicates of genuine records and check the matcher links each back to its source.

This is standard practice for record-linkage validation when gold pairs are absent.
It is NOT training: nothing is fit; we only generate eval pairs and measure ranking.

A planted duplicate of a source record keeps the same person identity but adds the
real-world noise a second reporter introduces:
  - name: transliteration / typo noise (or dropped, ~15% of real rows have no name)
  - reporting_center: changed to a DIFFERENT center (the cross-center case)
  - reported_at: shifted by a few hours (within the 48h blocking window)
  - last_seen_location / language: occasionally varied or dropped
  - physical_description: lightly reworded
age_band + gender are kept (stable, and they define the blocking bucket).
"""
from __future__ import annotations

import random
from datetime import datetime, timedelta
from typing import Optional

CENTERS = [
    "Adgaon Kho-Ya-Paya", "Rajur Bahula Center", "Panchavati Center",
    "Ramkund Kho-Ya-Paya Kendra", "Bharat Bharati Control Room",
    "Trimbakeshwar Kho-Ya-Paya Kendra", "Central Control Room",
    "Nashik Road Center", "Sadhugram Lost Found", "Police Main Control Room",
]


def _typo(name: str, rng: random.Random) -> str:
    """Introduce light transliteration/typo noise into a name."""
    if not name:
        return name
    swaps = {"aa": "a", "a": "aa", "ee": "i", "i": "ee", "v": "w", "w": "v",
             "sh": "s", "u": "oo", "th": "t"}
    s = name
    # apply one or two random phonetic swaps
    keys = [k for k in swaps if k in s.lower()]
    rng.shuffle(keys)
    for k in keys[: rng.randint(0, 2)]:
        idx = s.lower().find(k)
        if idx >= 0:
            s = s[:idx] + swaps[k] + s[idx + len(k):]
    # occasional dropped last char
    if rng.random() < 0.2 and len(s) > 4:
        s = s[:-1]
    return s


def _parse_dt(s: Optional[str]) -> Optional[datetime]:
    if not s:
        return None
    for fmt in ("%Y-%m-%d %H:%M", "%Y-%m-%d %H:%M:%S"):
        try:
            return datetime.strptime(s, fmt)
        except ValueError:
            continue
    return None


def make_duplicate(src: dict, rng: random.Random) -> dict:
    """Return a noisy cross-center re-report of `src` (same person)."""
    d = dict(src)
    d["case_id"] = f"SYN-{src['case_id']}"
    d["is_synth_dup_of"] = src["case_id"]

    # name: 70% noisy-kept, 15% dropped, 15% exact
    if src.get("name"):
        roll = rng.random()
        if roll < 0.15:
            d["name"] = None
        elif roll < 0.85:
            d["name"] = _typo(src["name"], rng)
    # center: force a DIFFERENT center (the cross-center scenario)
    others = [c for c in CENTERS if c != src.get("reporting_center")]
    d["reporting_center"] = rng.choice(others) if others else src.get("reporting_center")
    d["found_at_center"] = None
    # time: shift within +/- 36h (stays inside the 48h block)
    base = _parse_dt(src.get("reported_at")) or datetime(2027, 7, 20, 12, 0)
    shifted = base + timedelta(hours=rng.uniform(-36, 36))
    d["reported_at"] = shifted.strftime("%Y-%m-%d %H:%M")
    # last_seen: 25% changed to a nearby-ish other place, else kept
    if src.get("last_seen_location") and rng.random() < 0.25:
        d["last_seen_location"] = None
    # description: a second reporter rewords the same clothes ~half the time, so the
    # matcher can't rely on a verbatim string and must fuse multiple clues.
    if src.get("physical_description") and rng.random() < 0.5:
        d["physical_description"] = _reword(src["physical_description"], rng)
    # language: 10% dropped
    if src.get("language") and rng.random() < 0.10:
        d["language"] = None
    return d


def _reword(desc: str, rng: random.Random) -> str:
    """Light paraphrase a second reporter might give (sub-word overlap stays, exact
    string match breaks)."""
    repl = {"old man": "elderly man", "old woman": "elderly woman",
            "saffron": "orange", "kurta": "tunic", "white saree": "pale saree",
            "wearing": "in", "about": "around", "boy": "young boy",
            "child girl": "little girl", "hearing aid": "hearing device"}
    s = desc
    for a, c in repl.items():
        if a in s.lower() and rng.random() < 0.7:
            i = s.lower().find(a)
            s = s[:i] + c + s[i + len(a):]
    return s


def build_benchmark(records: list[dict], n_pairs: int = 200, seed: int = 13):
    """Pick `n_pairs` genuine, NON-duplicate, well-formed source records and plant a
    noisy re-report for each. Returns (planted[list[dict]], truth{syn_id: src_id})."""
    rng = random.Random(seed)
    # eligible sources: not already a labelled duplicate, has age+gender (blockable),
    # and has at least a name or a description so there's something to match on.
    elig = [r for r in records
            if not r.get("is_duplicate_report")
            and r.get("age_band") and r.get("gender")
            and (r.get("name") or r.get("physical_description"))]
    rng.shuffle(elig)
    chosen = elig[:n_pairs]
    planted, truth = [], {}
    for src in chosen:
        dup = make_duplicate(src, rng)
        planted.append(dup)
        truth[dup["case_id"]] = src["case_id"]
    return planted, truth
