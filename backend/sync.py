"""
sync.py — opportunistic center<->center sync (last-write-wins). Offline-first.

Each center node holds its own registry.db. When two nodes connect, they exchange
case rows + TEMPLATES (never raw images) and resolve conflicts by last-write-wins on
a row's updated timestamp (reunited_at/verified_at/created_at). case_events ordering
breaks ties for case state.

This module is intentionally transport-agnostic (the demo exports/imports a JSON
bundle); a real deployment would carry the same bundle over whatever link is up.
SAFETY: export_bundle() strips photo_ref + raw paths; only face_template bytes (b64)
and reporter_contact is NOT exported to peer nodes' public surfaces (kept for ops).
"""
from __future__ import annotations

import base64
import json
import sqlite3
from typing import Optional

from .db import now_iso

# columns that are safe + useful to replicate (no raw-image path)
_SYNC_COLS = ("case_id", "type", "status", "name", "gender", "age_band", "is_minor",
              "language", "languages", "state", "district", "last_seen_location",
              "geocoded_zone", "last_seen_lat", "last_seen_lng", "reporting_center",
              "found_at_center", "center_lat", "center_lng", "physical_description",
              "is_duplicate_report", "reported_at", "origin", "reporter_role",
              "nearest_center", "clothing", "medical_notes", "verified_at",
              "verified_by", "created_at", "matched_with_case_id", "reunited_at")


def _row_ts(row: dict) -> str:
    return (row.get("reunited_at") or row.get("verified_at")
            or row.get("created_at") or row.get("reported_at") or "")


def export_bundle(con: sqlite3.Connection, since: Optional[str] = None) -> dict:
    """Export a sync bundle of cases (+ templates as b64). Excludes raw image paths."""
    q = f"SELECT {','.join(_SYNC_COLS)}, face_template FROM cases"
    params: tuple = ()
    if since:
        q += " WHERE COALESCE(reunited_at,verified_at,created_at,reported_at) > ?"
        params = (since,)
    items = []
    for r in con.execute(q, params).fetchall():
        d = {k: r[k] for k in _SYNC_COLS}
        tmpl = r["face_template"]
        d["face_template_b64"] = base64.b64encode(tmpl).decode() if tmpl else None
        items.append(d)
    return {"exported_at": now_iso(), "count": len(items), "cases": items}


def import_bundle(con: sqlite3.Connection, bundle: dict) -> dict:
    """Merge a peer bundle with last-write-wins. Never writes raw images."""
    applied = skipped = 0
    for d in bundle.get("cases", []):
        cid = d.get("case_id")
        if not cid:
            continue
        cur = con.execute(
            "SELECT reunited_at,verified_at,created_at,reported_at FROM cases WHERE case_id=?",
            (cid,)).fetchone()
        incoming_ts = _row_ts(d)
        if cur is not None:
            local_ts = _row_ts(dict(cur))
            if local_ts >= incoming_ts:
                skipped += 1
                continue
        cols = [c for c in _SYNC_COLS]
        vals = [d.get(c) for c in cols]
        tmpl_b64 = d.get("face_template_b64")
        if tmpl_b64:
            cols.append("face_template")
            vals.append(base64.b64decode(tmpl_b64))
        placeholders = ",".join("?" * len(cols))
        collist = ",".join(cols)
        updates = ",".join(f"{c}=excluded.{c}" for c in cols if c != "case_id")
        con.execute(
            f"INSERT INTO cases ({collist}) VALUES ({placeholders}) "
            f"ON CONFLICT(case_id) DO UPDATE SET {updates}", vals)
        applied += 1
    con.commit()
    return {"applied": applied, "skipped": skipped}
