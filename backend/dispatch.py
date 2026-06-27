"""
dispatch.py — rule-based volunteer dispatch + notification queue (community add-on).

NO training. Pure rules (community-reporting.md §7):
  pick the nearest ACTIVE volunteer to the report GPS, PREFERRING a language match
  and lowest current load; minors/medical escalate to police in parallel; if nobody
  free -> notify the whole nearest-center team. Reassign on decline.

Notifications are queued locally (offline-tolerant) and the command dashboard reads
the queue via GET /notifications. reporter_contact is never placed in a payload that
leaves to other users.
"""
from __future__ import annotations

import json
import math
import sqlite3
from typing import Optional

from .db import now_iso, log_event


def _haversine_m(lat1, lng1, lat2, lng2) -> float:
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    a = (math.sin(math.radians(lat2 - lat1) / 2) ** 2
         + math.cos(p1) * math.cos(p2) * math.sin(math.radians(lng2 - lng1) / 2) ** 2)
    return 2 * r * math.asin(math.sqrt(a))


def _load(con: sqlite3.Connection, volunteer_id: int) -> int:
    """Current open-assignment load for a volunteer."""
    return con.execute(
        "SELECT COUNT(*) FROM assignments WHERE volunteer_id=? "
        "AND status NOT IN ('completed','declined','reassigned')", (volunteer_id,)
    ).fetchone()[0]


def pick_volunteer(con: sqlite3.Connection, lat: Optional[float], lng: Optional[float],
                   language: Optional[str]) -> Optional[dict]:
    """Choose the best volunteer: active, nearest, language-preferred, lowest load.

    Scoring (lower is better): distance_m - language_bonus + load_penalty.
    Falls back to any active volunteer if no GPS."""
    vols = con.execute("SELECT * FROM volunteers WHERE status='active'").fetchall()
    if not vols:
        return None
    best, bestscore, bestdist = None, float("inf"), None
    for v in vols:
        langs = set(json.loads(v["languages"] or "[]"))
        lang_bonus = 1500.0 if (language and language in langs) else 0.0  # ~1.5km pull
        if lat is not None and lng is not None and v["current_lat"] is not None:
            dist = _haversine_m(lat, lng, v["current_lat"], v["current_lng"])
        else:
            dist = 5000.0  # unknown distance -> neutral mid value
        load_penalty = _load(con, v["volunteer_id"]) * 800.0
        score = dist - lang_bonus + load_penalty
        if score < bestscore:
            best, bestscore, bestdist = v, score, dist
    if best is None:
        return None
    return {"volunteer_id": best["volunteer_id"], "name": best["name"],
            "role": best["role"], "distance_m": round(bestdist) if bestdist else None,
            "language_match": bool(language and language in set(json.loads(best["languages"] or "[]")))}


def _eta_minutes(distance_m: Optional[float]) -> float:
    """Walking ETA at ~80 m/min, floor 2 min."""
    if not distance_m:
        return 5.0
    return max(2.0, round(distance_m / 80.0, 1))


def queue_notification(con: sqlite3.Connection, case_id: str, target_type: str,
                       channel: str, payload: dict, target_id: Optional[str] = None) -> int:
    cur = con.execute(
        "INSERT INTO notifications (case_id,target_type,target_id,channel,payload,status,created_at)"
        " VALUES (?,?,?,?,?, 'queued', ?)",
        (case_id, target_type, target_id, channel, json.dumps(payload), now_iso()))
    return cur.lastrowid


def dispatch_for_case(con: sqlite3.Connection, case_id: str, lat: Optional[float],
                      lng: Optional[float], language: Optional[str], is_minor: bool,
                      nearest_center: Optional[str]) -> Optional[dict]:
    """Create an assignment for the nearest suitable volunteer + queue notifications.
    Returns the assignment summary, or None if no volunteer is available.

    Safety: minors/vulnerable escalate to police/center team in parallel; we NEVER
    auto-reunite — this only dispatches a human to verify in person."""
    pick = pick_volunteer(con, lat, lng, language)
    assignment = None
    if pick:
        eta = _eta_minutes(pick.get("distance_m"))
        cur = con.execute(
            "INSERT INTO assignments (case_id,volunteer_id,assigned_at,status,eta_minutes)"
            " VALUES (?,?,?, 'dispatched', ?)",
            (case_id, pick["volunteer_id"], now_iso(), eta))
        aid = cur.lastrowid
        con.execute("UPDATE cases SET assigned_volunteer_id=? WHERE case_id=?",
                    (pick["volunteer_id"], case_id))
        log_event(con, case_id, "assigned", "dispatch",
                  {"volunteer_id": pick["volunteer_id"], "eta_minutes": eta})
        queue_notification(con, case_id, "volunteer", "push",
                           {"event": "dispatch", "eta_minutes": eta},
                           target_id=str(pick["volunteer_id"]))
        assignment = {"assignment_id": aid, "volunteer_id": pick["volunteer_id"],
                      "status": "dispatched", "eta_minutes": eta,
                      "language_match": pick["language_match"]}

    # always notify the nearest center + command (always-on channel)
    queue_notification(con, case_id, "center", "inapp",
                       {"event": "community_report", "center": nearest_center})
    queue_notification(con, case_id, "command", "inapp",
                       {"event": "community_report", "minor": is_minor})
    # minors / vulnerable -> escalate to police in parallel
    if is_minor:
        queue_notification(con, case_id, "command", "inapp",
                           {"event": "minor_escalation", "note": "police + guardian required"})
        log_event(con, case_id, "flagged", "safety", {"reason": "minor_vulnerable"})
    return assignment
