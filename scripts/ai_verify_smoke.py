"""
Smoke test for the Claude (Anthropic) AI adjudicator endpoint POST /match/{id}/ai-verify.
Requires the backend running with ANTHROPIC_API_KEY set in .env:
    MATCHER_LIGHT=1 uvicorn backend.main:app --port 8000
Usage:  python scripts/ai_verify_smoke.py

Proves: a HIGH-scoring cross-center pair gets BOTH a DATA verdict (user records) and a
FACE verdict (photos), with the photo guards intact (consent + minors).
Uses S1.jpg / S2.jpg from the project root as the two photos if present.
"""
import json, struct, time, zlib, urllib.request, urllib.error, uuid
from pathlib import Path

BASE = "http://127.0.0.1:8000"
ROOT = Path(__file__).resolve().parent.parent


def _png(rgb, w=96, h=96):
    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)
    ihdr = struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)
    idat = zlib.compress((b"\x00" + bytes(rgb) * w) * h)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", idat) + chunk(b"IEND", b"")


def img_bytes(name, fallback_rgb):
    p = ROOT / name
    if p.exists():
        return p.read_bytes(), "image/jpeg"
    return _png(fallback_rgb), "image/png"


def call(path, method="GET", body=None):
    data = json.dumps(body).encode() if body is not None else None
    h = {"Content-Type": "application/json"} if data else {}
    req = urllib.request.Request(BASE + path, data=data, headers=h, method=method)
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"{}")


def upload(case_id, data, mime):
    bnd = "----b" + uuid.uuid4().hex
    body = (f"--{bnd}\r\nContent-Disposition: form-data; name=\"image\"; filename=\"f\"\r\n"
            f"Content-Type: {mime}\r\n\r\n").encode() + data + f"\r\n--{bnd}--\r\n".encode()
    req = urllib.request.Request(f"{BASE}/cases/{case_id}/photo", data=body, method="POST",
                                 headers={"Content-Type": f"multipart/form-data; boundary={bnd}"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read())


for _ in range(40):
    try:
        urllib.request.urlopen(BASE + "/dashboard/stats", timeout=3); break
    except Exception:
        time.sleep(0.5)

print("=" * 64)
print("  AI ADJUDICATOR (Claude) SMOKE TEST  --  /match/{id}/ai-verify")
print("=" * 64)

m = call("/cases", "POST", {"type": "missing", "name": "Anjali Deshpande", "gender": "Female",
         "age_band": "41-60", "language": "Marathi", "last_seen_location": "Kushavart Kund",
         "reporting_center": "Trimbakeshwar Kho-Ya-Paya Kendra",
         "physical_description": "blue saree, mole on left cheek"})[1]
f = call("/cases", "POST", {"type": "found", "name": "Anjli Deshpande", "gender": "Female",
         "age_band": "41-60", "language": "Marathi", "last_seen_location": "Kushavart Kund",
         "found_at_center": "Adgaon Kho-Ya-Paya", "physical_description": "lady in blue saree, mole on cheek"})[1]
print(f"\nadult pair: missing={m['case_id']}  found={f['case_id']}")

ia, ma = img_bytes("S1.jpg", (180, 120, 90))
ib, mb = img_bytes("S2.jpg", (182, 118, 92))
upload(m["case_id"], ia, ma); upload(f["case_id"], ib, mb)
print(f"photos enrolled (S1.jpg/S2.jpg if present)")

st, r = call(f"/match/{f['case_id']}/ai-verify", "POST", {"candidate_id": m["case_id"], "consent": True})
print(f"\n[consent=true] HTTP {st}  text_score={r.get('text_score')}")
print(f"   DATA: {json.dumps(r.get('data'), ensure_ascii=False)}")
print(f"   FACE: {json.dumps(r.get('face'), ensure_ascii=False)}")

st, r = call(f"/match/{f['case_id']}/ai-verify", "POST", {"candidate_id": m["case_id"], "consent": False})
print(f"\n[consent=false] HTTP {st}  (data should still run; face skipped)")
print(f"   DATA verdict: {r.get('data', {}).get('verdict')}   FACE: {r.get('face', {}).get('status')} - {r.get('face', {}).get('reason')}")

m2 = call("/cases", "POST", {"type": "missing", "name": "Baby Kale", "gender": "Female",
          "age_band": "0-12", "language": "Marathi", "last_seen_location": "Ramkund",
          "reporting_center": "Trimbakeshwar Kho-Ya-Paya Kendra"})[1]
f2 = call("/cases", "POST", {"type": "found", "name": "Baby Kale", "gender": "Female",
          "age_band": "0-12", "language": "Marathi", "last_seen_location": "Ramkund",
          "found_at_center": "Adgaon Kho-Ya-Paya"})[1]
upload(m2["case_id"], ia, ma); upload(f2["case_id"], ib, mb)
st, r = call(f"/match/{f2['case_id']}/ai-verify", "POST", {"candidate_id": m2["case_id"], "consent": True})
print(f"\n[minor pair] HTTP {st}  (face must be skipped; data may still run)")
print(f"   DATA verdict: {r.get('data', {}).get('verdict')}   FACE: {r.get('face', {}).get('status')} - {r.get('face', {}).get('reason')}")

print("\nOK -- AI adjudicator smoke test complete.")
