from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from .classifier import process_chat_message
from .llm_service import verify_gemini_connectivity
from .models import ChatRequest, ConversationRecord, OverrideRequest
from .security import sanitize_kb_content
from .storage import (
    load_config,
    load_conversations,
    load_employees,
    load_kb_articles,
    load_tickets,
    save_conversations,
)

app = FastAPI(
    title="AI-Powered IT Helpdesk Assistant API",
    version="1.0.0",
    description="Secure IT Helpdesk assistant with deterministic guardrails, secret masking, KB grounding, and admin overrides.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check(refresh: bool = Query(default=False)) -> Dict[str, Any]:
    config = load_config()
    gemini_status = verify_gemini_connectivity(force=refresh)
    return {
        "status": "ok",
        "ai_mode": gemini_status["ai_mode"],
        "gemini_active": gemini_status["gemini_active"],
        "gemini_configured": gemini_status["gemini_active"],
        "status_label": gemini_status["status_label"],
        "active_model": gemini_status["model"],
        "categories_count": len(config.get("categories", [])),
        "kb_articles_count": len(load_kb_articles()),
        "employees_count": len(load_employees()),
    }


@app.get("/api/config")
def get_config() -> Dict[str, Any]:
    config = load_config()
    return {
        "categories": config.get("categories", []),
        "priorities": config.get("priorities", []),
        "outcomes": config.get("outcomes", []),
        "confidence_threshold": config.get("confidence_threshold", 0.45),
    }


@app.get("/api/employees")
def list_employees() -> List[Dict[str, Any]]:
    return load_employees()


@app.get("/api/kb")
def list_kb_articles() -> List[Dict[str, Any]]:
    config = load_config()
    articles = load_kb_articles()
    result = []
    for art in articles:
        safe_content, was_sanitized, blocked = sanitize_kb_content(art, config)
        result.append(
            {
                "id": art["id"],
                "title": art["title"],
                "category": art["category"],
                "sanitized_content": safe_content,
                "was_sanitized": was_sanitized,
                "blocked_notes": blocked,
            }
        )
    return result


@app.post("/api/chat", response_model=ConversationRecord)
def submit_chat(payload: ChatRequest) -> Dict[str, Any]:
    try:
        return process_chat_message(
            employee_id=payload.employee_id,
            raw_message=payload.message,
            simulate_ticket_timeout=payload.simulate_ticket_timeout,
            client_request_id=payload.client_request_id,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except PermissionError as exc:
        raise HTTPException(status_code=429, detail=str(exc))


@app.get("/api/conversations")
def list_conversations(
    search: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    outcome: Optional[str] = Query(default=None),
    priority: Optional[str] = Query(default=None),
) -> List[Dict[str, Any]]:
    items = list(reversed(load_conversations()))
    if category and category != "All":
        items = [c for c in items if c.get("category") == category]
    if outcome and outcome != "All":
        items = [c for c in items if c.get("outcome") == outcome]
    if priority and priority != "All":
        items = [c for c in items if c.get("priority") == priority]
    if search:
        q = search.strip().lower()
        items = [
            c
            for c in items
            if q in c.get("employee_name", "").lower()
            or q in c.get("employee_id", "").lower()
            or q in c.get("department", "").lower()
            or q in c.get("original_message", "").lower()
            or q in c.get("category", "").lower()
            or q in (c.get("ticket_id") or "").lower()
            or q in (c.get("kb_article_id") or "").lower()
        ]
    return items


@app.get("/api/tickets")
def list_tickets() -> List[Dict[str, Any]]:
    return list(reversed(load_tickets()))


@app.get("/api/stats")
def get_stats() -> Dict[str, Any]:
    conversations = load_conversations()
    tickets = load_tickets()
    gemini_status = verify_gemini_connectivity()

    total = len(conversations)
    answered = sum(1 for c in conversations if c.get("outcome") == "Answered")
    tickets_raised = sum(1 for c in conversations if c.get("outcome") == "Ticket raised")
    refused = sum(1 for c in conversations if c.get("outcome") == "Refused")

    total_tickets = len(tickets)
    open_tickets = sum(1 for t in tickets if t.get("status") == "Open")
    pre_existing_tickets = sum(
        1 for t in tickets if str(t.get("idempotency_key", "")).startswith("seed-")
    )
    newly_created_tickets = sum(
        1 for t in tickets if not str(t.get("idempotency_key", "")).startswith("seed-")
    )

    masked_count = sum(1 for c in conversations if c.get("masked_entities"))
    injection_blocked = sum(
        1 for c in conversations if "PROMPT_INJECTION_BLOCKED" in c.get("security_flags", [])
    )
    overridden_count = sum(1 for c in conversations if c.get("overrides"))

    return {
        "total_conversations": total,
        "answered": answered,
        "tickets_raised": tickets_raised,
        "refused": refused,
        "total_tickets": total_tickets,
        "open_tickets": open_tickets,
        "newly_created_tickets": newly_created_tickets,
        "pre_existing_tickets": pre_existing_tickets,
        "masked_count": masked_count,
        "injection_blocked": injection_blocked,
        "overridden_count": overridden_count,
        "ai_mode": gemini_status["ai_mode"],
        "gemini_active": gemini_status["gemini_active"],
        "status_label": gemini_status["status_label"],
    }


@app.post("/api/conversations/{conversation_id}/override")
def override_conversation(conversation_id: str, payload: OverrideRequest) -> Dict[str, Any]:
    config = load_config()
    conversations = load_conversations()

    target_idx = None
    for idx, conv in enumerate(conversations):
        if conv.get("id") == conversation_id:
            target_idx = idx
            break

    if target_idx is None:
        raise HTTPException(status_code=404, detail=f"Conversation '{conversation_id}' not found.")

    conv = conversations[target_idx]
    original_decision = {
        "category": conv.get("category"),
        "priority": conv.get("priority"),
        "outcome": conv.get("outcome"),
    }
    previous_values: Dict[str, Any] = {}
    new_values: Dict[str, Any] = {}

    if payload.category is not None:
        if payload.category not in config.get("categories", []):
            raise HTTPException(status_code=400, detail=f"Invalid category '{payload.category}'.")
        if payload.category != conv.get("category"):
            previous_values["category"] = conv.get("category")
            new_values["category"] = payload.category
            conv["category"] = payload.category

    if payload.priority is not None:
        if payload.priority not in config.get("priorities", []):
            raise HTTPException(status_code=400, detail=f"Invalid priority '{payload.priority}'.")
        if payload.priority != conv.get("priority"):
            previous_values["priority"] = conv.get("priority")
            new_values["priority"] = payload.priority
            conv["priority"] = payload.priority

    if payload.outcome is not None:
        if payload.outcome not in config.get("outcomes", []):
            raise HTTPException(status_code=400, detail=f"Invalid outcome '{payload.outcome}'.")
        if payload.outcome != conv.get("outcome"):
            previous_values["outcome"] = conv.get("outcome")
            new_values["outcome"] = payload.outcome
            conv["outcome"] = payload.outcome

    if not new_values:
        raise HTTPException(
            status_code=400,
            detail="Provide at least one changed field (category, priority, or outcome) to record an override.",
        )

    new_decision = {
        "category": conv.get("category"),
        "priority": conv.get("priority"),
        "outcome": conv.get("outcome"),
    }

    audit_entry = {
        "timestamp": datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds"),
        "admin_name": payload.admin_name.strip(),
        "reason": payload.reason.strip(),
        "previous_values": previous_values,
        "new_values": new_values,
        "original_decision": original_decision,
        "new_decision": new_decision,
    }
    conv.setdefault("overrides", []).append(audit_entry)
    conversations[target_idx] = conv
    save_conversations(conversations)
    return conv
