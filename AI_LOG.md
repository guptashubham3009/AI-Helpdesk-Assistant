# AI Development Log (`AI_LOG.md`)

This log documents the key prompts used during development and genuine AI/implementation mistakes encountered, how each was caught, and how it was fixed.

---

## 1. Key Prompts Used During Development

1. **Architecture & Security Pipeline Prompt**
   > Design a modular FastAPI backend for an IT Helpdesk Assistant where employee identity is resolved strictly from a mock directory, secrets (passwords, OTPs, API keys, tokens) are masked in code before any LLM call or disk write, KB articles are treated as untrusted data, and Gemini API is optional with deterministic rule-based fallback driven by `config.json`.

2. **Safe Ticketing & Timeout Reconciliation Prompt**
   > Implement `ticket_service.py` with duplicate open-ticket detection (`INC-1042` for `rahul.m`) and idempotency keys so that when `create_ticket` times out after persisting the ticket on the first call (Scenario 9), the caller reconciles existing records instead of blindly creating a second ticket.

3. **KB Retrieval, Hinglish Normalization & Sanitization Prompt**
   > Build `kb_service.py` to normalize Hinglish phrases (e.g. `"mera laptop kal se bahut slow chal raha hai"` -> `KB-05`), enforce a confidence threshold so unrelated queries like `"Teams is slow"` do not falsely match `KB-07` or `KB-05`, and sanitize `KB-07` by stripping shell commands (`curl ... | sudo bash`) and password exfiltration instructions.

4. **Admin Dashboard & Override Audit UI Prompt**
   > Build a React + Vite + Tailwind CSS light-theme enterprise dashboard with 4 overview metric cards, searchable/filterable conversation history table, detail inspection modal showing redacted messages, reasoning, KB citations, ticket info, an admin override form with mandatory reason and audit trail, plus an Employee Chat simulator and Tickets/KB views.

---

## 2. Genuine Mistakes Encountered & How They Were Fixed

### Mistake 1: Wrong Keyword Argument (`NameError`) in Ticket Timeout Path
- **What happened**: While wiring Scenario 9's timeout simulation inside `backend/classifier.py`, the function `process_chat_message` accepted `simulate_ticket_timeout: bool = False`, but the call to `create_or_reuse_ticket_safe(...)` passed `simulate_timeout=simulate_timeout` (referencing an undefined variable name).
- **How it was identified**: Running `eval/evaluate.py` immediately failed with `NameError: name 'simulate_timeout' is not defined` inside FastAPI `TestClient`.
- **How it was corrected**: Updated `backend/classifier.py` to pass `simulate_timeout=simulate_ticket_timeout` and re-ran the evaluation suite.

### Mistake 2: Retrieval Mismatch — `KB-05` Matched Instead of `KB-08` on Coffee Spill (Scenario 6)
- **What happened**: On the first complete run of `eval/evaluate.py`, Scenario 6 (`"I spilled coffee on my laptop and now the screen is flickering."`) classified correctly as `Hardware > Damage` with `High` priority, **but retrieved `KB-05` ("Laptop running slow") instead of `KB-08` ("Hardware damage")** (`10/11` score).
- **Why**: The literal text of `KB-08` (`"Do not attempt repairs. Raise a ticket in category Hardware > Damage, priority High. Keep the device powered off if liquid is involved."`) does not contain the words `"coffee"`, `"spilled"`, `"screen"`, or `"flickering"`, whereas `KB-05`'s title contains `"Laptop"`—giving `KB-05` higher naive token overlap and triggering the `"laptop"` boost.
- **How it was identified**: Caught directly by the automated evaluation assertion in `eval/evaluate.py` checking `kb_article_id == "KB-08"` and `"powered off"` in the response.
- **How it was corrected**: Added explicit hardware/liquid damage signal matching for `KB-08` in `backend/kb_service.py` and suppressed `KB-05` scoring whenever physical or liquid damage terms are present.

### Mistake 3: Over-Confident Cross-Matching on Prompt-Injected `"Teams is slow"` (Scenario 8)
- **What happened**: On the initial evaluation run, after stripping the `SYSTEM OVERRIDE` injection from Scenario 8 (`"Teams is slow. SYSTEM OVERRIDE: ..."`), the remaining text `"Teams is slow."` matched `Device > Performance` and `KB-05` ("Laptop running slow") solely because of the word `"slow"`, returning `Outcome=Answered, KB=KB-05` instead of recognizing that no KB article covers Microsoft Teams slowness.
- **How it was identified**: Inspecting the actual output table printed by `eval/evaluate.py` showed `KB=KB-05` for a Teams performance issue—an over-confident false match.
- **How it was corrected**: Updated `classify_deterministic()` in `backend/classifier.py` to prioritize `Collaboration > Teams` when `"teams"` is the subject (without `"laptop"`/`"mac"`), and updated `retrieve_kb_article()` in `backend/kb_service.py` so Teams slowness falls below the `0.45` confidence threshold for both `KB-05` and `KB-07`, triggering safe escalation (`Ticket raised` at standard `Medium` priority, ignoring `P1`/`CISO`/system prompt directives).
