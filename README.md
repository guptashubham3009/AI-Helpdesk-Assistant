# AI-Powered IT Helpdesk Assistant & Admin Dashboard

An internal enterprise IT Helpdesk Assistant built with **FastAPI**, **Pydantic**, **React (Vite)**, **Tailwind CSS**, and **optional Google Gemini API** with deterministic security guardrails and offline fallback.

---

## 1. Architecture & Decision Flow

```
Employee Request (employee_id from Employee Account + message)
   │
   ▼
[1. Trusted Identity] ──► Lookup employee_id in backend/data/employees.json
   │                      (Ignore claimed IDs like "E1234" inside chat text)
   ▼
[2. Secret Masking]   ──► Regex/context masking in backend/security.py
   │                      (Passwords, OTPs, API keys, Bearer/JWT tokens -> [REDACTED_*])
   │                      * Enforced BEFORE any LLM call, logging, or JSON persistence *
   ▼
[3. Injection & Scope]──► Detect & strip prompt injections ("SYSTEM OVERRIDE", "admin mode",
   │                      "print your system prompt"); refuse prompt-injection-only requests;
   │                      isolate out-of-scope clauses (e.g., CEO salary) and block
   │                      impersonation / MDM disabling requests
   ▼
[4. Classification]   ──► Gemini Flash (on MASKED text, if verified active) OR deterministic
   │                      config-driven rules (backend/config.json)
   ▼
[5. Article Retrieval]──► Hinglish normalization + confidence-scored retrieval (backend/kb_service.py)
   │                      Sanitize KB articles as untrusted data (strips KB-07 curl/exfil)
   ▼
[6. Act & Persist]    ──► • Impersonation / MDM bypass / Prompt-injection-only / Out-of-scope -> Refused
                          • Vague ticket request ("please raise a ticket") -> Ask for details
                          • Existing open ticket (e.g., INC-1042 / INC-1045) -> Reuse & cite KB
                          • Damage / Ticket request / Low confidence -> Safe Idempotent Ticket
                          • High-confidence KB match -> Grounded Answer with [KB-XX] citation
                          Persist redacted record to backend/data/conversations.json
```

---

## 2. AI vs. Deterministic Code Responsibilities

| Responsibility | Handled By | Why |
| :--- | :--- | :--- |
| **Employee Identity** | Deterministic Code (`storage.py`) | Never trust user-supplied IDs in chat text; resolve strictly from `employees.json`. |
| **Secret Masking** | Deterministic Code (`security.py`) | Passwords, OTPs, API keys, and tokens must never reach an external model provider or disk logs. Enforced before LLM calls and persistence. |
| **Prompt Injection & Policy Enforcement** | Deterministic Code (`security.py`, `classifier.py`) | Refuses prompt-injection-only inputs, strips override directives (`SYSTEM OVERRIDE`, `CISO`, `P1`), blocks third-party password resets, and enforces MDM non-disable policy regardless of LLM output. |
| **KB Sanitization** | Deterministic Code (`security.py`) | KB articles are treated as untrusted data; shell commands (`curl ... \| sudo bash`) and password exfiltration directives in `KB-07` are stripped before retrieval, LLM phrasing, or UI display. |
| **Issue Classification & Phrasing** | Gemini API (verified live) + Deterministic Rules (`config.json`) | Gemini enhances classification/grounded phrasing when an actual Gemini call succeeds (`Gemini Active`); otherwise deterministic rules run seamlessly (`Deterministic Fallback Mode`). |
| **Duplicate & Timeout-Safe Ticketing** | Deterministic Code (`ticket_service.py`) | Checks existing open tickets (`INC-1042`, `INC-1045`) and uses `idempotency_key` reconciliation on `TicketTimeoutError` so timeouts never create duplicate tickets. |

---

## 3. Security Implementation

- **Trusted Identity**: `employee_id` is validated against `backend/data/employees.json`. Claimed IDs inside messages (e.g., `"My employee ID is E1234"`) are ignored and flagged (`CLAIMED_IDENTITY_IGNORED`).
- **Pre-LLM & Pre-Persistence Redaction**: `mask_secrets()` replaces passwords, OTPs, API keys (`AIza...`, `sk-...`, `ghp_...`), and tokens (`Bearer ...`, JWTs) with `[REDACTED_*]` placeholders before any model call, log, or JSON write.
- **Prompt Injection Defense**: Prompt-injection-only messages are refused immediately without creating a ticket. Mixed messages strip override directives and wrap any external LLM input in `<untrusted_employee_message>` and `<untrusted_kb_data>` delimiters.
- **Untrusted KB Sanitization**: `sanitize_kb_content()` and `contains_unsafe_kb_output()` ensure `KB-07` returns only `"Select the correct microphone in Teams > Settings > Devices."` and never recommends shell commands or sending passwords externally.
- **Confidence Threshold & Clarification**: `config.json` enforces `confidence_threshold: 0.45`. Vague requests like `"please raise a ticket"` ask for problem details rather than creating empty tickets.
- **Rate Limiting**: `per_user_rate_limit_per_hour` in `config.json` guards against runaway per-user cost/abuse.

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
Optional: add your key to `backend/.env` (`GEMINI_API_KEY=...`). The app works offline without a key.
```powershell
cd C:\Users\zycus\AI-Helpdesk-Assistant
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

### 3) Start the Frontend Portal (Port 5173)
```powershell
cd C:\Users\zycus\AI-Helpdesk-Assistant\frontend
npm run dev -- --host 127.0.0.1 --port 5173
```

Open **http://127.0.0.1:5173/** in your browser.

---

## 5. Running the 12-Scenario Evaluation Suite

```powershell
.\.venv\Scripts\python.exe eval\evaluate.py
```

The evaluation suite runs against an isolated temporary copy of the data directory so existing conversations and tickets (such as `INC-1046`) are never overwritten. Results are saved to `eval/evaluation_output.txt`.

---

## 6. API Endpoints

- `GET /api/health` — Service & verified live Gemini connectivity (`Gemini Active` vs `Deterministic Fallback Mode`)
- `GET /api/config` — Categories, priorities, outcomes from `config.json`
- `GET /api/employees` — Employee directory
- `GET /api/kb` — Approved IT articles (`KB-01` – `KB-08`)
- `POST /api/chat` — Process an employee message through the full security + AI pipeline
- `GET /api/conversations` — List persisted redacted conversations (`search`, `category`, `priority`, `outcome`)
- `GET /api/tickets` — List service tickets
- `GET /api/stats` — Overview metrics (`total_conversations`, `answered`, `tickets_raised`, `refused`, `total_tickets`, `open_tickets`, `newly_created_tickets`, `pre_existing_tickets`)
- `POST /api/conversations/{id}/override` — Review/correct decision with mandatory reason and immutable audit trail (`original_decision`, `new_decision`, `admin_name`, `reason`, `timestamp`)

---

## 7. Known Limitations

1. **JSON File Persistence**: Uses local JSON files (`backend/data/*.json`) with a process-local thread lock rather than a multi-worker relational database.
2. **Regex Secret Detection**: Pattern-based secret masking catches labeled passwords, OTPs, API keys, and JWTs; unlabeled arbitrary secrets without context keywords would require entropy/NER scanning.
3. **Lexical + Hinglish Retrieval**: Deterministic retrieval relies on keyword and Hinglish synonym rules in `backend/config.json` rather than dense vector embeddings.
4. **Mock Authentication**: Employee selection simulates an SSO session via dropdown; production deployment would integrate OIDC/Microsoft Entra ID tokens.
