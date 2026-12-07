# SmyleXL AI Receptionist — Engineering Walkthrough & Verification Report

## 1. Repository Audit & Foundation Preserved
All original project files (`README.md`, `build_workflow.js`, `smylexl_n8n_workflow.json`, `sheets_apps_script.gs`, `demo_ui.html`, `test_workflow.js`, `test_sheets_sync.js`) were audited first and preserved as the architectural foundation:
- Added `package.json`, `server.js`, and `workflow_runner.js` so the container boots cleanly on port `3000` (`0.0.0.0`) and executes the generated 61-node `smylexl_n8n_workflow.json` graph directly on `/webhook/smylexl-sinhagad` and `/webhook/smylexl-admin`.
- Maintained 100% compatibility with self-hosted n8n using only free built-in nodes (`n8n-nodes-base.webhook`, `n8n-nodes-base.code`, `n8n-nodes-base.if`, `n8n-nodes-base.httpRequest`, `n8n-nodes-base.respondToWebhook`).

## 2. Stage 1 — Core Receptionist & CRM Deliverables
- **Multilingual Conversational Engine (`build_workflow.js`):**
  - Supports English, Hindi, Marathi, and Hinglish across multi-turn sessions (`staticData.sessions`).
  - Never fabricates confirmations: incomplete booking (`"Mujhe appointment book karna hai"`), rescheduling, or cancellation (`"Mera appointment cancel karo"`) prompts ask follow-up questions for missing patient name/phone/slot and keep `booking_captured: false`.
  - Enforces strict medical guardrails (never prescribes antibiotics/painkillers, defers to Dr. Ganesh C. Kulkarni, sets `callback_requested: true` and `human_handoff: true`), transparent pricing guardrails, and Sunday closure rules.
  - Routes treatments to the appropriate specialist (`Endodontist`, `Implantologist`, `Orthodontist`, `Periodontist`, `Cosmetic Dentist`, `Pediatric Dentist`).
- **Google Sheets CRM (`sheets_apps_script.gs`):**
  - Upserts rows in the `Leads` tab by normalized 10-digit phone or patient name so repeat bookings, reschedules, and cancellations update existing rows rather than creating duplicates.
  - Computes daily reception summaries in `Asia/Kolkata` (IST).

## 3. Stage 2 — Multi-Tenant Agency Admin & Paid Add-ons
- **Agency Admin Console (`/admin.html` & `/webhook/smylexl-admin`):**
  - Server-side `ADMIN_SECRET_KEY` authentication (`HTTP 401` on invalid/missing key; key held in memory only, never persisted in `localStorage` or leaked in `get_client_config`).
  - Multi-tenant switcher and provisioning (`smylexl_sinhagad` default + isolated additional tenants) with strict `client_id` isolation across leads, summaries, calendar events, and call logs.
- **Paid Add-on 1 — Google Calendar 2-Way Sync (`google_calendar`):**
  - Locked by default (`HTTP 403 ADDON_DISABLED`).
  - When unlocked in `/admin.html`, supports `calendar_check`, `calendar_book`, `calendar_reschedule`, and `calendar_cancel` in `Asia/Kolkata (IST)`, rejects Sundays (`closed_sunday`), prevents double-booking (`conflict` + `suggested_slots`), and handles partial sync failures safely (`calendar_sync_failed` while preserving the patient lead).
- **Paid Add-on 2 — SIM-less Voice Calling & Browser Click-to-Call (`voice_call`):**
  - Locked by default (`HTTP 403 ADDON_DISABLED`).
  - When unlocked in `/admin.html`, enables the Browser Click-to-Call Dialer in `demo_ui.html`, auto-triggers outbound AI callbacks on urgent pain chats, clearly distinguishes **Local Call Simulator** from **Live Carrier (Twilio/Vapi/Exotel)**, and logs every call to `Call_Logs` with `failure_reason` tracking.

## 4. Automated Test Suite & Browser Verification Report
- **`node test_workflow.js --sim`:** **20 / 20 PASSED**
  - Tests 1–12: Meta Hub GET challenge (200) & invalid token (403), status receipt ignore, Sunday closure guardrail, Marathi RCT extraction & specialist routing, medical & pricing guardrails, multi-turn session memory & stop-word trimming, WhatsApp Cloud API v21.0 inbound payload, reschedule/cancel/status_check/clinic_summary lifecycle, upstream context preservation across HTTP nodes, and Marathi/quote/newline JSON safety.
  - Tests 13–20: Incomplete booking/cancel follow-up guardrails, multi-speciality routing & human handoff, public client config default locked state & zero secret leakage, hard backend feature gate (`403 ADDON_DISABLED`), admin auth (`401` vs `200`), Google Calendar unlock/book/conflict/Sunday rules, SIM-less Voice Calling unlock/click-to-call/`Call_Logs`, and multi-tenant isolation + built-in n8n node audit.
- **`node test_sheets_sync.js`:** **6 / 6 PASSED** (New Lead append, duplicate phone prevention, reschedule row update, IST daily summary, Calendar booking & conflict detection, `Call_Logs` recording).
- **`node --test workflow_runner.test.js`:** **3 / 3 PASSED**.
- **Environment Note:** Local Docker n8n on `http://localhost:5678` is not running in this container environment (`LOCAL_N8N_UNAVAILABLE`); all webhooks are served live on port `3000` by `server.js` + `workflow_runner.js` executing `smylexl_n8n_workflow.json`, and verified in real Chromium via `playwright-cli` on desktop (`1440x900`) and mobile (`390x844`) viewports with zero console errors and zero horizontal overflow.
