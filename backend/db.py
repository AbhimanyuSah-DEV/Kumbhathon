"""
db.py — SQLite registry access for Stream B.

Uses the FROZEN schema (shared/schema.sql) — never redefines columns. Provides:
  - connection factory (Row factory, parameterized queries only)
  - ensure_schema(): apply schema.sql if a table is missing (idempotent)
  - ensure_geocoded(): backfill center/zone coords via ml.geocode if not yet done
  - seed_volunteers(): a few demo volunteers for the community dispatch demo
  - next_case_id(): allocate the next KMP-2027-***** id
  - log_event(): append to case_events (audit trail)

No PII is written to logs here. All inserts/updates use bound parameters.
"""
from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

ROOT = Path(__file__).resolve().parent.parent
DB_PATH = Path(__import__("os").environ.get("REGISTRY_DB") or ROOT / "registry.db")
SCHEMA = ROOT / "shared" / "schema.sql"

MINOR_BANDS = {"0-12", "13-17"}


def connect() -> sqlite3.Connection:
    con = sqlite3.connect(DB_PATH)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys=ON")
    return con


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def is_minor(age_band: Optional[str]) -> bool:
    return age_band in MINOR_BANDS


def ensure_schema() -> None:
    """Apply schema.sql if core tables are missing (idempotent; CREATE IF NOT EXISTS)."""
    con = connect()
    try:
        con.executescript(SCHEMA.read_text(encoding="utf-8"))
        con.commit()
    finally:
        con.close()


def ensure_geocoded() -> None:
    """Backfill center/zone coordinates if centers have no coords yet."""
    con = connect()
    try:
        n = con.execute("SELECT COUNT(*) FROM centers WHERE lat IS NOT NULL").fetchone()[0]
        total = con.execute("SELECT COUNT(*) FROM centers").fetchone()[0]
        if total and n < total:
            try:
                from ml.geocode import backfill_db
                backfill_db(con)
            except Exception:
                pass  # geocode is best-effort; coords stay NULL if ml unavailable
    finally:
        con.close()


# ── demo volunteers (community add-on) ──────────────────────────────────────────
_DEMO_VOLUNTEERS = [
    # name, role, languages, home_center, lat, lng, status, contact
    ("Asha Patil",   "volunteer",    ["Marathi", "Hindi"],            "Panchavati Center",
     20.0067, 73.7906, "active"),
    ("Imran Shaikh", "volunteer",    ["Hindi", "Bhojpuri", "Awadhi"], "Ramkund Kho-Ya-Paya Kendra",
     20.0067, 73.79062, "active"),
    ("Lata Iyer",    "volunteer",    ["Tamil", "Telugu", "Kannada"],  "Nashik Road Center",
     19.94884, 73.84059, "active"),
    ("Ravi Verma",   "police",       ["Hindi", "Marathi"],            "Police Main Control Room",
     20.015643, 73.796739, "active"),
    ("Sunita Roy",   "volunteer",    ["Bengali", "Maithili", "Hindi"], "Adgaon Kho-Ya-Paya",
     20.015486, 73.826945, "active"),
    ("Mahesh Joshi", "center_staff", ["Marathi", "Gujarati", "Hindi"], "Trimbakeshwar Kho-Ya-Paya Kendra",
     19.966371, 73.661526, "active"),
]


def seed_volunteers() -> int:
    con = connect()
    try:
        have = con.execute("SELECT COUNT(*) FROM volunteers").fetchone()[0]
        if have:
            return have
        rows = [(n, role, json.dumps(langs), hc, lat, lng, st, "+91 90000000" + str(i))
                for i, (n, role, langs, hc, lat, lng, st) in enumerate(_DEMO_VOLUNTEERS, start=1)]
        con.executemany(
            "INSERT INTO volunteers (name,role,languages,home_center,current_lat,current_lng,"
            "status,contact) VALUES (?,?,?,?,?,?,?,?)", rows)
        con.commit()
        return len(rows)
    finally:
        con.close()


def next_case_id(con: sqlite3.Connection) -> str:
    """Allocate the next KMP-2027-NNNNN id (max existing + 1)."""
    row = con.execute(
        "SELECT case_id FROM cases WHERE case_id LIKE 'KMP-2027-%' "
        "ORDER BY case_id DESC LIMIT 1").fetchone()
    if row:
        try:
            n = int(row["case_id"].rsplit("-", 1)[1]) + 1
        except (ValueError, IndexError):
            n = 90001
    else:
        n = 1
    return f"KMP-2027-{n:05d}"


def log_event(con: sqlite3.Connection, case_id: str, etype: str,
              actor: str = "system", payload: Optional[dict] = None) -> None:
    con.execute(
        "INSERT INTO case_events (case_id,type,actor,payload,created_at) VALUES (?,?,?,?,?)",
        (case_id, etype, actor, json.dumps(payload or {}), now_iso()))


def init_all() -> dict:
    """One-shot startup init. Returns a small summary (no PII)."""
    ensure_schema()
    ensure_geocoded()
    n_vol = seed_volunteers()
    return {"volunteers": n_vol}
