"""
Phase 2 — live end-to-end demo through the real API (no deps; stdlib urllib).
Requires the backend running:  uvicorn backend.main:app --port 8000
Usage:  python scripts/demo_path.py
"""
import json, urllib.request, urllib.error

BASE = "http://127.0.0.1:8000"


def _call(req):
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        print("  HTTP", e.code, e.read().decode()[:300])
        raise


def post(path, body):
    return _call(urllib.request.Request(
        BASE + path, data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json"}, method="POST"))


def get(path):
    return _call(urllib.request.Request(BASE + path))


def fnum(x):
    return f"{x:.2f}" if isinstance(x, (int, float)) else str(x)


print("=" * 64)
print("  PHASE 2 LIVE DEMO  --  cross-center match via the real API")
print("=" * 64)

# 1. Family files a MISSING report at Center B
missing = post("/cases", {
    "type": "missing", "name": "Anjali Deshpande", "gender": "Female", "age_band": "41-60",
    "language": "Marathi", "last_seen_location": "Kushavart Kund",
    "reporting_center": "Trimbakeshwar Kho-Ya-Paya Kendra",
    "physical_description": "woman in a blue saree, mangalsutra, small mole on left cheek"})
print(f"\n[Center B] family reports MISSING -> {missing['case_id']}  (Anjali Deshpande)")

# 2. Volunteer logs a FOUND person at Center A (different center, typo'd name)
found = post("/cases", {
    "type": "found", "name": "Anjli Deshpande", "gender": "Female", "age_band": "41-60",
    "language": "Marathi", "last_seen_location": "Kushavart Kund",
    "found_at_center": "Adgaon Kho-Ya-Paya",
    "physical_description": "lady in blue saree, mole on cheek, looks lost"})
print(f"[Center A] volunteer logs FOUND   -> {found['case_id']}  (Anjli Deshpande)")

# 3. Does the engine link them across centers?
res = get(f"/match/{found['case_id']}")
cands = res.get("candidates", [])
print(f"\n[MATCH] /match/{found['case_id']} -> {len(cands)} candidate(s)")
rank = None
for i, c in enumerate(cands[:5], 1):
    hit = c.get("case_id") == missing["case_id"]
    if hit:
        rank = i
    print(f"   #{i}  {c.get('case_id')}  score={fnum(c.get('score'))}  "
          f"why={c.get('why')}{'   <== the missing report' if hit else ''}")
print("RESULT:", f"linked at rank #{rank}" if rank else "NOT in top-5")

# 4. Community: Good Samaritan reports a lost person -> nearest center + dispatch
print("\n" + "-" * 64)
print("  Community-Assisted Reporting -- 'Report Someone Who Is Lost'")
print("-" * 64)
cl = post("/community/report-lost", {
    "reporter_role": "samaritan", "report_lat": 20.0075, "report_lng": 73.8300,
    "age_band": "71-80", "gender": "Male", "language": "Bhojpuri",
    "clothing": "white kurta", "medical_notes": "appears confused"})
nc = cl.get("nearest_center") or {}
asn = cl.get("assignment") or {}
print(f"case        : {cl.get('case_id')}  (origin={cl.get('origin')})")
print(f"nearest ctr : {nc.get('name')}  ({nc.get('distance_m')} m)")
print(f"zone        : {cl.get('zone')}")
print(f"dispatch    : volunteer #{asn.get('volunteer_id')} "
      f"status={asn.get('status')} eta={asn.get('eta_minutes')}min")
print(f"status      : {cl.get('status')}")
print("\nOK -- live integration demo complete.")
