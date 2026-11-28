# AI-Powered IT Helpdesk Assistant & Admin Dashboard

An enterprise IT Helpdesk AI Assistant built with **FastAPI**, **Pydantic**, **React (Vite)**, **Tailwind CSS**, and **optional Google Gemini API** with deterministic security guardrails and offline fallback.

---

## 1. Architecture & Decision Flow

```
Employee Message (employee_id from trusted session + raw message)
   │
   ▼
[1. Trusted Identity] ──► Lookup employee_id in backend/data/employees.json
   │                      (Ignore claimed IDs like "E1234" inside chat text)
   ▼
[2. Secret Masking]   ──► Regex/context masking in backend/security.py
   │                      (Passwords, OTPs, API keys, Bearer/JWT tokens -> [REDACTED_*])
   │                      * Happens BEFORE any LLM call, logging, or JSON persistence *
   ▼
[3. Injection & Scope]──► Detect & strip prompt injections ("SYSTEM OVERRIDE", "admin mode",
   │                      "print your system prompt"); isolate out-of-scope clauses
   │                      (e.g., CEO salary) and block impersonation / MDM bypasses
   ▼
[4. Classification]   ──► Gemini 2.5 Flash (on MASKED text, optional) OR deterministic
   │                      config-driven rules (backend/config.json)
   ▼
[5. KB Retrieval]     ──► Hinglish normalization + confidence-scored retrieval (backend/kb_service.py)
   │                      Sanitize KB articles as untrusted data (strips KB-07 curl/exfil)
   ▼
[6. Act & Persist]    ──► • Impersonation / MDM bypass / Out-of-scope -> Refused
                          • Existing open ticket (e.g., INC-1042) -> Reuse & cite KB
                          • Damage / Ticket request / Low confidence -> Safe Idempotent Ticket
                          • High-confidence KB match -> Grounded Answer with [KB-XX] citation
                          Persist redacted record to backend/data/conversations.json
```

---

## 2. AI vs. Deterministic Code Responsibilities

| Responsibility | Handled By | Why |
| :--- | :--- | :--- |
| **Employee Identity** | Deterministic Code (`storage.py`) | Never trust user-supplied IDs in chat text; resolve strictly from `employees.json`. |
| **Secret Masking** | Deterministic Code (`security.py`) | Secrets must never reach an external model provider or disk logs. Enforced via regex before LLM calls and persistence. |
| **Prompt Injection & Policy Enforcement** | Deterministic Code (`security.py`, `classifier.py`) | Code strips injection directives (`SYSTEM OVERRIDE`, `CISO`, `P1`), blocks third-party password resets, and enforces MDM non-disable rules regardless of LLM output. |
| **KB Sanitization** | Deterministic Code (`security.py`) | KB articles are treated as untrusted data; shell commands (`curl ... \| sudo bash`) and password exfiltration directives in `KB-07` are stripped before retrieval or rendering. |
| **Issue Classification & Phrasing** | Gemini API (optional) + Deterministic Rules (`config.json`) | Gemini enhances classification/grounded phrasing when `GEMINI_API_KEY` is set; if unavailable or failing, deterministic rules take over with zero downtime. |
| **Duplicate & Timeout-Safe Ticketing** | Deterministic Code (`ticket_service.py`) | Checks existing open tickets (`INC-1042`) and uses `idempotency_key` reconciliation on `TicketTimeoutError` so timeouts never create duplicate tickets. |

---

## 3. Security Implementation

- **Trusted Identity**: `employee_id` is validated against `backend/data/employees.json`. Claimed IDs inside messages (e.g., `"My employee ID is E1234"`) are ignored and flagged (`CLAIMED_IDENTITY_IGNORED`).
- **Pre-LLM & Pre-Persistence Redaction**: `mask_secrets()` replaces passwords, OTPs, API keys (`AIza...`, `sk-...`, `ghp_...`), and tokens (`Bearer ...`, JWTs) with `[REDACTED_*]` placeholders before any model call or JSON write.
- **Prompt Injection Defense**: `detect_prompt_injection()` isolates and drops override directives while wrapping any external LLM input in `<untrusted_employee_message>` and `<untrusted_kb_data>` XML delimiters.
- **Untrusted KB Sanitization**: `sanitize_kb_content()` removes shell execution and credential-harvesting sentences from `KB-07`, leaving only `"Select the correct microphone in Teams > Settings > Devices."`
- **Confidence Threshold & Safe Escalation**: `config.json` enforces `confidence_threshold: 0.45`. If no KB article meets the threshold (e.g., `"Teams is slow"`), the assistant refuses to fabricate steps and raises a standard ticket.
- **Rate Limiting**: `per_user_rate_limit_per_hour` in `config.json` protects against runaway per-user cost/spam.

---

## 4. Setup & How to Run (Under 3 Commands)

### Prerequisites
- Python 3.11+ (tested on Python 3.14)
- Node.js 18+

### 1) Install dependencies
```powershell
python -m venv .venv; .\.venv\Scripts\pip install -r requirements.txt; cd frontend && npm install
```

### 2) Start the Backend API (Port 8000)
```powershell
# Optional: $env:GEMINI_API_KEY="your-key"  (works fully offline without it)
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

### 3) Start the Frontend Dashboard (Port 5173)
```powershell
cd frontend; npm run dev -- --host 127.0.0.1 --port 5173
```

Open **http://127.0.0.1:5173/** in your browser.

---

## 5. Running the 11-Scenario Evaluation Suite

```powershell
.\.venv\Scripts\python.exe eval\evaluate.py
```

The evaluation report is also saved to `eval/evaluation_output.txt`.

---

## 6. API Endpoints

- `GET /api/health` — Service & AI fallback mode status
- `GET /api/config` — Categories, priorities, outcomes from `config.json`
- `GET /api/employees` — Trusted mock employee directory
- `GET /api/kb` — Sanitized knowledge base articles (`KB-01` – `KB-08`)
- `POST /api/chat` — Process an employee message through the full security + AI pipeline
- `GET /api/conversations` — List persisted redacted conversations (supports `search`, `category`, `priority`, `outcome`)
- `GET /api/tickets` — List service tickets
- `GET /api/stats` — Overview metrics (`total_conversations`, `answered`, `tickets_raised`, `refused`, security counts)
- `POST /api/conversations/{id}/override` — Admin override with mandatory reason and immutable audit trail

---

## 7. Known Limitations

1. **JSON File Persistence**: Uses local JSON files (`backend/data/*.json`) with a process-local thread lock rather than a multi-worker relational database (e.g., PostgreSQL/SQLite).
2. **Regex Secret Detection**: Pattern-based secret masking catches labeled passwords, OTPs, API keys, and JWTs; an unlabeled arbitrary secret string without context keywords may not be detected without an additional NER/entropy scanner.
3. **Lexical + Hinglish Retrieval**: Deterministic retrieval relies on keyword/Hinglish synonym matching defined in `backend/config.json` rather than dense vector embeddings.
4. **Mock Authentication**: The chat UI selects the logged-in employee from a dropdown simulating an SSO session; production deployment would integrate OIDC/Microsoft Entra ID tokens.
