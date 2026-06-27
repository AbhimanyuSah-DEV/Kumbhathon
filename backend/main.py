"""
CrowdOS / Reunify — Backend API (Stream B).

Single front door (:8000). Implements every endpoint in shared/api-contract.md
(core + Community-Assisted Reporting), wired to registry.db and the ml/ matcher.

Run:  uvicorn backend.main:app --reload

Cross-cutting guarantees:
  - Pydantic validates every request body; bad input -> 4xx {"error": ...} (no traces).
  - Parameterized SQL only (backend/db.py).  Secrets from env only.
  - Safety: minors -> text_only; reporter_contact never returned to other users;
    community reports are unverified by default (review/dispatch queue, no auto-reunion).
"""
from __future__ import annotations

import json
import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, File, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, Field, field_validator

from . import db, safety, face as facelib, sync as synclib, dispatch as dispatchlib

ROOT = Path(__file__).resolve().parent.parent
MAX_IMAGE_BYTES = 8 * 1024 * 1024
ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "application/octet-stream"}
GENDERS = {"Male", "Female", "Unknown"}
AGE_BANDS = {"0-12", "13-17", "18-40", "41-60", "61-70", "71-80", "80+"}


@asynccontextmanager
async def lifespan(app: FastAPI):
    db.init_all()  # ensure schema + geocode backfill + seed demo volunteers
    yield


app = FastAPI(title="CrowdOS / Reunify API", version="1.0.0", lifespan=lifespan)

# CORS: the Vite dev frontend by default, plus any origins in ALLOWED_ORIGINS
# (comma-separated). For a shared demo API consumed by another team's dashboard,
# set ALLOWED_ORIGINS="*" to allow any browser origin — safe here because no cookies
# are used (the wildcard only relaxes browser-side origin checks, not server auth).
_origins_env = os.environ.get("ALLOWED_ORIGINS", "").strip()
if _origins_env == "*":
    _allow_origins = ["*"]
elif _origins_env:
    _allow_origins = [o.strip() for o in _origins_env.split(",") if o.strip()]
else:
    _allow_origins = ["http://localhost:5173", "http://127.0.0.1:5173"]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_allow_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── uniform error handling (no stack traces leak) ──────────────────────────────
@app.exception_handler(Exception)
async def _all_errors(request: Request, exc: Exception):
    # Never leak internal detail/paths. Validation errors are handled below.
    return JSONResponse(status_code=500, content={"error": "internal error"})


from fastapi.exceptions import RequestValidationError  # noqa: E402


@app.exception_handler(RequestValidationError)
async def _validation_error(request: Request, exc: RequestValidationError):
    # Compact, PII-free message.
    first = exc.errors()[0] if exc.errors() else {}
    loc = ".".join(str(x) for x in first.get("loc", []) if x != "body")
    msg = first.get("msg", "invalid request body")
    return JSONResponse(status_code=422, content={"error": f"{loc}: {msg}".strip(": ")})


# ── models ──────────────────────────────────────────────────────────────────────
class CaseIn(BaseModel):
    type: str
    name: Optional[str] = None
    gender: str = "Unknown"
    age_band: Optional[str] = None
    language: Optional[str] = None
    languages: Optional[list[str]] = None
    state: Optional[str] = None
    district: Optional[str] = None
    last_seen_location: Optional[str] = None
    reporting_center: Optional[str] = None
    found_at_center: Optional[str] = None
    reporter_mobile: Optional[str] = None
    physical_description: Optional[str] = None
    # community-additive (optional)
    origin: Optional[str] = None
    reporter_role: Optional[str] = None
    reporter_name: Optional[str] = None
    reporter_contact: Optional[str] = None
    report_lat: Optional[float] = None
    report_lng: Optional[float] = None
    clothing: Optional[str] = None
    medical_notes: Optional[str] = None

    @field_validator("type")
    @classmethod
    def _type_ok(cls, v):
        if v not in ("missing", "found"):
            raise ValueError("type must be 'missing' or 'found'")
        return v

    @field_validator("gender")
    @classmethod
    def _gender_ok(cls, v):
        if v and v not in GENDERS:
            raise ValueError("gender must be Male|Female|Unknown")
        return v

    @field_validator("age_band")
    @classmethod
    def _age_ok(cls, v):
        if v and v not in AGE_BANDS:
            raise ValueError(f"age_band must be one of {sorted(AGE_BANDS)}")
        return v


class LeadIn(BaseModel):
    case_id: str
    claimant_relationship: str
    claimant_contact: str
    evidence: list[str] = []


class CommunityLostIn(BaseModel):
    reporter_role: str = "samaritan"
    reporter_name: Optional[str] = None
    reporter_contact: Optional[str] = None
    report_lat: Optional[float] = None
    report_lng: Optional[float] = None
    age_band: Optional[str] = None
    gender: str = "Unknown"
    language: Optional[str] = None
    clothing: Optional[str] = None
    identifying_features: Optional[str] = None
    medical_notes: Optional[str] = None


class CommunityFoundIn(BaseModel):
    reporter_role: str = "samaritan"
    reporter_contact: Optional[str] = None
    report_lat: Optional[float] = None
    report_lng: Optional[float] = None
    age_band: Optional[str] = None
    gender: str = "Unknown"
    language: Optional[str] = None
    remarks: Optional[str] = None
    matched_case_id: Optional[str] = None


class VolunteerIn(BaseModel):
    name: str
    role: str = "volunteer"
    languages: list[str] = []
    home_center: Optional[str] = None
    current_lat: Optional[float] = None
    current_lng: Optional[float] = None
    contact: Optional[str] = None


class StatusIn(BaseModel):
    status: str


class AssignmentIn(BaseModel):
    case_id: str
    volunteer_id: Optional[int] = None


class VerifyIn(BaseModel):
    verified_by: str = "volunteer"
    guardian_proof: bool = False


class AiVerifyIn(BaseModel):
    candidate_id: str                 # the other case in the high-scoring pair
    consent: bool = False             # explicit consent to send PHOTOS to the cloud
    include_photo: bool = True        # also run the face check (needs consent + photos)
    override_band: bool = False       # allow a below-band pair (logged); default refuses


# ── helpers ──────────────────────────────────────────────────────────────────────
def _err(status: int, msg: str) -> JSONResponse:
    return JSONResponse(status_code=status, content={"error": msg})


def _insert_case(con, c: CaseIn, *, origin: Optional[str], status: str) -> dict:
    """Shared case-creation used by POST /cases and the community endpoints."""
    cid = db.next_case_id(con)
    minor = db.is_minor(c.age_band)
    langs = c.languages or ([c.language] if c.language else [])
    # geocode (last_seen + center) via ml.geocode if available
    geo = {"zone": None, "lat": None, "lng": None}
    center_geo = {"zone": None, "lat": None, "lng": None}
    try:
        from ml.geocode import geocode
        if c.last_seen_location:
            geo = geocode(c.last_seen_location)
        center_name = c.found_at_center or c.reporting_center
        if center_name:
            center_geo = geocode(center_name)
    except Exception:
        pass

    nearest = None
    if c.report_lat is not None and c.report_lng is not None:
        try:
            from ml.index import nearest_center
            nc = nearest_center(c.report_lat, c.report_lng)
            if nc:
                nearest = nc["name"]
                if center_geo["lat"] is None:
                    center_geo = {"zone": nc["zone"], "lat": nc["lat"], "lng": nc["lng"]}
        except Exception:
            pass

    con.execute(
        """INSERT INTO cases
           (case_id,type,status,name,gender,age_band,is_minor,language,languages,
            state,district,last_seen_location,geocoded_zone,last_seen_lat,last_seen_lng,
            reporting_center,found_at_center,center_lat,center_lng,reporter_mobile,
            physical_description,reported_at,created_at,origin,reporter_role,reporter_name,
            reporter_contact,report_lat,report_lng,nearest_center,clothing,medical_notes)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
        (cid, c.type, status, c.name, c.gender, c.age_band, 1 if minor else 0,
         c.language, json.dumps(langs), c.state, c.district, c.last_seen_location,
         geo["zone"] or center_geo["zone"], geo["lat"], geo["lng"],
         c.reporting_center, c.found_at_center, center_geo["lat"], center_geo["lng"],
         c.reporter_mobile, c.physical_description, db.now_iso(), db.now_iso(),
         origin, c.reporter_role, c.reporter_name, c.reporter_contact,
         c.report_lat, c.report_lng, nearest, c.clothing, c.medical_notes))
    db.log_event(con, cid, "created", c.reporter_role or "operator", {"origin": origin})
    con.commit()
    # Phase 2: new case is now persisted -> refresh the lru-cached matcher index so the
    # case is immediately matchable on the next /match (index rebuilds on next call).
    try:
        from ml.index import get_index
        get_index.cache_clear()
    except Exception:
        pass
    return {"case_id": cid, "is_minor": minor,
            "geocoded": {"zone": geo["zone"] or center_geo["zone"],
                         "lat": geo["lat"] if geo["lat"] is not None else center_geo["lat"],
                         "lng": geo["lng"] if geo["lng"] is not None else center_geo["lng"]},
            "nearest_center_name": nearest, "center_geo": center_geo}


# ════════════════════════════════ CORE CONTRACT ════════════════════════════════
@app.get("/health")
def health():
    return {"ok": True, "phase": 1}


@app.post("/cases")
def create_case(c: CaseIn):
    con = db.connect()
    try:
        out = _insert_case(con, c, origin=c.origin or "center", status="reported")
        return {"case_id": out["case_id"], "is_minor": out["is_minor"],
                "geocoded": out["geocoded"]}
    finally:
        con.close()


@app.post("/cases/{case_id}/photo")
async def case_photo(case_id: str, image: UploadFile = File(...)):
    if image.content_type not in ALLOWED_IMAGE_TYPES:
        return _err(415, "unsupported image type")
    data = await image.read()
    if not data:
        return _err(400, "empty image")
    if len(data) > MAX_IMAGE_BYTES:
        return _err(413, "image too large")
    con = db.connect()
    try:
        if con.execute("SELECT 1 FROM cases WHERE case_id=?", (case_id,)).fetchone() is None:
            return _err(404, "case not found")
        res = facelib.enroll(con, case_id, data)
        db.log_event(con, case_id, "note", "operator", {"event": "photo_enrolled"})
        con.commit()
        return {"ok": True, "has_template": res["has_template"]}
    finally:
        con.close()


@app.get("/match/{case_id}")
def get_match(case_id: str):
    con = db.connect()
    try:
        if con.execute("SELECT 1 FROM cases WHERE case_id=?", (case_id,)).fetchone() is None:
            return _err(404, "case not found")
    finally:
        con.close()
    try:
        from ml.match import match as ml_match
        return ml_match(case_id, top_k=5)
    except Exception:
        return {"case_id": case_id, "candidates": [], "note": "matcher unavailable"}


# Connected-tier ONLY. Optional Claude (Anthropic) second-opinion on a HIGH-scoring pair.
# Off unless ANTHROPIC_API_KEY is set. Advisory only — returns verdicts for a human,
# never changes case status. Two checks: DATA (user records, always) + FACE (photos,
# only when both have a photo, neither is a minor, and consent is given).
AI_VERIFY_MIN_SCORE = float(os.environ.get("AI_VERIFY_MIN_SCORE", "0.90"))

_AI_RECORD_FIELDS = ("name", "gender", "age_band", "language", "languages", "state",
                     "district", "last_seen_location", "physical_description",
                     "clothing", "medical_notes")


@app.post("/match/{case_id}/ai-verify")
def ai_verify(case_id: str, body: AiVerifyIn):
    from ml import ai_adjudicator as ai
    if not ai.enabled():
        return {"ok": False, "status": "disabled",
                "reason": "AI adjudication is off (no ANTHROPIC_API_KEY)"}

    other = body.candidate_id
    con = db.connect()
    try:
        cols = "case_id, is_minor, " + ", ".join(_AI_RECORD_FIELDS)
        rows = {r["case_id"]: r for r in con.execute(
            f"SELECT {cols} FROM cases WHERE case_id IN (?,?)", (case_id, other)).fetchall()}
        if case_id not in rows or other not in rows:
            return _err(404, "case not found")

        # HIGH-BAND GATE: only spend a Claude call on an already-high text match.
        text_score = None
        try:
            from ml.match import match as ml_match
            for c in ml_match(case_id, top_k=10).get("candidates", []):
                if c.get("case_id") == other:
                    text_score = c.get("score")
                    break
        except Exception:
            text_score = None
        if not body.override_band and (text_score is None or text_score < AI_VERIFY_MIN_SCORE):
            return _err(409, f"text match score {text_score} below AI band "
                             f"{AI_VERIFY_MIN_SCORE}; not escalating")

        # DATA check — Claude adjudicates the two user records (text only, always runs).
        rec_a = {k: rows[case_id][k] for k in _AI_RECORD_FIELDS}
        rec_b = {k: rows[other][k] for k in _AI_RECORD_FIELDS}
        data_verdict = ai.compare_records(rec_a, rec_b)

        # FACE check — gated: photos never sent for minors; explicit consent required.
        is_minor = bool(rows[case_id]["is_minor"] or rows[other]["is_minor"])
        face_verdict: dict
        if body.include_photo and is_minor:
            db.log_event(con, case_id, "flagged", "safety",
                         {"reason": "face_blocked_minor", "candidate": other})
            face_verdict = {"ok": False, "status": "skipped",
                            "reason": "photos are never sent for minors (text-only)"}
        elif body.include_photo and not body.consent:
            face_verdict = {"ok": False, "status": "skipped",
                            "reason": "consent required to send photos"}
        elif body.include_photo:
            img_a = facelib.load_raw(con, case_id)
            img_b = facelib.load_raw(con, other)
            if img_a is None or img_b is None:
                face_verdict = {"ok": False, "status": "skipped",
                                "reason": "both cases must have an enrolled photo"}
            else:
                hint = (f"reported age band {rows[case_id]['age_band']}, "
                        f"gender {rows[case_id]['gender']}")
                face_verdict = ai.compare_faces(img_a, img_b, hint=hint)
        else:
            face_verdict = {"ok": False, "status": "skipped", "reason": "photo check not requested"}

        # Local audit — responsible-data-handling: record every external call.
        db.log_event(con, case_id, "note", "operator", {
            "event": "ai_adjudication", "candidate": other, "text_score": text_score,
            "model": data_verdict.get("model") or face_verdict.get("model"),
            "data_verdict": data_verdict.get("verdict"),
            "face_verdict": face_verdict.get("verdict")})
        con.commit()

        return {"ok": True, "case_id": case_id, "candidate_id": other,
                "text_score": text_score, "advisory": True,
                "data": data_verdict, "face": face_verdict}
    finally:
        con.close()


@app.get("/found")
def found(center: Optional[str] = Query(None), age_band: Optional[str] = Query(None),
          gender: Optional[str] = Query(None), lang: Optional[str] = Query(None)):
    con = db.connect()
    try:
        q = "SELECT * FROM cases WHERE 1=1"
        p: list = []
        for col, val in (("reporting_center", center), ("age_band", age_band),
                         ("gender", gender)):
            if val:
                q += f" AND {col}=?"
                p.append(val)
        if lang:
            q += " AND (language=? OR languages LIKE ?)"
            p += [lang, f'%"{lang}"%']
        q += " ORDER BY reported_at DESC LIMIT 200"
        items = []
        for r in con.execute(q, p).fetchall():
            photo_url = f"/media/{r['case_id']}" if r["photo_ref"] else None
            items.append(safety.public_found_item(r, photo_url=photo_url))
        return {"items": items}
    finally:
        con.close()


@app.post("/leads")
def submit_lead(lead: LeadIn):
    con = db.connect()
    try:
        if con.execute("SELECT 1 FROM cases WHERE case_id=?", (lead.case_id,)).fetchone() is None:
            return _err(404, "case not found")
        cur = con.execute(
            "INSERT INTO leads (case_id,claimant_relationship,claimant_contact,evidence,"
            "submitted_at,status) VALUES (?,?,?,?,?, 'new')",
            (lead.case_id, lead.claimant_relationship, lead.claimant_contact,
             json.dumps(lead.evidence), db.now_iso()))
        db.log_event(con, lead.case_id, "note", "public", {"event": "lead_submitted"})
        con.commit()
        # SAFETY: never return the person's PII/location to the claimant
        return {"lead_id": cur.lastrowid, "status": "new"}
    finally:
        con.close()


@app.get("/leads")
def list_leads():
    con = db.connect()
    try:
        rows = []
        for r in con.execute(
                "SELECT lead_id,case_id,claimant_relationship,claimant_contact,evidence,"
                "submitted_at,status FROM leads ORDER BY submitted_at DESC LIMIT 200"):
            d = dict(r)
            d["evidence"] = json.loads(d["evidence"] or "[]")
            rows.append(d)
        return {"items": rows}
    finally:
        con.close()


@app.get("/dashboard/stats")
def dashboard_stats():
    con = db.connect()
    try:
        g = lambda sql: {(r[0] if r[0] is not None else "unknown"): r[1]
                         for r in con.execute(sql).fetchall()}
        return {
            "total": con.execute("SELECT COUNT(*) FROM cases").fetchone()[0],
            "by_status": g("SELECT status, COUNT(*) FROM cases GROUP BY status"),
            "by_center": g("SELECT reporting_center, COUNT(*) FROM cases GROUP BY reporting_center"),
            "by_language": g("SELECT language, COUNT(*) FROM cases GROUP BY language"),
            "community": {
                "reports_today": con.execute(
                    "SELECT COUNT(*) FROM cases WHERE origin LIKE 'community-%'").fetchone()[0],
                "volunteers_active": con.execute(
                    "SELECT COUNT(*) FROM volunteers WHERE status='active'").fetchone()[0],
                "open_assignments": con.execute(
                    "SELECT COUNT(*) FROM assignments WHERE status NOT IN "
                    "('completed','declined','reassigned')").fetchone()[0],
                "pending_sync": 0,
            },
        }
    finally:
        con.close()


@app.get("/geo/centers")
def geo_centers():
    con = db.connect()
    try:
        feats = []
        for r in con.execute("SELECT center_name,lat,lng FROM centers WHERE lat IS NOT NULL"):
            feats.append({"type": "Feature",
                          "properties": {"name": r["center_name"], "kind": "center"},
                          "geometry": {"type": "Point", "coordinates": [r["lng"], r["lat"]]}})
        for r in con.execute("SELECT location_name,category,longitude,latitude FROM chokepoints"):
            feats.append({"type": "Feature",
                          "properties": {"name": r["location_name"], "kind": "chokepoint",
                                         "category": r["category"]},
                          "geometry": {"type": "Point", "coordinates": [r["longitude"], r["latitude"]]}})
        return {"type": "FeatureCollection", "features": feats}
    finally:
        con.close()


@app.get("/export/kml")
def export_kml():
    fc = geo_centers()
    pts = "".join(
        f"<Placemark><name>{f['properties']['name']}</name>"
        f"<Point><coordinates>{f['geometry']['coordinates'][0]},{f['geometry']['coordinates'][1]}"
        f"</coordinates></Point></Placemark>"
        for f in fc["features"])
    kml = ('<?xml version="1.0" encoding="UTF-8"?>'
           '<kml xmlns="http://www.opengis.net/kml/2.2"><Document>'
           f"{pts}</Document></kml>")
    return Response(content=kml, media_type="application/vnd.google-earth.kml+xml")


@app.get("/media/{case_id}")
def media(case_id: str):
    # Raw images are encrypted + local + minor-protected. We do NOT serve raw bytes
    # to the public surface; this endpoint intentionally returns 403 to honour the
    # "no raw images leave the node / minors text-only" rule. Operators view on-device.
    return _err(403, "raw images are protected (on-device only)")


# ══════════════════════════ COMMUNITY-ASSISTED REPORTING ══════════════════════════
@app.post("/community/report-lost")
def community_report_lost(r: CommunityLostIn):
    if r.age_band and r.age_band not in AGE_BANDS:
        return _err(422, "invalid age_band")
    if not safety.within_geofence(r.report_lat, r.report_lng):
        return _err(422, "report location outside event area")
    con = db.connect()
    try:
        desc = " ".join(x for x in (r.identifying_features, r.clothing) if x) or None
        c = CaseIn(type="missing", gender=r.gender, age_band=r.age_band, language=r.language,
                   languages=[r.language] if r.language else None,
                   physical_description=desc, reporter_role=r.reporter_role,
                   reporter_name=r.reporter_name, reporter_contact=r.reporter_contact,
                   report_lat=r.report_lat, report_lng=r.report_lng,
                   clothing=r.clothing, medical_notes=r.medical_notes)
        out = _insert_case(con, c, origin="community-lost", status="reported")
        cid = out["case_id"]
        minor = out["is_minor"]
        # nearest center
        nc = None
        if r.report_lat is not None and r.report_lng is not None:
            from ml.index import nearest_center
            nc = nearest_center(r.report_lat, r.report_lng)
        # rule-based dispatch
        assignment = dispatchlib.dispatch_for_case(
            con, cid, r.report_lat, r.report_lng, r.language, minor,
            nc["name"] if nc else out["nearest_center_name"])
        status = "volunteer_dispatched" if assignment else "reported"
        con.execute("UPDATE cases SET status=? WHERE case_id=?", (status, cid))
        db.log_event(con, cid, "status_change", "dispatch", {"status": status})
        con.commit()
        resp = {"case_id": cid, "origin": "community-lost", "is_minor": minor,
                "nearest_center": ({"name": nc["name"], "lat": nc["lat"], "lng": nc["lng"],
                                    "distance_m": nc["distance_m"]} if nc else None),
                "zone": nc["zone"] if nc else out["geocoded"]["zone"],
                "navigation_hint": nc["route_hint"] if nc else None,
                "assignment": assignment, "status": status}
        return resp
    finally:
        con.close()


@app.post("/community/report-found")
def community_report_found(r: CommunityFoundIn):
    if r.age_band and r.age_band not in AGE_BANDS:
        return _err(422, "invalid age_band")
    if not safety.within_geofence(r.report_lat, r.report_lng):
        return _err(422, "report location outside event area")
    con = db.connect()
    try:
        c = CaseIn(type="found", gender=r.gender, age_band=r.age_band, language=r.language,
                   languages=[r.language] if r.language else None,
                   physical_description=r.remarks, reporter_role=r.reporter_role,
                   reporter_contact=r.reporter_contact,
                   report_lat=r.report_lat, report_lng=r.report_lng)
        out = _insert_case(con, c, origin="community-found", status="reported")
        cid = out["case_id"]
        # run the matcher against existing missing records
        candidates = []
        try:
            from ml.match import match_record
            rec = {"case_id": cid, "name": None, "gender": r.gender, "age_band": r.age_band,
                   "language": r.language, "physical_description": r.remarks,
                   "reported_at": db.now_iso().replace("T", " ")[:16]}
            res = match_record(rec, top_k=5)
            candidates = [c2 for c2 in res.get("candidates", [])
                          if (c3 := con.execute("SELECT type FROM cases WHERE case_id=?",
                                                (c2["case_id"],)).fetchone()) and c3["type"] == "missing"]
        except Exception:
            candidates = []
        if r.matched_case_id:
            candidates = [{"case_id": r.matched_case_id, "score": 1.0, "why": ["manual_link"]}] + candidates
        status = "potential_match" if candidates else "found"
        con.execute("UPDATE cases SET status=? WHERE case_id=?", (status, cid))
        if candidates:
            con.execute("UPDATE cases SET matched_with_case_id=? WHERE case_id=?",
                        (candidates[0]["case_id"], cid))
            # notify volunteer/center/command/family (family only if matched)
            dispatchlib.queue_notification(con, cid, "command", "inapp",
                                           {"event": "potential_match",
                                            "match": candidates[0]["case_id"]})
            dispatchlib.queue_notification(con, candidates[0]["case_id"], "family", "sms",
                                           {"event": "possible_sighting"})
        db.log_event(con, cid, "status_change", "matcher", {"status": status})
        con.commit()
        return {"case_id": cid, "origin": "community-found",
                "candidates": candidates, "status": status}
    finally:
        con.close()


@app.get("/search")
def search(case_id: Optional[str] = Query(None), name: Optional[str] = Query(None),
           q: Optional[str] = Query(None)):
    con = db.connect()
    try:
        sql = "SELECT case_id,type,name,gender,age_band,last_seen_location,reporting_center," \
              "found_at_center,reported_at,status FROM cases WHERE type='missing'"
        p: list = []
        if case_id:
            sql += " AND case_id=?"; p.append(case_id)
        if name:
            sql += " AND name LIKE ?"; p.append(f"%{name}%")
        if q:
            sql += " AND (name LIKE ? OR physical_description LIKE ? OR last_seen_location LIKE ?)"
            p += [f"%{q}%", f"%{q}%", f"%{q}%"]
        sql += " ORDER BY reported_at DESC LIMIT 50"
        items = [dict(r) for r in con.execute(sql, p).fetchall()]
        return {"items": items}
    finally:
        con.close()


@app.post("/search/face")
async def search_face(image: UploadFile = File(...)):
    if image.content_type not in ALLOWED_IMAGE_TYPES:
        return _err(415, "unsupported image type")
    data = await image.read()
    if not data:
        return _err(400, "empty image")
    if len(data) > MAX_IMAGE_BYTES:
        return _err(413, "image too large")
    con = db.connect()
    try:
        return {"candidates": facelib.search(con, data, top_k=5)}
    finally:
        con.close()


@app.get("/centers/nearest")
def centers_nearest(lat: float = Query(...), lng: float = Query(...)):
    try:
        from ml.index import nearest_center
        nc = nearest_center(lat, lng)
    except Exception:
        nc = None
    if not nc:
        return _err(404, "no centers available")
    return nc


# ── volunteers ──────────────────────────────────────────────────────────────────
@app.post("/volunteers")
def create_volunteer(v: VolunteerIn):
    con = db.connect()
    try:
        cur = con.execute(
            "INSERT INTO volunteers (name,role,languages,home_center,current_lat,current_lng,"
            "status,contact) VALUES (?,?,?,?,?,?, 'active', ?)",
            (v.name, v.role, json.dumps(v.languages), v.home_center,
             v.current_lat, v.current_lng, v.contact))
        con.commit()
        return {"volunteer_id": cur.lastrowid, "status": "active"}
    finally:
        con.close()


@app.get("/volunteers")
def list_volunteers():
    con = db.connect()
    try:
        rows = []
        for r in con.execute("SELECT volunteer_id,name,role,languages,home_center,"
                             "current_lat,current_lng,status FROM volunteers"):
            d = dict(r)
            d["languages"] = json.loads(d["languages"] or "[]")
            rows.append(d)  # contact intentionally omitted from list view
        return {"items": rows}
    finally:
        con.close()


@app.post("/volunteers/{volunteer_id}/status")
def volunteer_status(volunteer_id: int, s: StatusIn):
    if s.status not in ("active", "busy", "offline"):
        return _err(422, "status must be active|busy|offline")
    con = db.connect()
    try:
        if con.execute("SELECT 1 FROM volunteers WHERE volunteer_id=?",
                       (volunteer_id,)).fetchone() is None:
            return _err(404, "volunteer not found")
        con.execute("UPDATE volunteers SET status=? WHERE volunteer_id=?",
                    (s.status, volunteer_id))
        con.commit()
        return {"volunteer_id": volunteer_id, "status": s.status}
    finally:
        con.close()


# ── assignments ───────────────────────────────────────────────────────────────
@app.post("/assignments")
def create_assignment(a: AssignmentIn):
    con = db.connect()
    try:
        case = con.execute("SELECT age_band,language,report_lat,report_lng,nearest_center "
                           "FROM cases WHERE case_id=?", (a.case_id,)).fetchone()
        if case is None:
            return _err(404, "case not found")
        if a.volunteer_id is not None:
            eta = 5.0
            cur = con.execute(
                "INSERT INTO assignments (case_id,volunteer_id,assigned_at,status,eta_minutes)"
                " VALUES (?,?,?, 'dispatched', ?)", (a.case_id, a.volunteer_id, db.now_iso(), eta))
            con.execute("UPDATE cases SET assigned_volunteer_id=? WHERE case_id=?",
                        (a.volunteer_id, a.case_id))
            db.log_event(con, a.case_id, "assigned", "operator", {"volunteer_id": a.volunteer_id})
            con.commit()
            return {"assignment_id": cur.lastrowid, "volunteer_id": a.volunteer_id,
                    "status": "dispatched", "eta_minutes": eta}
        # auto-pick
        assignment = dispatchlib.dispatch_for_case(
            con, a.case_id, case["report_lat"], case["report_lng"], case["language"],
            db.is_minor(case["age_band"]), case["nearest_center"])
        con.commit()
        if not assignment:
            return _err(409, "no volunteer available")
        return assignment
    finally:
        con.close()


@app.get("/assignments")
def list_assignments():
    con = db.connect()
    try:
        rows = [dict(r) for r in con.execute(
            "SELECT assignment_id,case_id,volunteer_id,assigned_at,status,eta_minutes "
            "FROM assignments ORDER BY assigned_at DESC LIMIT 200")]
        return {"items": rows}
    finally:
        con.close()


@app.post("/assignments/{assignment_id}/status")
def assignment_status(assignment_id: int, s: StatusIn):
    valid = {"dispatched", "enroute", "onsite", "completed", "reassigned", "declined"}
    if s.status not in valid:
        return _err(422, f"status must be one of {sorted(valid)}")
    con = db.connect()
    try:
        row = con.execute("SELECT case_id FROM assignments WHERE assignment_id=?",
                          (assignment_id,)).fetchone()
        if row is None:
            return _err(404, "assignment not found")
        con.execute("UPDATE assignments SET status=? WHERE assignment_id=?",
                    (s.status, assignment_id))
        db.log_event(con, row["case_id"], "status_change", "volunteer",
                     {"assignment": assignment_id, "status": s.status})
        con.commit()
        return {"assignment_id": assignment_id, "status": s.status}
    finally:
        con.close()


# ── verify ────────────────────────────────────────────────────────────────────
@app.post("/cases/{case_id}/verify")
def verify_case(case_id: str, v: VerifyIn):
    con = db.connect()
    try:
        row = con.execute("SELECT is_minor FROM cases WHERE case_id=?", (case_id,)).fetchone()
        if row is None:
            return _err(404, "case not found")
        # SAFETY: minors require explicit guardian proof before verification/reunion
        if row["is_minor"] and not v.guardian_proof:
            db.log_event(con, case_id, "flagged", "safety",
                         {"reason": "minor_verify_without_guardian"})
            con.commit()
            return _err(403, "guardian proof required to verify a minor")
        con.execute("UPDATE cases SET status='verified', verified_at=?, verified_by=? "
                    "WHERE case_id=?", (db.now_iso(), v.verified_by, case_id))
        db.log_event(con, case_id, "verified", v.verified_by,
                     {"guardian_proof": v.guardian_proof})
        con.commit()
        return {"status": "verified"}
    finally:
        con.close()


# ── notifications ───────────────────────────────────────────────────────────────
@app.get("/notifications")
def list_notifications():
    con = db.connect()
    try:
        rows = [dict(r) for r in con.execute(
            "SELECT notification_id,case_id,target_type,channel,status,created_at "
            "FROM notifications ORDER BY created_at DESC LIMIT 200")]
        return {"items": rows}
    finally:
        con.close()
