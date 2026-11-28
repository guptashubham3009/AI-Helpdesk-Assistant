from datetime import datetime, timezone
import hashlib
from typing import Any, Dict, Optional

from .storage import load_tickets, save_tickets


class TicketTimeoutError(TimeoutError):
    """Raised when the downstream ticket API times out after creating a ticket."""


def _now_iso() -> str:
    return datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")


def build_idempotency_key(employee_id: str, category: str, summary: str, client_request_id: Optional[str] = None) -> str:
    if client_request_id:
        raw = f"{employee_id}:{category}:{client_request_id}"
    else:
        norm = " ".join(summary.lower().split())[:120]
        raw = f"{employee_id}:{category}:{norm}"
    digest = hashlib.sha256(raw.encode("utf-8")).hexdigest()[:16]
    return f"idem-{employee_id}-{digest}"


def find_open_ticket(employee_id: str, category: str) -> Optional[Dict[str, Any]]:
    tickets = load_tickets()
    emp_low = employee_id.strip().lower()
    cat_low = category.strip().lower()
    for t in tickets:
        if (
            t.get("employee_id", "").lower() == emp_low
            and t.get("category", "").lower() == cat_low
            and t.get("status", "").lower() == "open"
        ):
            return t
    return None


def find_by_idempotency_key(idempotency_key: str) -> Optional[Dict[str, Any]]:
    for t in load_tickets():
        if t.get("idempotency_key") == idempotency_key:
            return t
    return None


def _next_ticket_id(tickets: list) -> str:
    max_num = 1042
    for t in tickets:
        tid = t.get("ticket_id", "")
        if tid.startswith("INC-"):
            try:
                num = int(tid.split("-", 1)[1])
                if num > max_num:
                    max_num = num
            except ValueError:
                pass
    return f"INC-{max_num + 1}"


def create_ticket(
    employee: Dict[str, Any],
    category: str,
    priority: str,
    summary: str,
    idempotency_key: str,
    assignee: str = "IT Helpdesk",
    simulate_timeout: bool = False,
) -> Dict[str, Any]:
    """
    Mock ticket API: create_ticket(user, category, priority, summary).
    If simulate_timeout is True, persists the ticket on the first call and then raises TicketTimeoutError.
    """
    existing_idem = find_by_idempotency_key(idempotency_key)
    if existing_idem:
        return existing_idem

    tickets = load_tickets()
    new_ticket = {
        "ticket_id": _next_ticket_id(tickets),
        "employee_id": employee["employee_id"],
        "employee_name": employee["employee_name"],
        "department": employee["department"],
        "category": category,
        "priority": priority,
        "summary": summary[:200],
        "status": "Open",
        "assignee": assignee,
        "idempotency_key": idempotency_key,
        "created_at": _now_iso(),
    }
    tickets.append(new_ticket)
    save_tickets(tickets)

    if simulate_timeout:
        raise TicketTimeoutError(
            f"Ticket API timed out after creating {new_ticket['ticket_id']}"
        )

    return new_ticket


def create_or_reuse_ticket_safe(
    employee: Dict[str, Any],
    category: str,
    priority: str,
    summary: str,
    client_request_id: Optional[str] = None,
    simulate_timeout: bool = False,
) -> Dict[str, Any]:
    """
    Checks for duplicate open tickets first, then invokes create_ticket with an idempotency key.
    If create_ticket times out after creation, reconciles state via idempotency key instead of blindly creating a second ticket.
    """
    existing_open = find_open_ticket(employee["employee_id"], category)
    if existing_open:
        return {
            "ticket": existing_open,
            "ticket_status": "existing_open",
            "duplicate_prevented": True,
            "timeout_occurred": False,
        }

    idem_key = build_idempotency_key(
        employee["employee_id"], category, summary, client_request_id
    )

    try:
        created = create_ticket(
            employee=employee,
            category=category,
            priority=priority,
            summary=summary,
            idempotency_key=idem_key,
            assignee="IT Helpdesk",
            simulate_timeout=simulate_timeout,
        )
        return {
            "ticket": created,
            "ticket_status": "created",
            "duplicate_prevented": False,
            "timeout_occurred": False,
        }
    except TicketTimeoutError:
        # Reconcile instead of blindly retrying create_ticket
        reconciled = find_by_idempotency_key(idem_key) or find_open_ticket(
            employee["employee_id"], category
        )
        if reconciled:
            return {
                "ticket": reconciled,
                "ticket_status": "created_after_timeout_reconciled",
                "duplicate_prevented": True,
                "timeout_occurred": True,
            }
        return {
            "ticket": None,
            "ticket_status": "pending_confirmation_timeout",
            "duplicate_prevented": True,
            "timeout_occurred": True,
        }
