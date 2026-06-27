"""
face.py — face enrollment + search. TEMPLATES ONLY (never raw images in the registry
or across sync). Pre-trained, no training.

Design:
  - The raw uploaded image is stored LOCAL + ENCRYPTED (XOR-with-keystream from a
    key in env FACE_ENC_KEY; symmetric, local-only — a real deployment would use a
    KMS/age, but this keeps the offline node self-contained and never ships raw bytes).
  - A face TEMPLATE vector is computed with InsightFace if importable; otherwise a
    deterministic 128-d hashed-pixel embedding stand-in is used so the pipeline and
    /search/face still function fully offline on Python builds without insightface.
    `template_backend()` reports which ran.
  - Only the template (a BLOB) is stored in cases.face_template and only the template
    crosses the sync boundary. Raw image path is stored in cases.photo_ref.
  - On reunification the raw image is purged (purge_raw()).

Cosine similarity over templates powers POST /search/face and the community
report-found auto-match.
"""
from __future__ import annotations

import hashlib
import os
import sqlite3
import struct
from pathlib import Path
from typing import Optional

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
MEDIA_DIR = Path(os.environ.get("MEDIA_DIR") or ROOT / "backend" / "_media")
MEDIA_DIR.mkdir(parents=True, exist_ok=True)

_insight_app = None
_BACKEND: Optional[str] = None


def _enc_key() -> bytes:
    # local-only at-rest key; defaults to a per-machine derived key if unset.
    k = os.environ.get("FACE_ENC_KEY")
    if not k:
        k = "crowdos-local-" + str(ROOT)
    return hashlib.sha256(k.encode()).digest()


def _xor_stream(data: bytes, key: bytes) -> bytes:
    # keystream = sha256(key || counter); XOR — symmetric, local-at-rest obfuscation.
    out = bytearray(len(data))
    block = 0
    i = 0
    while i < len(data):
        ks = hashlib.sha256(key + struct.pack(">Q", block)).digest()
        for b in ks:
            if i >= len(data):
                break
            out[i] = data[i] ^ b
            i += 1
        block += 1
    return bytes(out)


def _try_insightface():
    global _insight_app
    if _insight_app is not None:
        return _insight_app
    if os.environ.get("FACE_FORCE_STUB", "").lower() in ("1", "true", "yes"):
        return None
    try:
        from insightface.app import FaceAnalysis  # heavy; optional
        app = FaceAnalysis(name="buffalo_l", providers=["CPUExecutionProvider"])
        app.prepare(ctx_id=-1, det_size=(640, 640))
        _insight_app = app
        return app
    except Exception:
        return None


def template_backend() -> str:
    global _BACKEND
    if _BACKEND is None:
        _BACKEND = "insightface" if _try_insightface() is not None else "hashed-stub"
    return _BACKEND


def _hashed_template(image_bytes: bytes) -> np.ndarray:
    """Deterministic 128-d stand-in embedding from raw bytes (offline fallback).
    NOT a real face recognizer — it gives a stable, comparable vector so the
    template plumbing + /search/face work without insightface installed."""
    dim = 128
    v = np.zeros(dim, dtype="float32")
    # fold the byte stream into buckets via rolling hash
    step = max(1, len(image_bytes) // (dim * 8) or 1)
    for i in range(0, len(image_bytes), step):
        chunk = image_bytes[i:i + step]
        h = int.from_bytes(hashlib.md5(chunk).digest()[:4], "big")
        v[h % dim] += 1.0
    n = np.linalg.norm(v)
    return v / n if n else v


def compute_template(image_bytes: bytes) -> Optional[np.ndarray]:
    app = _try_insightface()
    if app is not None:
        try:
            import numpy as _np
            import cv2  # part of insightface deps
            arr = cv2.imdecode(_np.frombuffer(image_bytes, _np.uint8), cv2.IMREAD_COLOR)
            faces = app.get(arr)
            if not faces:
                return None
            emb = faces[0].normed_embedding.astype("float32")
            return emb
        except Exception:
            return None
    return _hashed_template(image_bytes)


def enroll(con: sqlite3.Connection, case_id: str, image_bytes: bytes) -> dict:
    """Store encrypted raw image LOCAL-only + compute & store the template BLOB."""
    template = compute_template(image_bytes)
    # encrypt + persist raw locally (never synced, never returned)
    enc = _xor_stream(image_bytes, _enc_key())
    raw_path = MEDIA_DIR / f"{case_id}.enc"
    raw_path.write_bytes(enc)
    has_template = template is not None
    con.execute(
        "UPDATE cases SET photo_ref=?, face_template=? WHERE case_id=?",
        (str(raw_path), template.tobytes() if has_template else None, case_id))
    con.commit()
    return {"ok": True, "has_template": has_template, "template_backend": template_backend()}


def _load_template(blob: Optional[bytes]) -> Optional[np.ndarray]:
    if not blob:
        return None
    return np.frombuffer(blob, dtype="float32")


def search(con: sqlite3.Connection, image_bytes: bytes, top_k: int = 5) -> list[dict]:
    """Rank enrolled templates against a query image. Returns [{case_id,score,...}]."""
    q = compute_template(image_bytes)
    if q is None:
        return []
    qn = np.linalg.norm(q)
    if qn:
        q = q / qn
    rows = con.execute(
        "SELECT case_id, age_band, found_at_center, reporting_center, face_template "
        "FROM cases WHERE face_template IS NOT NULL").fetchall()
    out = []
    for r in rows:
        t = _load_template(r["face_template"])
        if t is None or t.shape != q.shape:
            continue
        score = float(np.dot(q, t))
        out.append({
            "case_id": r["case_id"],
            "score": round(score, 4),
            "found_at_center": r["found_at_center"] or r["reporting_center"],
            "why": ["face"],
        })
    out.sort(key=lambda d: d["score"], reverse=True)
    return out[:top_k]


def load_raw(con: sqlite3.Connection, case_id: str) -> Optional[bytes]:
    """Decrypt and return a case's raw image bytes for LOCAL use only.

    Used by the connected-tier vision adjudicator. The bytes are decrypted in
    memory and handed to the caller; they are never written back unencrypted and
    never returned over a public endpoint. Returns None if no image is enrolled."""
    row = con.execute("SELECT photo_ref FROM cases WHERE case_id=?", (case_id,)).fetchone()
    if not row or not row["photo_ref"]:
        return None
    p = Path(row["photo_ref"])
    if not p.exists():
        return None
    try:
        return _xor_stream(p.read_bytes(), _enc_key())
    except Exception:
        return None


def purge_raw(con: sqlite3.Connection, case_id: str) -> None:
    """On reunification: delete the encrypted raw image (template may remain)."""
    row = con.execute("SELECT photo_ref FROM cases WHERE case_id=?", (case_id,)).fetchone()
    if row and row["photo_ref"]:
        try:
            Path(row["photo_ref"]).unlink(missing_ok=True)
        except Exception:
            pass
        con.execute("UPDATE cases SET photo_ref=NULL WHERE case_id=?", (case_id,))
        con.commit()
