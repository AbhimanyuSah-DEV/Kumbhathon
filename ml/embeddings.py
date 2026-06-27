"""
embeddings.py — turn a case record into a text vector. PRE-TRAINED ONLY.

Two interchangeable backends, auto-selected at runtime:

  LIGHT  (default, NO download, always works offline):
     char-ngram TF-IDF (scikit-learn if present, else a tiny pure-python hashing
     fallback) over  name + physical_description + last_seen_location.
     Robust to transliteration noise / typos because it is sub-word.

  HEAVY  (only if `sentence-transformers` import AND the LaBSE model are available):
     LaBSE sentence embeddings (`sentence-transformers/LaBSE`) — multilingual,
     pre-trained. We never fine-tune; we only encode + cosine-compare.

`build_corpus_vectors()` returns an L2-normalised matrix so cosine == dot product.
The active backend name is exposed via `active_backend()`  ("tfidf" | "labse").
"""
from __future__ import annotations

import os
import numpy as np
from typing import Optional

# ── record -> text ────────────────────────────────────────────────────────────
_TEXT_FIELDS = ("name", "physical_description", "last_seen_location")


def record_text(rec: dict) -> str:
    """Concatenate the free-text identity fields. Missing fields are simply skipped
    (never penalised) — handles the 15% no-name rows."""
    parts = [str(rec[f]).strip() for f in _TEXT_FIELDS if rec.get(f)]
    return " | ".join(parts).lower()


# ── backend selection ──────────────────────────────────────────────────────────
_FORCE_LIGHT = os.environ.get("MATCHER_LIGHT", "").lower() in ("1", "true", "yes")
_LABSE_MODEL = os.environ.get("LABSE_MODEL", "sentence-transformers/LaBSE")
_backend: Optional[str] = None
_st_model = None  # cached SentenceTransformer


def _try_load_labse():
    """Return a loaded SentenceTransformer or None (no internet / not installed)."""
    global _st_model
    if _st_model is not None:
        return _st_model
    if _FORCE_LIGHT:
        return None
    try:
        from sentence_transformers import SentenceTransformer  # heavy import
    except Exception:
        return None
    try:
        # local_files_only first so we never hang on a missing network; if the
        # model isn't cached yet, fall back to a normal load (which may download).
        try:
            _st_model = SentenceTransformer(_LABSE_MODEL, local_files_only=True)
        except Exception:
            if os.environ.get("MATCHER_ALLOW_DOWNLOAD", "").lower() in ("1", "true", "yes"):
                _st_model = SentenceTransformer(_LABSE_MODEL)
            else:
                return None
        return _st_model
    except Exception:
        return None


def active_backend() -> str:
    """Decide once which backend is live."""
    global _backend
    if _backend is None:
        _backend = "labse" if _try_load_labse() is not None else "tfidf"
    return _backend


# ── HEAVY: LaBSE ────────────────────────────────────────────────────────────────
def _labse_vectors(texts: list[str]) -> np.ndarray:
    model = _try_load_labse()
    vecs = model.encode(texts, normalize_embeddings=True, show_progress_bar=False,
                        convert_to_numpy=True)
    return vecs.astype("float32")


# ── LIGHT: char-ngram TF-IDF ─────────────────────────────────────────────────────
class _TfidfBackend:
    """Char (3,5)-gram TF-IDF. Uses sklearn when available; otherwise a compact
    pure-numpy hashing vectoriser so the light path NEVER needs sklearn either."""

    def __init__(self) -> None:
        self._sk = None
        self._dim = 4096  # hashing fallback dim

    def fit_transform(self, texts: list[str]) -> np.ndarray:
        try:
            from sklearn.feature_extraction.text import TfidfVectorizer
            self._sk = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5),
                                       min_df=1, sublinear_tf=True)
            m = self._sk.fit_transform(texts).astype("float32").toarray()
            return _l2(m)
        except Exception:
            return _l2(np.vstack([self._hash_vec(t) for t in texts]))

    def transform(self, texts: list[str]) -> np.ndarray:
        if self._sk is not None:
            return _l2(self._sk.transform(texts).astype("float32").toarray())
        return _l2(np.vstack([self._hash_vec(t) for t in texts]))

    def _hash_vec(self, text: str) -> np.ndarray:
        v = np.zeros(self._dim, dtype="float32")
        t = f"  {text}  "
        for n in (3, 4, 5):
            for i in range(len(t) - n + 1):
                g = t[i:i + n]
                h = hash(g) % self._dim
                v[h] += 1.0
        return v


def _l2(m: np.ndarray) -> np.ndarray:
    n = np.linalg.norm(m, axis=1, keepdims=True)
    n[n == 0] = 1.0
    return (m / n).astype("float32")


# ── public corpus builder ────────────────────────────────────────────────────────
class CorpusVectors:
    """Holds the vector matrix + the fitted light backend (for query-time transform)."""

    def __init__(self, matrix: np.ndarray, backend: str, tfidf: Optional[_TfidfBackend]):
        self.matrix = matrix
        self.backend = backend
        self._tfidf = tfidf

    def encode_one(self, rec: dict) -> np.ndarray:
        text = record_text(rec)
        if self.backend == "labse":
            return _labse_vectors([text])[0]
        return self._tfidf.transform([text])[0]


def build_corpus_vectors(records: list[dict]) -> CorpusVectors:
    """Vectorise every record once. Returns a CorpusVectors with an L2-normalised
    matrix aligned to `records` order."""
    texts = [record_text(r) for r in records]
    if active_backend() == "labse":
        return CorpusVectors(_labse_vectors(texts), "labse", None)
    tb = _TfidfBackend()
    return CorpusVectors(tb.fit_transform(texts), "tfidf", tb)
