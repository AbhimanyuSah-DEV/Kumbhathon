"""
Smoke test for the connected-tier vision adjudicator (POST /match/{id}/vision-verify).
Requires the backend running with GEMINI_API_KEY set in .env:
    MATCHER_LIGHT=1 uvicorn backend.main:app --port 8000
Usage:  python scripts/vision_smoke.py

It proves the FULL guarded path:
  - a HIGH-scoring cross-center pair -> photos enrolled -> live verdict
  - consent=false                    -> 403 (blocked before any image leaves)
  - either case a minor              -> 403 (photos never sent for minors)
"""
import json, struct, time, zlib, urllib.request, urllib.error, uuid

BASE = "http://127.0.0.1:8000"


def png(rgb, w=96, h=96):
    def chunk(typ, data):
        return struct.pack(">I", len(data)) + typ + data + struct.pack(">I", zlib.crc32(typ + data) & 0xffffffff)
    ihdr = struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)
    idat = zlib.compress((b"\x00" + bytes(rgb) * w) * h)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", idat) + chunk(b"IEND", b"")


def call(path, method="GET", body=None):
    data = json.dumps(body).encode() if body is not None else None
    h = {"Content-Type": "application/json"} if data else {}
    req = urllib.request.Request(BASE + path, data=data, headers=h, method=method)
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"{}")


def upload_photo(case_id, rgb):
    boundary = "----b" + uuid.uuid4().hex
    img = png(rgb)
    body = (f"--{boundary}\r\nContent-Disposition: form-data; name=\"image\"; "
            f"filename=\"f.png\"\r\nContent-Type: image/png\r\n\r\n").encode() + img + \
        f"\r\n--{boundary}--\r\n".encode()
    req = urllib.request.Request(
        f"{BASE}/cases/{case_id}/photo", data=body, method="POST",
        headers={"Content-Type": f"multipart/form-data; boundary={boundary}"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read())


# wait for backend
for _ in range(40):
    try:
        urllib.request.urlopen(BASE + "/dashboard/stats", timeout=3); break
    except Exception:
        time.sleep(0.5)

print("=" * 64)
print("  VISION ADJUDICATOR SMOKE TEST")
print("=" * 64)

# 1. high-scoring adult cross-center pair (same as the demo)
m = call("/cases", "POST", {"type": "missing", "name": "Anjali Deshpande", "gender": "Female",
         "age_band": "41-60", "language": "Marathi", "last_seen_location": "Kushavart Kund",
         "reporting_center": "Trimbakeshwar Kho-Ya-Paya Kendra"})[1]
f = call("/cases", "POST", {"type": "found", "name": "Anjli Deshpande", "gender": "Female",
         "age_band": "41-60", "language": "Marathi", "last_seen_location": "Kushavart Kund",
         "found_at_center": "Adgaon Kho-Ya-Paya"})[1]
print(f"\nadult pair: missing={m['case_id']}  found={f['case_id']}")

upload_photo(m["case_id"], (180, 120, 90))
upload_photo(f["case_id"], (182, 118, 92))
print("photos enrolled on both")

# 2. guard: no consent -> 403
st, r = call(f"/match/{f['case_id']}/vision-verify", "POST",
             {"candidate_id": m["case_id"], "consent": False})
print(f"\n[guard] no-consent      -> HTTP {st}  {r.get('error') or r}")
assert st == 403, "expected 403 without consent"

# 3. live verdict with consent
st, r = call(f"/match/{f['case_id']}/vision-verify", "POST",
             {"candidate_id": m["case_id"], "consent": True})
print(f"[live]  consent=true    -> HTTP {st}")
print(f"        ok={r.get('ok')} verdict={r.get('verdict')} confidence={r.get('confidence')} "
      f"text_score={r.get('text_score')} model={r.get('model')}")
print(f"        reason: {str(r.get('reason'))[:120]}")

# 4. guard: minors never sent
m2 = call("/cases", "POST", {"type": "missing", "name": "Baby Kale", "gender": "Female",
          "age_band": "0-12", "language": "Marathi", "last_seen_location": "Ramkund",
          "reporting_center": "Trimbakeshwar Kho-Ya-Paya Kendra"})[1]
f2 = call("/cases", "POST", {"type": "found", "name": "Baby Kale", "gender": "Female",
          "age_band": "0-12", "language": "Marathi", "last_seen_location": "Ramkund",
          "found_at_center": "Adgaon Kho-Ya-Paya"})[1]
upload_photo(m2["case_id"], (90, 90, 90)); upload_photo(f2["case_id"], (92, 92, 92))
st, r = call(f"/match/{f2['case_id']}/vision-verify", "POST",
             {"candidate_id": m2["case_id"], "consent": True})
print(f"\n[guard] minor pair      -> HTTP {st}  {r.get('error') or r}")
assert st == 403, "expected 403 for a minor"

print("\nOK -- vision adjudicator smoke test complete.")
