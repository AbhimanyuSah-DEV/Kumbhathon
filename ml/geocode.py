"""
geocode.py — gazetteer for last_seen_location names + the 10 reporting centers.

Strategy (pre-built lookup, no model, fully offline):
  1. A small MANUAL gazetteer maps each of the 20 distinct `last_seen_location`
     names and 10 centers to a chokepoint / police-station / zone name we DO have
     coordinates for (the CSVs give coords for chokepoints, police, zones — but the
     `cases` table only stores free-text place names).
  2. We resolve those reference names -> (lat, lng) from the live DB tables
     (chokepoints, police_stations, zones), so coordinates always come from data,
     never hardcoded magic numbers.
  3. Each resolved point is snapped to its nearest zone centroid -> {zone, lat, lng}.

Anything we genuinely cannot place is reported by `geocode_report()` (see __main__)
so the gap is documented rather than silently wrong.

Public API:
  geocode(name) -> {"zone": str|None, "lat": float|None, "lng": float|None}
  backfill_db(con) -> fills cases.geocoded_zone / last_seen_lat/lng / center_lat/lng
                      and centers.lat/lng.  Returns a small summary dict.
"""
from __future__ import annotations

import math
import sqlite3
from functools import lru_cache
from pathlib import Path
from typing import Optional

ROOT = Path(__file__).resolve().parent.parent
DB_PATH = ROOT / "registry.db"

# ── Manual gazetteer ─────────────────────────────────────────────────────────
# Maps a place/center name (as it appears in the cases table) to a reference
# location name that exists in chokepoints / police_stations / zones tables.
# Kept deliberately small and auditable. Values are reference names, NOT coords.
#
# Reference table is chokepoints (c:) unless prefixed p: (police) or z: (zone).
_GAZETTEER: dict[str, str] = {
    # ── 10 reporting centers ────────────────────────────────────────────────
    "Adgaon Kho-Ya-Paya":               "c:Adgaon outer parking",
    "Rajur Bahula Center":              "c:Rajur Bahula",
    "Panchavati Center":                "c:Panchavati / Ramkund access zone",
    "Ramkund Kho-Ya-Paya Kendra":       "c:Ramkund",
    "Bharat Bharati Control Room":      "p:Mhasrul Police station",      # Bharat Bharati is in Mhasrul belt
    "Trimbakeshwar Kho-Ya-Paya Kendra": "c:Trimbak Road exit / Nashik-Trimbak Road",
    "Central Control Room":             "p:Sarkarwada Police station",   # central Nashik (Sarkarwada)
    "Nashik Road Center":               "c:Nashik Road Railway Station",
    "Sadhugram Lost Found":             "c:Tapovan-Sadhugram approx",    # resolved via fallback below
    "Police Main Control Room":         "p:Panchavati Police station",

    # ── 20 distinct last_seen_location values ────────────────────────────────
    "Madsangvi Transit":        "c:Madsangavi",
    "Sadhugram Gate 2":         "c:Tapovan-Sadhugram approx",
    "Sadhugram Gate 1":         "c:Tapovan-Sadhugram approx",
    "Ramkund Ghat":             "c:Ramkund",
    "Nashik Road Station":      "c:Nashik Road Railway Station",
    "Trimbak Road":             "c:Trimbak Road exit / Nashik-Trimbak Road",
    "Gauri Patangan":           "c:Panchavati / Ramkund access zone",   # Gauri Patangan adjoins Ramkund/Panchavati
    "Dasak Ghat":               "c:Nashik Road Railway Station",        # Dasak is the Nashik-Road riverside belt
    "Adgaon Parking":           "c:Adgaon outer parking",
    "Nandur Ghat":              "c:Amrutdham",                          # Nandur/Nandurnaka belt (NE of Godavari)
    "Laxmi Narayan Ghat":       "c:Lakshmi Narayan Trust Hanuman Nagar",
    "Takli Sangam":             "c:Dahipul",                            # Takli–Godavari sangam near old-city ghats
    "Bus Stand Nashik":         "c:CBS / Central Bus Stand",
    "Kushavart Kund":           "c:Trimbak Road exit / Nashik-Trimbak Road",  # Kushavart is at Trimbakeshwar
    "Main Police Chowki":       "p:Sarkarwada Police station",
    "Kapila Sangam":            "c:Amrutdham",                          # Kapila–Godavari sangam, Panchavati NE
    "Dindori Road Crossing":    "c:Dindori Road parking belt",
    "Panchavati Circle":        "c:Panchavati / Ramkund access zone",
    "Trimbakeshwar Approach":   "c:Trimbak Road exit / Nashik-Trimbak Road",
    "Rajur Bahula":             "c:Rajur Bahula",
}

# Coordinates for reference points NOT present in any CSV table (documented gaps
# filled from the event geography). Used only when the reference name above is
# the synthetic "Tapovan-Sadhugram approx" key. lng, lat order matches CSVs.
_FALLBACK_COORDS: dict[str, tuple[float, float]] = {
    # Tapovan / Sadhugram tent-city sits just NE of Ramkund across the Godavari.
    "Tapovan-Sadhugram approx": (73.8005, 20.0120),
}


def _haversine_m(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Great-circle distance in metres."""
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlmb = math.radians(lng2 - lng1)
    a = math.sin(dphi / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dlmb / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def _con() -> sqlite3.Connection:
    c = sqlite3.connect(DB_PATH)
    c.row_factory = sqlite3.Row
    return c


@lru_cache(maxsize=1)
def _zone_centroids() -> list[tuple[str, float, float]]:
    with _con() as con:
        return [(r["zone_name"], r["centroid_lat"], r["centroid_lng"])
                for r in con.execute(
                    "SELECT zone_name, centroid_lat, centroid_lng FROM zones "
                    "WHERE centroid_lat IS NOT NULL")]


def _nearest_zone(lat: float, lng: float) -> Optional[str]:
    best, bestd = None, float("inf")
    for zn, zlat, zlng in _zone_centroids():
        d = _haversine_m(lat, lng, zlat, zlng)
        if d < bestd:
            best, bestd = zn, d
    return best


@lru_cache(maxsize=1)
def _ref_coords() -> dict[str, tuple[float, float]]:
    """Resolve every reference name in the gazetteer to (lat, lng) from the DB."""
    out: dict[str, tuple[float, float]] = {}
    with _con() as con:
        for r in con.execute("SELECT location_name, latitude, longitude FROM chokepoints"):
            if r["latitude"] is not None:
                out["c:" + r["location_name"]] = (float(r["latitude"]), float(r["longitude"]))
        for r in con.execute("SELECT station_name, latitude, longitude FROM police_stations"):
            if r["latitude"] is not None:
                out["p:" + r["station_name"]] = (float(r["latitude"]), float(r["longitude"]))
        for r in con.execute("SELECT zone_name, centroid_lat, centroid_lng FROM zones"):
            if r["centroid_lat"] is not None:
                out["z:" + r["zone_name"]] = (float(r["centroid_lat"]), float(r["centroid_lng"]))
    # synthetic fallbacks (lng,lat -> lat,lng)
    for k, (lng, lat) in _FALLBACK_COORDS.items():
        out["c:" + k] = (lat, lng)
    return out


@lru_cache(maxsize=256)
def geocode(name: Optional[str]) -> dict:
    """Resolve a free-text place/center name to {zone, lat, lng}.

    Returns all-None when the name is unknown (documented gap), never raises.
    """
    if not name:
        return {"zone": None, "lat": None, "lng": None}
    ref = _GAZETTEER.get(name.strip())
    if ref is None:
        return {"zone": None, "lat": None, "lng": None}
    coords = _ref_coords().get(ref)
    if coords is None:
        return {"zone": None, "lat": None, "lng": None}
    lat, lng = coords
    return {"zone": _nearest_zone(lat, lng), "lat": round(lat, 6), "lng": round(lng, 6)}


def backfill_db(con: sqlite3.Connection) -> dict:
    """Fill geocoded_zone / last_seen_lat/lng / center_lat/lng on cases, and
    centers.lat/lng. Idempotent. Returns a summary for logging."""
    con.row_factory = sqlite3.Row
    # 1) centers table
    placed_centers, unplaced_centers = 0, []
    for r in con.execute("SELECT center_name FROM centers").fetchall():
        g = geocode(r["center_name"])
        if g["lat"] is not None:
            con.execute("UPDATE centers SET lat=?, lng=?, source=? WHERE center_name=?",
                        (g["lat"], g["lng"], "gazetteer", r["center_name"]))
            placed_centers += 1
        else:
            unplaced_centers.append(r["center_name"])

    # 2) cases: last_seen + center coords + zone
    rows = con.execute(
        "SELECT case_id, last_seen_location, reporting_center, found_at_center FROM cases"
    ).fetchall()
    placed_ls = placed_ctr = 0
    unplaced_locs: set[str] = set()
    for r in rows:
        gls = geocode(r["last_seen_location"])
        center_name = r["found_at_center"] or r["reporting_center"]
        gc = geocode(center_name)
        con.execute(
            "UPDATE cases SET geocoded_zone=?, last_seen_lat=?, last_seen_lng=?, "
            "center_lat=?, center_lng=? WHERE case_id=?",
            (gls["zone"] or gc["zone"], gls["lat"], gls["lng"],
             gc["lat"], gc["lng"], r["case_id"]),
        )
        if gls["lat"] is not None:
            placed_ls += 1
        elif r["last_seen_location"]:
            unplaced_locs.add(r["last_seen_location"])
        if gc["lat"] is not None:
            placed_ctr += 1
    con.commit()
    return {
        "centers_placed": placed_centers,
        "centers_unplaced": unplaced_centers,
        "cases_last_seen_placed": placed_ls,
        "cases_center_placed": placed_ctr,
        "unplaced_last_seen_names": sorted(unplaced_locs),
    }


if __name__ == "__main__":
    # Run the backfill and print a documented coverage report.
    con = _con()
    summary = backfill_db(con)
    print("-- geocode backfill -----------------------------")
    print(f"centers placed       : {summary['centers_placed']}/10")
    if summary["centers_unplaced"]:
        print(f"centers UNPLACED     : {summary['centers_unplaced']}")
    print(f"cases last_seen coord: {summary['cases_last_seen_placed']}")
    print(f"cases center coord   : {summary['cases_center_placed']}")
    if summary["unplaced_last_seen_names"]:
        print(f"UNPLACED last_seen   : {summary['unplaced_last_seen_names']}")
    else:
        print("all 20 last_seen names placed.")
    con.close()
