"""
vision_adjudicator.py — CONNECTED-TIER ONLY face-pair adjudicator (Gemini API).

Role in the pipeline: the offline text matcher (match.py) is the cheap first pass.
Only when a candidate pair already scores HIGH do we optionally spend one cloud
vision call to compare the two photos and return an ADVISORY verdict for a human.

  text matcher (offline) --score>=band--> [this module] --> {verdict, confidence, reason}
                                                              annotates a candidate; never auto-reunites

Hard rules enforced at the CALL SITE (backend/main.py), not here:
  - minors: photos are NEVER sent (text-only); this module is skipped entirely.
  - consent: an explicit per-request consent flag is required.
  - offline core is untouched: this is optional and degrades to "disabled".

This module itself is a thin, stateless provider adapter:
  - Reads GEMINI_API_KEY / GEMINI_VISION_MODEL from the environment (.env, gitignored).
  - No key  -> enabled() is False and compare_faces() returns a disabled result.
  - Uses stdlib urllib only (no SDK dependency); auth via the x-goog-api-key header.
  - Gemma models do not honour forced-JSON output, so we parse defensively.
"""
from __future__ import annotations

import base64
import json
import os
import re
import urllib.error
import urllib.request
from pathlib import Path
from typing import Optional

_API = "https://generativelanguage.googleapis.com/v1beta/models"
_DEFAULT_MODEL = "gemma-4-31b-it"
_ENV_LOADED = False


def _load_env() -> None:
    """Make GEMINI_* available regardless of how uvicorn was launched.
    Prefers python-dotenv if installed; falls back to a minimal .env parser.
    Never overrides values already present in the real environment."""
    global _ENV_LOADED
    if _ENV_LOADED:
        return
    _ENV_LOADED = True
    if os.environ.get("GEMINI_API_KEY"):
        return
    root = Path(__file__).resolve().parent.parent
    env_path = root / ".env"
    try:
        from dotenv import load_dotenv  # type: ignore
        load_dotenv(env_path)
        if os.environ.get("GEMINI_API_KEY"):
            return
    except Exception:
        pass
    if not env_path.exists():
        return
    for line in env_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        k, v = k.strip(), v.strip().strip('"').strip("'")
        if k and k not in os.environ:
            os.environ[k] = v


def _api_key() -> Optional[str]:
    _load_env()
    return os.environ.get("GEMINI_API_KEY") or None


def model_name() -> str:
    _load_env()
    return os.environ.get("GEMINI_VISION_MODEL") or _DEFAULT_MODEL


def enabled() -> bool:
    """True only when a key is configured — the whole feature is off otherwise."""
    return bool(_api_key())


_PROMPT = (
    "You are a careful forensic assistant helping reunite a missing person with their "
    "family. Compare the TWO photographs. Decide whether they show the SAME individual.\n"
    "Be conservative: if image quality, angle, or occlusion makes you unsure, say 'unsure'.\n"
    "You are an ADVISORY second opinion for a human officer; you never make the final "
    "decision.\n"
    'Reply with ONLY one compact JSON object and nothing else:\n'
    '{"verdict":"same|different|unsure","confidence":<0.0-1.0>,"reason":"<one short sentence>"}'
)

_VERDICTS = ("same", "different", "unsure")


def _extract_verdict(text: str) -> dict:
    """Parse the model's reply defensively (Gemma adds prose around the JSON)."""
    raw = text.strip()
    # 1) try the first {...} block as JSON
    m = re.search(r"\{.*\}", raw, re.DOTALL)
    if m:
        try:
            obj = json.loads(m.group(0))
            v = str(obj.get("verdict", "")).lower().strip()
            if v in _VERDICTS:
                conf = obj.get("confidence")
                try:
                    conf = max(0.0, min(1.0, float(conf)))
                except (TypeError, ValueError):
                    conf = None
                return {"verdict": v, "confidence": conf,
                        "reason": str(obj.get("reason", "")).strip()[:300]}
        except json.JSONDecodeError:
            pass
    # 2) keyword fallback — scan prose for a verdict word
    low = raw.lower()
    verdict = "unsure"
    if re.search(r"\bdifferent\b|\bnot the same\b|\bdo(?:es)? not match\b", low):
        verdict = "different"
    elif re.search(r"\bsame (?:person|individual)\b|\bthey match\b|\bis a match\b", low):
        verdict = "same"
    cm = re.search(r"confidence[\"']?\s*[:=]?\s*([01](?:\.\d+)?)", low)
    conf = float(cm.group(1)) if cm else None
    return {"verdict": verdict, "confidence": conf, "reason": raw[:300]}


def compare_faces(image_a: bytes, image_b: bytes,
                  mime_a: str = "image/jpeg", mime_b: str = "image/jpeg",
                  hint: Optional[str] = None, timeout: float = 60.0) -> dict:
    """Compare two face images. Returns:
        {ok, verdict, confidence, reason, model}                 on success
        {ok: False, status: 'disabled'|'error', reason}          otherwise
    Raises nothing — failures are returned, so the caller degrades gracefully."""
    key = _api_key()
    if not key:
        return {"ok": False, "status": "disabled",
                "reason": "GEMINI_API_KEY not set; vision adjudication is off"}
    model = model_name()
    prompt = _PROMPT + (f"\nContext (do not over-rely on it): {hint}" if hint else "")
    gen_cfg: dict = {"temperature": 0.0, "maxOutputTokens": 1024}
    # Gemini models support native structured output -> clean JSON + real confidence.
    # Gemma models reject responseSchema, so they fall back to the defensive parser.
    if model.lower().startswith("gemini"):
        gen_cfg["responseMimeType"] = "application/json"
        gen_cfg["responseSchema"] = {
            "type": "OBJECT",
            "properties": {
                "verdict": {"type": "STRING", "enum": list(_VERDICTS)},
                "confidence": {"type": "NUMBER"},
                "reason": {"type": "STRING"},
            },
            "required": ["verdict", "confidence", "reason"],
        }
        gen_cfg["thinkingConfig"] = {"thinkingBudget": 0}  # skip thinking; faster + cheaper
    body = {"contents": [{"parts": [
        {"text": prompt},
        {"inline_data": {"mime_type": mime_a, "data": base64.b64encode(image_a).decode()}},
        {"inline_data": {"mime_type": mime_b, "data": base64.b64encode(image_b).decode()}},
    ]}], "generationConfig": gen_cfg}
    req = urllib.request.Request(
        f"{_API}/{model}:generateContent",
        data=json.dumps(body).encode(),
        headers={"x-goog-api-key": key, "Content-Type": "application/json"},
        method="POST")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            resp = json.loads(r.read())
    except urllib.error.HTTPError as e:
        # PII-free: surface only the status, not the body.
        return {"ok": False, "status": "error", "reason": f"vision API HTTP {e.code}"}
    except Exception as e:
        return {"ok": False, "status": "error", "reason": f"vision call failed: {type(e).__name__}"}
    try:
        text = resp["candidates"][0]["content"]["parts"][0]["text"]
    except (KeyError, IndexError):
        return {"ok": False, "status": "error", "reason": "vision API returned no content"}
    parsed = _extract_verdict(text)
    return {"ok": True, "model": model, **parsed}
