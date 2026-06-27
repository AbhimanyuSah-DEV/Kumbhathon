"""
safety.py — child-safety + privacy + abuse-prevention helpers (Stream B).

Centralises the cross-cutting safety rules from the contract + community spec so
every route applies them consistently:
  - minors (age_band 0-12 / 13-17) -> display "text_only", never a photo_url
  - reporter_contact / claimant_contact is NEVER returned to other users
  - geofence: reports outside the event bounding box are flagged
  - public found-list field projection (only the contract fields leave the server)
"""
from __future__ import annotations

from typing import Optional

MINOR_BANDS = {"0-12", "13-17"}

# Event bounding box (Nashik-Trimbakeshwar), derived from the zone/chokepoint coords.
# Generous margin; used only to flag obviously off-site (spam) GPS, never to hard-block
# a legitimate report (we flag, we don't silently drop).
GEO_BBOX = {"lat_min": 19.80, "lat_max": 20.12, "lng_min": 73.50, "lng_max": 73.95}


def is_minor(age_band: Optional[str]) -> bool:
    return age_band in MINOR_BANDS


def display_mode(age_band: Optional[str]) -> str:
    return "text_only" if is_minor(age_band) else "photo"


def within_geofence(lat: Optional[float], lng: Optional[float]) -> bool:
    if lat is None or lng is None:
        return True  # no GPS -> not a geofence violation (handled elsewhere)
    b = GEO_BBOX
    return b["lat_min"] <= lat <= b["lat_max"] and b["lng_min"] <= lng <= b["lng_max"]


def public_found_item(row, photo_url: Optional[str] = None) -> dict:
    """Project a cases row into the safety-filtered /found item shape.
    Minors -> text_only + no photo_url, regardless of any stored template."""
    minor = is_minor(row["age_band"])
    import json
    return {
        "case_id": row["case_id"],
        "display": "text_only" if minor else "photo",
        "photo_url": None if minor else photo_url,
        "found_at_center": row["found_at_center"] or row["reporting_center"],
        "zone": row["geocoded_zone"],
        "lat": row["center_lat"],
        "lng": row["center_lng"],
        "time_found": row["reported_at"],
        "age_band": row["age_band"],
        "languages": json.loads(row["languages"] or "[]"),
        "is_minor": minor,
    }
