"""
Phase 0 — load the 5 Kumbhathon CSVs into registry.db (SQLite).

Standard library only (csv + sqlite3) — no pip install needed to run Phase 0.
Schema is the frozen single source of truth: shared/schema.sql.

Usage:  python scripts/load_data.py
Env:    DATA_DIR (override CSV folder), REGISTRY_DB (override output db path)
"""
from __future__ import annotations
import csv, json, os, sqlite3, sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = Path(os.environ.get("DATA_DIR") or
                ROOT / "claude-impact-labs-data" / "claude-impact-lab-mumbai-2026" / "data")
DB_PATH = Path(os.environ.get("REGISTRY_DB") or ROOT / "registry.db")
SCHEMA = ROOT / "shared" / "schema.sql"

MINOR_BANDS = {"0-12", "13-17"}
STATUS_MAP = {
    "Reunited": "reunited", "Pending": "pending",
    "Transferred to hospital": "transferred", "Unresolved": "unresolved",
}


def _clean(v):
    """Empty string -> None."""
    if v is None:
        return None
    v = v.strip()
    return v or None


def _now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def load_missing_persons(con: sqlite3.Connection) -> int:
    f = DATA_DIR / "Synthetic_Missing_Persons_2500.csv"
    rows = []
    with open(f, encoding="utf-8") as fh:
        for r in csv.DictReader(fh):
            name = _clean(r["missing_person_name"])
            lang = _clean(r["language"])
            age = _clean(r["age_band"])
            status_raw = _clean(r["status"])
            res = _clean(r["resolution_hours"])
            rows.append((
                r["case_id"].strip(),
                "missing",                                   # type (dataset = missing reports)
                STATUS_MAP.get(status_raw, (status_raw or "reported").lower()),
                status_raw,
                name,
                _clean(r["gender"]),
                age,
                1 if age in MINOR_BANDS else 0,              # is_minor
                lang,
                json.dumps([lang] if lang else []),          # languages JSON
                _clean(r["state"]),
                _clean(r["district"]),
                _clean(r["last_seen_location"]),
                None, None, None,                            # geocoded_zone, last_seen_lat/lng (Stream A)
                _clean(r["reporting_center"]),
                None,                                        # found_at_center
                None, None,                                  # center_lat/lng (Stream A)
                _clean(r["reporter_mobile"]),
                _clean(r["physical_description"]),
                float(res) if res else None,                 # resolution_hours
                1 if _clean(r["is_duplicate_report"]) == "True" else 0,
                _clean(r["remarks"]),
                _clean(r["reported_at"]),
                _clean(r["reported_at"]),                    # created_at proxy
            ))
    con.executemany(
        """INSERT OR REPLACE INTO cases
           (case_id,type,status,status_raw,name,gender,age_band,is_minor,language,languages,
            state,district,last_seen_location,geocoded_zone,last_seen_lat,last_seen_lng,
            reporting_center,found_at_center,center_lat,center_lng,reporter_mobile,
            physical_description,resolution_hours,is_duplicate_report,remarks,reported_at,created_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
        rows,
    )
    return len(rows)


def load_simple(con, fname, table, cols):
    f = DATA_DIR / fname
    with open(f, encoding="utf-8") as fh:
        rdr = csv.DictReader(fh)
        rows = [tuple(_clean(r[c]) for c in cols) for r in rdr]
    ph = ",".join("?" * len(cols))
    con.executemany(f"INSERT INTO {table} ({','.join(cols)}) VALUES ({ph})", rows)
    return len(rows)


def seed_centers(con) -> int:
    names = [r[0] for r in con.execute(
        "SELECT DISTINCT reporting_center FROM cases WHERE reporting_center IS NOT NULL").fetchall()]
    con.executemany(
        "INSERT OR IGNORE INTO centers (center_name,lat,lng,source) VALUES (?,?,?,?)",
        [(n, None, None, "pending-geocode") for n in names],
    )
    return len(names)


def main():
    if not DATA_DIR.exists():
        sys.exit(f"ERROR: data dir not found: {DATA_DIR}\nSet DATA_DIR env var to the CSV folder.")
    print(f"data dir : {DATA_DIR}")
    print(f"registry : {DB_PATH}")

    con = sqlite3.connect(DB_PATH)
    # full rebuild so additive schema changes (e.g. community-reporting columns) take effect
    for t in ("case_events", "notifications", "assignments", "volunteers",
              "cases", "leads", "zones", "cctv", "police_stations", "chokepoints", "centers"):
        con.execute(f"DROP TABLE IF EXISTS {t}")
    con.executescript(SCHEMA.read_text(encoding="utf-8"))

    n_cases = load_missing_persons(con)
    n_zone = load_simple(con, "Zone_Boundaries.csv", "zones",
                         ["zone_name", "centroid_lat", "centroid_lng", "approx_boundary_points"])
    n_cctv = load_simple(con, "CCTV_Locations.csv", "cctv", ["camera_id", "longitude", "latitude"])
    n_pol = load_simple(con, "Police_Stations.csv", "police_stations",
                        ["station_name", "longitude", "latitude"])
    n_chk = load_simple(con, "Chokepoints_Parking.csv", "chokepoints",
                        ["location_name", "category", "longitude", "latitude"])
    n_ctr = seed_centers(con)
    con.commit()

    # ── verification summary ──────────────────────────────────────────────────
    cur = con.cursor()
    dups = cur.execute("SELECT COUNT(*) FROM cases WHERE is_duplicate_report=1").fetchone()[0]
    no_name = cur.execute("SELECT COUNT(*) FROM cases WHERE name IS NULL").fetchone()[0]
    no_mob = cur.execute("SELECT COUNT(*) FROM cases WHERE reporter_mobile IS NULL").fetchone()[0]
    minors = cur.execute("SELECT COUNT(*) FROM cases WHERE is_minor=1").fetchone()[0]
    langs = cur.execute("SELECT COUNT(DISTINCT language) FROM cases").fetchone()[0]
    print("\n-- loaded --------------------------------")
    print(f"cases            : {n_cases}")
    print(f"zones            : {n_zone}")
    print(f"cctv cameras     : {n_cctv}")
    print(f"police stations  : {n_pol}")
    print(f"chokepoints      : {n_chk}")
    print(f"centers (seeded) : {n_ctr}")
    print("-- sanity (matches our analysis) ---------")
    print(f"duplicate labels : {dups}  ({100*dups/n_cases:.1f}%)  <- matcher EVAL set")
    print(f"blank name       : {no_name}  ({100*no_name/n_cases:.1f}%)")
    print(f"blank mobile     : {no_mob}  ({100*no_mob/n_cases:.1f}%)")
    print(f"minors           : {minors}")
    print(f"distinct langs   : {langs}")
    con.close()
    print("\nOK -- registry.db ready.")


if __name__ == "__main__":
    main()
