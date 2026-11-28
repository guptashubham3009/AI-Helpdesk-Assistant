import re
from typing import Any, Dict, List, Optional, Tuple

from .security import sanitize_kb_content


_STOPWORDS = {
    "a", "an", "the", "is", "are", "was", "were", "in", "on", "at", "to", "for",
    "of", "and", "or", "my", "me", "i", "it", "this", "that", "how", "do", "can",
    "please", "with", "from", "since", "yesterday", "every", "minutes", "now",
    "there", "has", "have", "what", "also", "raise", "ticket", "again", "stopped",
}


def normalize_hinglish(text: str, config: Dict[str, Any]) -> str:
    normalized = text.lower()
    synonyms = config.get("hinglish_synonyms", {})
    # Replace longest phrases first
    for src in sorted(synonyms.keys(), key=len, reverse=True):
        normalized = re.sub(r"\b" + re.escape(src.lower()) + r"\b", synonyms[src].lower(), normalized)
    return normalized


def _tokenize(text: str) -> set:
    tokens = set(re.findall(r"[a-z0-9\-]+", text.lower()))
    return {t for t in tokens if len(t) > 1 and t not in _STOPWORDS}


def retrieve_kb_article(
    query: str,
    predicted_category: str,
    kb_articles: List[Dict[str, Any]],
    config: Dict[str, Any],
) -> Tuple[Optional[Dict[str, Any]], float, str, bool, List[str]]:
    """
    Retrieve the best matching KB article with a calibrated confidence score.
    Returns (article_or_none, confidence, sanitized_content, was_sanitized, blocked_reasons).
    """
    normalized_query = normalize_hinglish(query, config)
    q_tokens = _tokenize(normalized_query)

    # Guard: Teams slowness is NOT Teams audio/microphone (KB-07) and NOT Laptop slowness (KB-05)
    audio_terms = {"mic", "microphone", "audio", "headset", "speaker", "sound", "hear", "mute"}
    damage_terms = {"spill", "spilled", "coffee", "water", "liquid", "cracked", "broken", "shattered", "damage", "dropped", "burnt", "smoke"}
    display_symptom_terms = {"flicker", "flickering", "screen", "display", "monitor"}
    is_teams_slow_only = (
        "teams" in q_tokens
        and ("slow" in q_tokens or "lag" in q_tokens or "sluggish" in q_tokens)
        and not (q_tokens & audio_terms)
    )
    is_hardware_damage = bool(q_tokens & damage_terms)
    is_display_without_damage = bool(q_tokens & {"flicker", "flickering"}) and not is_hardware_damage

    best_article: Optional[Dict[str, Any]] = None
    best_score = 0.0
    best_sanitized = ""
    best_was_sanitized = False
    best_blocked: List[str] = []

    for article in kb_articles:
        safe_content, was_sanitized, blocked = sanitize_kb_content(article, config)
        art_text = f"{article['title']} {safe_content} {article['category']}"
        art_tokens = _tokenize(art_text)

        if not q_tokens:
            continue

        overlap = q_tokens & art_tokens
        score = len(overlap) / max(len(q_tokens), 1)

        # Category alignment bonus (only when there is real lexical overlap)
        if article["category"] == predicted_category and len(overlap) >= 1:
            score += 0.30

        # Specific domain signal boosts
        if article["id"] == "KB-01" and "vpn" in q_tokens:
            score += 0.35
        elif article["id"] == "KB-02" and ({"password", "locked", "lockout", "forgot"} & q_tokens):
            score += 0.35
        elif article["id"] == "KB-03" and ({"outlook", "syncing", "sync", "mailbox"} & q_tokens):
            score += 0.35
        elif article["id"] == "KB-04" and ({"software", "install", "self", "tool", "license"} & q_tokens):
            score += 0.30
        elif article["id"] == "KB-05":
            if is_hardware_damage or is_teams_slow_only or is_display_without_damage:
                score = 0.15
            elif {"slow", "laptop", "mac", "cpu", "disk", "device-management", "mdm"} & q_tokens:
                if "teams" not in q_tokens:
                    score += 0.35
        elif article["id"] == "KB-06" and ({"printer", "printing", "fl3-prn-01", "floor"} & q_tokens):
            score += 0.35
        elif article["id"] == "KB-07":
            if is_teams_slow_only:
                score = 0.20  # Below threshold so we don't give mic instructions for Teams slowness
            elif q_tokens & audio_terms:
                score += 0.40
        elif article["id"] == "KB-08" and is_hardware_damage:
            score += 0.75

        score = min(round(score, 3), 0.99)
        if score > best_score:
            best_score = score
            best_article = article
            best_sanitized = safe_content
            best_was_sanitized = was_sanitized
            best_blocked = blocked

    threshold = float(config.get("confidence_threshold", 0.45))
    if best_article is None or best_score < threshold:
        return None, round(best_score, 3), "", False, []

    return best_article, best_score, best_sanitized, best_was_sanitized, best_blocked
