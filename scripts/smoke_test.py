"""End-to-end smoke test of every backend endpoint (run while uvicorn is up on :8000).
Not shipped as a product file — a dev harness to verify the contract live."""
from __future__ import annotations
import io, json, urllib.request, urllib.error

BASE = "http://127.0.0.1:8000"
PASS, FAIL = 0, 0


def call(method, path, body=None, files=None, expect=200):
    global PASS, FAIL
    url = BASE + path
    data, headers = None, {}
    if files is not None:
        boundary = "----crowdosTEST"
        parts = []
        for name, (fn, content, ctype) in files.items():
            parts.append(f"--{boundary}\r\nContent-Disposition: form-data; name=\"{name}\"; "
                         f"filename=\"{fn}\"\r\nContent-Type: {ctype}\r\n\r\n".encode() + content + b"\r\n")
        parts.append(f"--{boundary}--\r\n".encode())
        data = b"".join(parts)
        headers["Content-Type"] = f"multipart/form-data; boundary={boundary}"
    elif body is not None:
        data = json.dumps(body).encode()
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            code, payload = r.status, r.read().decode()
    except urllib.error.HTTPError as e:
        code, payload = e.code, e.read().decode()
    ok = code == expect
    try:
        parsed = json.loads(payload)
    except Exception:
        parsed = payload
    tag = "PASS" if ok else "FAIL"
    if ok: PASS += 1
    else: FAIL += 1
    short = json.dumps(parsed)[:140] if isinstance(parsed, (dict, list)) else str(parsed)[:140]
    print(f"  [{tag}] {method:4} {path:36} -> {code}  {short}")
    return parsed


print("== CORE ==")
call("GET", "/health")
stats = call("GET", "/dashboard/stats")
assert stats["total"] == 2500, "expected 2500 cases"

# create an adult missing case
created = call("POST", "/cases", {
    "type": "missing", "name": "Test Adult", "gender": "Male", "age_band": "61-70",
    "language": "Hindi", "last_seen_location": "Ramkund Ghat",
    "reporting_center": "Panchavati Center", "physical_description": "old man saffron kurta"})
adult_id = created["case_id"]
assert created["is_minor"] is False
assert created["geocoded"]["lat"] is not None, "adult case should be geocoded"

# create a MINOR missing case -> must be text_only in /found
minor = call("POST", "/cases", {
    "type": "found", "name": "Test Child", "gender": "Female", "age_band": "0-12",
    "language": "Marathi", "reporting_center": "Adgaon Kho-Ya-Paya",
    "physical_description": "child girl pink frock"})
minor_id = minor["case_id"]
assert minor["is_minor"] is True

# bad body -> 422
call("POST", "/cases", {"type": "banana", "gender": "Male"}, expect=422)

# match an existing real case
m = call("GET", "/match/KMP-2027-00015")
assert "candidates" in m
print(f"     match method={m.get('method')}, candidates={len(m['candidates'])}")

# found list + minor safety
fnd = call("GET", "/found?age_band=0-12")
minors_listed = [i for i in fnd["items"] if i["case_id"] == minor_id]
if minors_listed:
    assert minors_listed[0]["display"] == "text_only", "minor must be text_only"
    assert minors_listed[0]["photo_url"] is None, "minor must have no photo_url"
    print("     minor safety: text_only + no photo_url  OK")

# leads -> no PII back
lead = call("POST", "/leads", {"case_id": adult_id, "claimant_relationship": "neighbour",
                               "claimant_contact": "+91 9000000000", "evidence": ["walks with limp"]})
assert set(lead.keys()) == {"lead_id", "status"}, "lead resp must not leak PII"
call("GET", "/leads")

# geo + kml
gc = call("GET", "/geo/centers")
assert gc["type"] == "FeatureCollection"
centers = [f for f in gc["features"] if f["properties"]["kind"] == "center"]
assert len(centers) == 10, f"expected 10 centers, got {len(centers)}"
print(f"     geo: {len(centers)} centers + {len(gc['features'])-len(centers)} chokepoints")
import urllib.request as ur
kml = ur.urlopen(BASE + "/export/kml").read().decode()
assert kml.startswith("<?xml"), "kml header"
print("     kml export OK")

print("\n== COMMUNITY ==")
# photo enroll (tiny fake jpeg bytes) then face search
fake_img = b"\xff\xd8\xff\xe0" + b"CROWDOSFACE" * 50  # not a real jpeg, but bytes flow through
call("POST", f"/cases/{adult_id}/photo", files={"image": ("a.jpg", fake_img, "image/jpeg")})
call("POST", "/search/face", files={"image": ("q.jpg", fake_img, "image/jpeg")})

# centers/nearest
nc = call("GET", "/centers/nearest?lat=20.0067&lng=73.7906")
assert "distance_m" in nc and "route_hint" in nc
print(f"     nearest center: {nc['name']} ({nc['distance_m']} m, {nc['route_hint']})")

# volunteers
vols = call("GET", "/volunteers")
assert len(vols["items"]) >= 6, "demo volunteers seeded"
assert all("contact" not in v for v in vols["items"]), "volunteer contact must not be in list view"
newv = call("POST", "/volunteers", {"name": "Test Vol", "languages": ["Hindi"],
                                    "current_lat": 20.0, "current_lng": 73.78})
call("POST", f"/volunteers/{newv['volunteer_id']}/status", {"status": "busy"})

# community report-lost -> dispatch
rl = call("POST", "/community/report-lost", {
    "reporter_role": "samaritan", "report_lat": 20.0067, "report_lng": 73.7906,
    "age_band": "71-80", "gender": "Male", "language": "Bhojpuri",
    "clothing": "yellow kurta", "identifying_features": "tilak on forehead"})
assert rl["origin"] == "community-lost"
assert rl["nearest_center"] is not None
print(f"     report-lost: status={rl['status']}, assignment={rl['assignment']}")

# community report-lost for a MINOR -> escalation, still dispatched (not auto-reunited)
rlm = call("POST", "/community/report-lost", {
    "reporter_role": "police", "report_lat": 20.015, "report_lng": 73.826,
    "age_band": "0-12", "gender": "Female", "language": "Marathi",
    "identifying_features": "lost child near Adgaon"})
assert rlm["is_minor"] is True

# community report-found -> matcher
rf = call("POST", "/community/report-found", {
    "reporter_role": "samaritan", "report_lat": 19.98, "report_lng": 73.79,
    "age_band": "61-70", "gender": "Male", "language": "Hindi",
    "remarks": "old man confused asking for Ramkund"})
assert rf["origin"] == "community-found"
assert rf["status"] in ("potential_match", "found")
print(f"     report-found: status={rf['status']}, candidates={len(rf['candidates'])}")

# search
sr = call("GET", "/search?q=saffron")
print(f"     search 'saffron': {len(sr['items'])} hits")

# assignments
asg = call("POST", "/assignments", {"case_id": adult_id})
if isinstance(asg, dict) and "assignment_id" in asg:
    call("POST", f"/assignments/{asg['assignment_id']}/status", {"status": "enroute"})
call("GET", "/assignments")

# verify adult (ok), verify minor without guardian (403)
call("POST", f"/cases/{adult_id}/verify", {"verified_by": "volunteer"})
call("POST", f"/cases/{minor_id}/verify", {"verified_by": "volunteer", "guardian_proof": False}, expect=403)
call("POST", f"/cases/{minor_id}/verify", {"verified_by": "police", "guardian_proof": True})

# notifications
nt = call("GET", "/notifications")
print(f"     notifications queued: {len(nt['items'])}")

# geofence rejection
call("POST", "/community/report-lost", {"report_lat": 0.0, "report_lng": 0.0,
                                        "age_band": "18-40", "gender": "Male"}, expect=422)

print(f"\n==== {PASS} passed, {FAIL} failed ====")
import sys
sys.exit(1 if FAIL else 0)
