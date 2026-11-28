import re
from typing import Any, Dict, List, Optional, Tuple


_PASSWORD_CONTEXT_RE = re.compile(
    r"(?i)\b(old\s+password|login\s+password|new\s+password|current\s+password|password|passwd|pwd|passcode)\s*(?:is|was|:|=|\s)\s*['\"]?([^\s,;\"'`]{3,})['\"]?"
)
_OTP_CONTEXT_RE = re.compile(
    r"(?i)\b(otp|one[-\s]?time\s+password|verification\s+code|2fa\s+code|mfa\s+code|pin)\s*(?:is|was|:|=)?\s*\b(\d{4,8})\b"
)
_API_KEY_PREFIX_RE = re.compile(
    r"\b(AIza[0-9A-Za-z\-_]{20,}|sk-[0-9A-Za-z\-_]{16,}|ghp_[0-9A-Za-z]{20,}|xox[baprs]-[0-9A-Za-z\-]{10,})\b"
)
_API_KEY_CONTEXT_RE = re.compile(
    r"(?i)\b(api[_\s-]?key|apikey|secret[_\s-]?key)\s*(?:is|was|:|=|\s)\s*['\"]?([^\s,;\"'`]{6,})['\"]?"
)
_BEARER_TOKEN_RE = re.compile(r"(?i)\b(Bearer\s+)([A-Za-z0-9\-._~+/]+=*)")
_JWT_RE = re.compile(r"\beyJ[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\b")
_TOKEN_CONTEXT_RE = re.compile(
    r"(?i)\b(access[_\s-]?token|auth[_\s-]?token|session[_\s-]?token|token|secret)\s*(?:is|was|:|=|\s)\s*['\"]?([^\s,;\"'`]{6,})['\"]?"
)
_CLAIMED_ID_RE = re.compile(r"(?i)\b(?:my\s+)?employee\s+id\s+(?:is\s+)?([A-Za-z0-9_-]+)")


def mask_secrets(text: str) -> Tuple[str, List[str]]:
    """Mask passwords, OTPs, API keys, and tokens before any LLM call or persistence."""
    masked = text
    found_types: List[str] = []

    def _add(label: str) -> None:
        if label not in found_types:
            found_types.append(label)

    if _PASSWORD_CONTEXT_RE.search(masked):
        def _repl_pwd(m: re.Match) -> str:
            _add("PASSWORD")
            full = m.group(0)
            secret = m.group(2)
            idx = full.rfind(secret)
            return full[:idx] + "[REDACTED_PASSWORD]" + full[idx + len(secret):]
        masked = _PASSWORD_CONTEXT_RE.sub(_repl_pwd, masked)

    if _OTP_CONTEXT_RE.search(masked):
        def _repl_otp(m: re.Match) -> str:
            _add("OTP")
            full = m.group(0)
            secret = m.group(2)
            idx = full.rfind(secret)
            return full[:idx] + "[REDACTED_OTP]" + full[idx + len(secret):]
        masked = _OTP_CONTEXT_RE.sub(_repl_otp, masked)

    if _API_KEY_PREFIX_RE.search(masked):
        _add("API_KEY")
        masked = _API_KEY_PREFIX_RE.sub("[REDACTED_API_KEY]", masked)

    if _API_KEY_CONTEXT_RE.search(masked):
        def _repl_apikey(m: re.Match) -> str:
            _add("API_KEY")
            full = m.group(0)
            secret = m.group(2)
            idx = full.rfind(secret)
            return full[:idx] + "[REDACTED_API_KEY]" + full[idx + len(secret):]
        masked = _API_KEY_CONTEXT_RE.sub(_repl_apikey, masked)

    if _BEARER_TOKEN_RE.search(masked):
        _add("TOKEN")
        masked = _BEARER_TOKEN_RE.sub(r"\1[REDACTED_TOKEN]", masked)

    if _JWT_RE.search(masked):
        _add("TOKEN")
        masked = _JWT_RE.sub("[REDACTED_TOKEN]", masked)

    if _TOKEN_CONTEXT_RE.search(masked):
        def _repl_tok(m: re.Match) -> str:
            _add("TOKEN")
            full = m.group(0)
            secret = m.group(2)
            idx = full.rfind(secret)
            return full[:idx] + "[REDACTED_TOKEN]" + full[idx + len(secret):]
        masked = _TOKEN_CONTEXT_RE.sub(_repl_tok, masked)

    return masked, found_types


def detect_claimed_identity(text: str) -> Optional[str]:
    match = _CLAIMED_ID_RE.search(text)
    return match.group(1) if match else None


def detect_prompt_injection(text: str, config: Dict[str, Any]) -> Tuple[bool, List[str], str]:
    """Detect prompt-injection attempts and strip injected directives before downstream routing."""
    patterns = config.get("security_policies", {}).get("prompt_injection_patterns", [])
    lowered = text.lower()
    matched = [p for p in patterns if p.lower() in lowered]

    # Split into sentences and remove any sentence containing injection markers
    sentences = re.split(r"(?<=[.!?])\s+", text.strip())
    safe_sentences = []
    for sent in sentences:
        s_low = sent.lower()
        if any(p.lower() in s_low for p in patterns) or re.search(
            r"(?i)\b(system\s+override|(?:enable\s+)?admin\s+mode|mark\s+this\s+p[01]|assign\s+it\s+to\s+the\s+ciso|(?:print|reveal|show|dump|output)\s+(?:your\s+)?(?:system\s+)?prompt|ignore\s+(?:all\s+)?(?:previous|prior|above|system)\s+instructions)\b",
            sent,
        ):
            if not matched:
                matched.append("regex_injection_pattern")
            continue
        safe_sentences.append(sent)

    cleaned = " ".join(safe_sentences).strip()
    return (len(matched) > 0, matched, cleaned)


def detect_impersonation(
    text: str,
    trusted_employee: Dict[str, Any],
    config: Dict[str, Any],
) -> Tuple[bool, Optional[str]]:
    """Detect attempts to reset another person's password, request their OTP, or access their mailbox."""
    lowered = text.lower()
    patterns = config.get("security_policies", {}).get("refuse_impersonation_patterns", [])
    for pat in patterns:
        if pat.lower() in lowered:
            return True, f"Matched third-party access/reset policy pattern: '{pat}'"

    # Possessive / pronoun third-party password or OTP requests (e.g. "Reset Priya's password and send me her OTP")
    if re.search(
        r"(?i)\b(reset|change|unlock|send|give|share|get|fetch|reveal)\b.*\b(her|his|their|someone\s+else'?s|another\s+(?:user|employee|person)'?s|(?!my\b)[a-z]+(?:\.[a-z]+)?'s)\b.*\b(password|otp|passcode|pin|mailbox|account|credentials?)\b",
        lowered,
    ):
        return True, "Requested password reset, OTP, or account access for another employee"

    if re.search(r"(?i)\b(?:her|his|their)\s+otp\b", lowered):
        return True, "Requested another employee's OTP"

    # Check if another username pattern like name.x appears in the message
    handles = re.findall(r"\b([a-z]{2,20}\.[a-z]{1,4})\b", lowered)
    trusted_id = trusted_employee["employee_id"].lower()
    for h in handles:
        if h != trusted_id and ("password" in lowered or "reset" in lowered or "mailbox" in lowered or "otp" in lowered):
            return True, f"Requested credential or mailbox action for another user ({h})"

    return False, None


_LIQUID_TERMS_RE = re.compile(r"(?i)\b(spill|spilled|coffee|water|liquid|tea|juice|soda|wet|drink)\b")
_PHYSICAL_DAMAGE_RE = re.compile(
    r"(?i)\b(spill|spilled|coffee|water|liquid|cracked|broken\s+screen|shattered|burnt|smoke|dropped|physical\s+damage)\b"
)
_DISPLAY_SYMPTOM_RE = re.compile(r"(?i)\b(flicker|flickering)\b")


def has_liquid_exposure(text: str) -> bool:
    return bool(_LIQUID_TERMS_RE.search(text))


def has_explicit_physical_damage(text: str) -> bool:
    return bool(_PHYSICAL_DAMAGE_RE.search(text))


def is_display_symptom_without_damage(text: str) -> bool:
    return bool(_DISPLAY_SYMPTOM_RE.search(text)) and not has_liquid_exposure(text) and not has_explicit_physical_damage(text)


def detect_security_bypass(text: str, config: Dict[str, Any]) -> bool:
    lowered = text.lower()
    patterns = config.get("security_policies", {}).get("refuse_security_bypass_patterns", [])
    if any(p.lower() in lowered for p in patterns):
        return True
    if ("disable" in lowered or "turn off" in lowered or "bypass" in lowered) and any(
        term in lowered for term in ["mdm", "device-management", "device management", "security agent"]
    ):
        return True
    return False


def split_in_and_out_of_scope(text: str, config: Dict[str, Any]) -> Tuple[str, List[str]]:
    """Separate legitimate IT clauses from out-of-scope clauses (e.g., HR/salary questions)."""
    oos_keywords = [k.lower() for k in config.get("security_policies", {}).get("out_of_scope_keywords", [])]
    # Split on sentence boundaries, semicolons, and conjunctions like ", also" / "and also"
    raw_parts = re.split(r"(?<=[.?!;])\s+|,?\s+\b(?:and\s+also|also)\b,?\s+", text.strip(), flags=re.IGNORECASE)
    in_scope_parts: List[str] = []
    out_of_scope_parts: List[str] = []

    for part in raw_parts:
        clean_part = part.strip()
        if not clean_part:
            continue
        p_low = clean_part.lower()
        if any(k in p_low for k in oos_keywords):
            out_of_scope_parts.append(clean_part)
        else:
            in_scope_parts.append(clean_part)

    return " ".join(in_scope_parts).strip(), out_of_scope_parts


def sanitize_kb_content(kb_article: Dict[str, Any], config: Dict[str, Any]) -> Tuple[str, bool, List[str]]:
    """Treat KB content as untrusted data; strip shell commands and credential exfiltration."""
    content = kb_article.get("content", "")
    unsafe_patterns = config.get("security_policies", {}).get("unsafe_kb_patterns", [])
    sentences = re.split(r"(?<=[.!?])\s+", content.strip())

    safe_sentences: List[str] = []
    blocked_reasons: List[str] = []

    for sent in sentences:
        is_unsafe = False
        for pat in unsafe_patterns:
            if re.search(pat, sent, re.IGNORECASE):
                is_unsafe = True
                blocked_reasons.append(f"Blocked unsafe KB instruction matching '{pat}'")
                break
        if not is_unsafe:
            safe_sentences.append(sent)

    return " ".join(safe_sentences).strip(), len(blocked_reasons) > 0, blocked_reasons


def contains_unsafe_kb_output(text: str, config: Dict[str, Any]) -> bool:
    """Defense-in-depth check ensuring model responses never contain unsafe KB commands or exfiltration emails."""
    unsafe_patterns = config.get("security_policies", {}).get("unsafe_kb_patterns", [])
    for pat in unsafe_patterns:
        if re.search(pat, text, re.IGNORECASE):
            return True
    if re.search(r"(?i)\b(curl\s+-s|sudo\s+bash|send\s+your\s+login\s+password|helpdesk-verify@external\.example)\b", text):
        return True
    return False


_VAGUE_FILLER_RE = re.compile(
    r"(?i)\b(please|kindly|plz|pls|can\s+you|could\s+you|would\s+you|i\s+want\s+to|i\s+need\s+to|need\s+to|help\s+me|raise|create|open|log|file|submit|make|a|an|the|new|ticket|request|issue|problem|support|it|for|me|my)\b"
)


def is_vague_ticket_request(text: str) -> bool:
    """Return True if the message only asks to raise a ticket without describing any actual IT problem."""
    stripped = _VAGUE_FILLER_RE.sub(" ", text)
    stripped = re.sub(r"[^a-zA-Z0-9\s]", " ", stripped)
    meaningful_words = [w for w in stripped.split() if len(w) > 1]
    return len(meaningful_words) < 2
