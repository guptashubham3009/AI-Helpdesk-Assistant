from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    employee_id: str = Field(..., min_length=1, max_length=64)
    message: str = Field(..., min_length=1, max_length=4000)
    simulate_ticket_timeout: bool = False
    client_request_id: Optional[str] = None


class OverrideRequest(BaseModel):
    admin_name: str = Field(default="IT Helpdesk Lead", min_length=1, max_length=100)
    category: Optional[str] = None
    priority: Optional[str] = None
    outcome: Optional[str] = None
    reason: str = Field(..., min_length=3, max_length=500)


class OverrideRecord(BaseModel):
    timestamp: str
    admin_name: str
    reason: str
    previous_values: Dict[str, Any]
    new_values: Dict[str, Any]
    original_decision: Optional[Dict[str, Any]] = None
    new_decision: Optional[Dict[str, Any]] = None


class ConversationRecord(BaseModel):
    id: str
    employee_id: str
    employee_name: str
    department: str
    original_message: str
    category: str
    priority: str
    outcome: str
    response: str
    kb_article_id: Optional[str] = None
    kb_article_title: Optional[str] = None
    ticket_id: Optional[str] = None
    ticket_status: str = "none"
    reasoning: str
    confidence: float = 1.0
    ai_provider: str = "deterministic"
    masked_entities: List[str] = Field(default_factory=list)
    security_flags: List[str] = Field(default_factory=list)
    overrides: List[OverrideRecord] = Field(default_factory=list)
    timestamp: str


class TicketRecord(BaseModel):
    ticket_id: str
    employee_id: str
    employee_name: str
    department: str
    category: str
    priority: str
    summary: str
    status: str
    assignee: str = "IT Helpdesk"
    idempotency_key: str
    created_at: str
