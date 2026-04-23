import re
from typing import List

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

try:
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.metrics.pairwise import cosine_similarity
    import numpy as np
    SKLEARN_AVAILABLE = True
except ImportError:
    SKLEARN_AVAILABLE = False

router = APIRouter()

STOPWORDS = {
    "and", "the", "for", "are", "with", "you", "our", "this", "that", "will",
    "have", "from", "they", "their", "your", "about", "into", "more", "also",
    "been", "its", "not", "all", "can", "who", "what", "when", "where", "how",
    "but", "was", "were", "has", "had",
}


class JDMatchRequest(BaseModel):
    resume_text: str
    jd_text: str


class JDMatchResponse(BaseModel):
    match_score: float
    missing_keywords: List[str]
    matched_keywords: List[str]
    matched_count: int
    total_jd_keywords: int
    suggestion: str


def _extract_keywords(text: str) -> set:
    words = re.findall(r"\b[a-zA-Z]{3,}\b", text.lower())
    return {w for w in words if w not in STOPWORDS}


def _get_suggestion(score: float) -> str:
    if score >= 75:
        return "Strong match! Minor adjustments needed."
    if score >= 50:
        return "Moderate match. Add missing keywords to improve your score."
    return "Low match. Tailor your resume significantly for this role."


def _rank_keywords_by_tfidf(keywords: set, reference_text: str, corpus_text: str) -> List[str]:
    if not keywords:
        return []
    # vocabulary must be a sorted list (deterministic) or a dict — never a bare set,
    # as sets are unordered and TfidfVectorizer rejects them in some sklearn versions.
    vocab_list = sorted(keywords)
    vectorizer = TfidfVectorizer(
        stop_words="english",
        ngram_range=(1, 2),
        max_features=500,
        vocabulary=vocab_list,
    )
    try:
        tfidf_matrix = vectorizer.fit_transform([reference_text, corpus_text])
    except ValueError:
        return sorted(keywords)
    feature_names = vectorizer.get_feature_names_out()
    scores = tfidf_matrix[0].toarray()[0]
    ranked = sorted(zip(feature_names, scores), key=lambda x: x[1], reverse=True)
    return [word for word, score in ranked if score > 0] or sorted(keywords)


@router.post("/match-jd", response_model=JDMatchResponse)
async def match_jd(request: JDMatchRequest):
    if not SKLEARN_AVAILABLE:
        raise HTTPException(
            status_code=503,
            detail="JD matching service unavailable — install scikit-learn",
        )

    resume_text = request.resume_text.strip()
    jd_text = request.jd_text.strip()

    if not resume_text or not jd_text:
        raise HTTPException(status_code=400, detail="resume_text and jd_text must not be empty.")

    vectorizer = TfidfVectorizer(
        stop_words="english",
        ngram_range=(1, 2),
        max_features=500,
    )
    try:
        tfidf_matrix = vectorizer.fit_transform([resume_text, jd_text])
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=f"Vectorization failed: {str(exc)}")

    similarity = cosine_similarity(tfidf_matrix[0], tfidf_matrix[1])[0][0]
    match_score = round(float(similarity) * 100, 1)

    jd_keywords = _extract_keywords(jd_text)
    resume_keywords = _extract_keywords(resume_text)

    missing_set = jd_keywords - resume_keywords
    matched_set = jd_keywords & resume_keywords

    missing_keywords = _rank_keywords_by_tfidf(missing_set, jd_text, resume_text)[:20]
    matched_keywords = _rank_keywords_by_tfidf(matched_set, jd_text, resume_text)[:20]

    return JDMatchResponse(
        match_score=match_score,
        missing_keywords=missing_keywords,
        matched_keywords=matched_keywords,
        matched_count=len(matched_set),
        total_jd_keywords=len(jd_keywords),
        suggestion=_get_suggestion(match_score),
    )


@router.post("/match-jd/quick", response_model=dict)
async def match_jd_quick(request: JDMatchRequest):
    resume_text = request.resume_text.strip()
    jd_text = request.jd_text.strip()

    if not resume_text or not jd_text:
        raise HTTPException(status_code=400, detail="resume_text and jd_text must not be empty.")

    jd_keywords = _extract_keywords(jd_text)
    resume_keywords = _extract_keywords(resume_text)

    if not jd_keywords:
        raise HTTPException(status_code=422, detail="No usable keywords found in jd_text.")

    matched_set = jd_keywords & resume_keywords
    missing_set = jd_keywords - resume_keywords

    match_score = round(len(matched_set) / len(jd_keywords) * 100, 1)

    return {
        "match_score": match_score,
        "missing_keywords": sorted(missing_set)[:20],
        "matched_keywords": sorted(matched_set)[:20],
        "matched_count": len(matched_set),
        "total_jd_keywords": len(jd_keywords),
        "suggestion": _get_suggestion(match_score),
        "source": "local",
    }
