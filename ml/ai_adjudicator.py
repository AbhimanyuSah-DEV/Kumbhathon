"""
ai_adjudicator.py — CONNECTED-TIER adjudicator backed by the Anthropic API (Claude).

Two advisory second-opinions for a human officer, both using one multimodal model
(`claude-opus-4-8` by default):
  - compare_faces(img_a, img_b)   -> are these two PHOTOS the same person?
  - compare_records(rec_a, rec_b) -> are these two CASE RECORDS the same person?

Role in the pipeline: the offline text matcher (match.py) is the cheap first pass and
candidate generator. Only when a candidate pair already scores HIGH do we optionally
spend a Claude call to adjudicate it. Both functions return:
    {ok, verdict: same|different|unsure, confidence: 0..1, reason, model}

Hard rules (enforced at the CALL SITE, backend/main.py):
  - minors: PHOTOS are never sent (compare_faces skipped); text data may still be matched.
  - consent: explicit per-request opt-in required before any photo leaves the device.
  - offline core untouched: this is optional and degrades to "disabled" with no key.

This module is a thin, stateless adapter:
  - Auth via ANTHROPIC_API_KEY (.env, gitignored); model via ANTHROPIC_MODEL.
  - No key -> enabled() is False and the compare_* functions return a disabled result.
  - Claude reliably emits the requested JSON; a defensive parser is the safety net.
"""
from __future__ import annotations

import base64
import json
import os
import re
from pathlib import Path
from typing import Optional

_DEFAULT_MODEL = "claude-opus-4-8"
_ENV_LOADED = False
_client = None


def _load_env() -> None:
    """Make ANTHROPIC_* available regardless of how uvicorn was launched."""
    global _ENV_LOADED
    if _ENV_LOADED:
        return
    _ENV_LOADED = True
    if os.environ.get("ANTHROPIC_API_KEY"):
        return
    root = Path(__file__).resolve().parent.parent
    env_path = root / ".env"
    try:
        from dotenv import load_dotenv  # type: ignore
        load_dotenv(env_path)
        if os.environ.get("ANTHROPIC_API_KEY"):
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
    return os.environ.get("ANTHROPIC_API_KEY") or None


def model_name() -> str:
    _load_env()
    return os.environ.get("ANTHROPIC_MODEL") or _DEFAULT_MODEL


def enabled() -> bool:
    """True only when an Anthropic key is configured — feature is off otherwise."""
    return bool(_api_key())


def _get_client():
    global _client
    if _client is None:
        import anthropic
        _client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from env
    return _client


_VERDICTS = ("same", "different", "unsure")

_SYSTEM = (
    "You are a careful forensic assistant helping reunite a missing person with their "
    "family at a mass gathering. You are an ADVISORY second opinion for a human officer "
    "— you never make the final decision. Be conservative: when the evidence is weak, "
    "ambiguous, or low-quality, answer 'unsure' rather than guessing. "
    "Reply with ONLY one compact JSON object and nothing else: "
    '{"verdict":"same|different|unsure","confidence":<0.0-1.0>,"reason":"<one short sentence>"}'
)


def _extract_verdict(text: str) -> dict:
    """Parse the model's reply defensively (Claude usually returns clean JSON)."""
    raw = (text or "").strip()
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
    low = raw.lower()
    verdict = "unsure"
    if re.search(r"\bdifferent\b|\bnot the same\b|\bdo(?:es)? not match\b", low):
        verdict = "different"
    elif re.search(r"\bsame (?:person|individual)\b|\bthey match\b|\bis a match\b", low):
        verdict = "same"
    cm = re.search(r"confidence[\"']?\s*[:=]?\s*([01](?:\.\d+)?)", low)
    return {"verdict": verdict, "confidence": float(cm.group(1)) if cm else None,
            "reason": raw[:300]}


def _ask(content: list, timeout: float = 60.0) -> dict:
    """Send a user turn to Claude and parse a verdict. Never raises."""
    if not enabled():
        return {"ok": False, "status": "disabled",
                "reason": "ANTHROPIC_API_KEY not set; AI adjudication is off"}
    model = model_name()
    try:
        import anthropic
        client = _get_client().with_options(timeout=timeout)
        resp = client.messages.create(
            model=model, max_tokens=2048, system=_SYSTEM,
            thinking={"type": "adaptive"}, output_config={"effort": "medium"},
            messages=[{"role": "user", "content": content}])
        if resp.stop_reason == "refusal":
            return {"ok": False, "status": "refusal", "reason": "model declined the request"}
        text = "".join(b.text for b in resp.content if getattr(b, "type", None) == "text")
    except anthropic.AuthenticationError:
        return {"ok": False, "status": "error", "reason": "invalid Anthropic API key"}
    except Exception as e:  # noqa: BLE001 — PII-free: surface only the type
        return {"ok": False, "status": "error", "reason": f"Claude call failed: {type(e).__name__}"}
    return {"ok": True, "model": model, **_extract_verdict(text)}


def compare_faces(image_a: bytes, image_b: bytes,
                  mime_a: str = "image/jpeg", mime_b: str = "image/jpeg",
                  hint: Optional[str] = None, timeout: float = 60.0) -> dict:
    """Compare two face photos. Returns a verdict dict (see module docstring)."""
    def img(data: bytes, mime: str) -> dict:
        return {"type": "image", "source": {"type": "base64", "media_type": mime,
                                            "data": base64.standard_b64encode(data).decode()}}
    content = [
        {"type": "text", "text": "Photograph A:"}, img(image_a, mime_a),
        {"type": "text", "text": "Photograph B:"}, img(image_b, mime_b),
        {"type": "text", "text": "Do these two photographs show the SAME individual?"
                                 + (f" Context (do not over-rely on it): {hint}" if hint else "")},
    ]
    return _ask(content, timeout=timeout)


def compare_records(rec_a: dict, rec_b: dict, timeout: float = 60.0) -> dict:
    """Compare two case RECORDS (user data) — names, ages, locations, descriptions."""
    fields = ("name", "gender", "age_band", "language", "languages", "state", "district",
              "last_seen_location", "physical_description", "clothing", "medical_notes")

    def fmt(r: dict) -> str:
        return "\n".join(f"  {k}: {r.get(k)}" for k in fields if r.get(k))
    content = [{"type": "text", "text":
        "Two missing/found case records were filed at different help centres. Could they "
        "describe the SAME person (allow for typos, transliteration, partial info)?\n\n"
        f"RECORD A:\n{fmt(rec_a)}\n\nRECORD B:\n{fmt(rec_b)}"}]
    return _ask(content, timeout=timeout)
