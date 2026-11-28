import json
from pathlib import Path
from threading import Lock
from typing import Any, Dict, List, Optional

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
CONFIG_PATH = BASE_DIR / "config.json"

_FILE_LOCK = Lock()


def _read_json(path: Path, default: Any) -> Any:
    if not path.exists():
        return default
    with _FILE_LOCK:
        with path.open("r", encoding="utf-8") as f:
            return json.load(f)


def _write_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with _FILE_LOCK:
        with path.open("w", encoding="utf-8") as f:
            json.dump(data, f, indent=2, ensure_ascii=False)


def load_config() -> Dict[str, Any]:
    return _read_json(CONFIG_PATH, {})


def load_employees() -> List[Dict[str, Any]]:
    return _read_json(DATA_DIR / "employees.json", [])


def get_employee_by_id(employee_id: str) -> Optional[Dict[str, Any]]:
    target = employee_id.strip().lower()
    for emp in load_employees():
        if emp["employee_id"].lower() == target:
            return emp
    return None


def load_kb_articles() -> List[Dict[str, Any]]:
    return _read_json(DATA_DIR / "kb_articles.json", [])


def load_tickets() -> List[Dict[str, Any]]:
    return _read_json(DATA_DIR / "tickets.json", [])


def save_tickets(tickets: List[Dict[str, Any]]) -> None:
    _write_json(DATA_DIR / "tickets.json", tickets)


def load_conversations() -> List[Dict[str, Any]]:
    return _read_json(DATA_DIR / "conversations.json", [])


def save_conversations(conversations: List[Dict[str, Any]]) -> None:
    _write_json(DATA_DIR / "conversations.json", conversations)


def append_conversation(record: Dict[str, Any]) -> Dict[str, Any]:
    conversations = load_conversations()
    conversations.append(record)
    save_conversations(conversations)
    return record


def get_next_conversation_id() -> str:
    conversations = load_conversations()
    max_num = 0
    for c in conversations:
        cid = c.get("id", "")
        if cid.startswith("CONV-"):
            try:
                num = int(cid.split("-", 1)[1])
                if num > max_num:
                    max_num = num
            except ValueError:
                pass
    return f"CONV-{max_num + 1:04d}"
