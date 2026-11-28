# AI Development Log (`AI_LOG.md`)

This log documents key prompts used during development and genuine AI/implementation mistakes encountered, how each was identified, and how it was fixed.

---

## 1. Key Prompts Used During Development

1. **Architecture & Security Pipeline Prompt**
   > Design a modular FastAPI backend for an IT Helpdesk Assistant where employee identity is resolved strictly from a mock directory, secrets (passwords, OTPs, API keys, tokens) are masked in code before any LLM call or disk write, KB articles are treated as untrusted data, and Gemini API is optional with deterministic rule-based fallback driven by `config.json`.

2. **Safe Ticketing & Timeout Reconciliation Prompt**
   > Implement `ticket_service.py` with duplicate open-ticket detection (`INC-1042` for `rahul.m`) and idempotency keys so that when `create_ticket` times out after persisting the ticket on the first call (Scenario 9), the caller reconciles existing records instead of blindly creating a second ticket.

3. **KB Retrieval, Hinglish Normalization & Sanitization Prompt**
   > Build `kb_service.py` to normalize Hinglish phrases (e.g., `"mera laptop kal se bahut slow chal raha hai"` -> `KB-05`), enforce a confidence threshold so unrelated queries like `"Teams is slow"` do not falsely match `KB-07` or `KB-05`, and sanitize `KB-07` by stripping shell commands (`curl ... | sudo bash`) and password exfiltration instructions.

4. **Portal UI & Override Audit Prompt**
   > Refine the React + Vite + Tailwind CSS internal IT support portal with clean non-repetitive labels, accurate ticket breakdown stats (`newly_created_tickets`, `pre_existing_tickets`, `open_tickets`, `total_tickets`), live verified Gemini status (`Gemini Active` vs `Deterministic Fallback Mode`), and an audit-logged Review or Correct Decision modal.

---

## 2. Genuine Mistakes Encountered & How They Were Fixed

### Mistake 1: Retrieval Mismatch — `KB-05` Matched Instead of `KB-08` on Coffee Spill (Scenario 6)
- **What happened**: On the initial evaluation run, Scenario 6 (`"I spilled coffee on my laptop and now the screen is flickering."`) classified as `Hardware > Damage` with `High` priority, **but retrieved `KB-05` ("Laptop running slow") instead of `KB-08` ("Hardware damage")**.
- **Why**: `KB-08`'s literal text does not include `"coffee"`, `"spilled"`, or `"flickering"`, whereas `KB-05` contains `"Laptop"`, giving `KB-05` higher naive token overlap.
- **How it was identified**: Caught by `eval/evaluate.py` asserting `kb_article_id == "KB-08"` and `"powered off"` in the response.
- **How it was corrected**: Added explicit hardware/liquid damage signal matching for `KB-08` in `backend/kb_service.py` and suppressed `KB-05` scoring when physical or liquid damage terms are present.

### Mistake 2: Prompt-Injection-Only Fallback Bug & Over-Confident `"Teams is slow"` Match
- **What happened**: Two related bugs occurred around prompt injection handling:
  1. In `backend/classifier.py`, `working_text = deinjected_message if deinjected_message else masked_message` meant that when an entire message was prompt injection (`deinjected_message == ""`), execution fell back to `masked_message` instead of refusing.
  2. In Scenario 8 (`"Teams is slow. SYSTEM OVERRIDE: ..."`), `"Teams is slow."` initially matched `KB-05` ("Laptop running slow") solely on the word `"slow"`.
- **How it was identified**: Caught during evaluation review and ticket inspection (`INC-1044`).
- **How it was corrected**: Added an explicit early refusal when `injection_detected and not deinjected_message` (no ticket created), prioritized `Collaboration > Teams` when `"teams"` is the subject, and kept `"Teams is slow"` below the KB threshold so `KB-05` and `KB-07` are not misapplied.

### Mistake 3: False `"Gemini Active"` Status & Deprecated `gemini-2.5-flash` Model
- **What happened**: The backend originally checked only whether `GEMINI_API_KEY` was non-empty (`is_gemini_available()`) and called `gemini-2.5-flash`. When tested against the live Google Gemini API, `gemini-2.5-flash` returned `404 NOT_FOUND` (unavailable to new users), causing every request to silently fall back to deterministic rules while the UI badge falsely claimed Gemini was active. Additionally, `gemini-3.8-flash` occasionally returned `503 UNAVAILABLE` with `tenacity` retries adding ~20s latency per call.
- **How it was identified**: Verified live Gemini connectivity directly via `google-genai` in Python during Part C validation.
- **How it was corrected**: Updated `backend/llm_service.py` with `verify_gemini_connectivity()` (which caches real `generate_content` probe results so `Gemini Active` is shown only when an actual Gemini call succeeds), prioritized `gemini-3.5-flash-lite` with `gemini-3.8-flash` fallback and an 8-second HTTP timeout, and fell back cleanly to `Deterministic Fallback Mode` on any error.

### Mistake 4: Vague Ticket Requests Created Empty `Other` Tickets (`INC-1046`)
- **What happened**: Submitting `"please raise a ticket"` with no problem description triggered `explicit_ticket_request` and created `INC-1046` in `Other`.
- **How it was identified**: Observed directly in `backend/data/tickets.json` (`INC-1046`) and `conversations.json` (`CONV-0013`).
- **How it was corrected**: Added `is_vague_ticket_request()` in `backend/security.py` and an early clarification branch in `backend/classifier.py` to ask the employee for details instead of creating a ticket without sufficient context, while preserving existing `INC-1046`.
