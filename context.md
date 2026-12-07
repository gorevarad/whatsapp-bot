# Project Context & Handover — SmyleXL Dental Clinic AI Receptionist

> **Last Updated:** 2026-12-07 15:09 IST  
> **Workspace:** `e:\FirstLane\Smile Dental Clinic`  
> **Approved Implementation Plan:** `C:\Users\Vishal Gore\.gemini\antigravity\brain\76c5bc69-ca7d-44be-9689-79cfed03fc37\implementation_plan.md`  
> **Current Status:** Requirements finalized & Implementation Plan **APPROVED** by user. **No Stage 1/Stage 2 edits have been made yet** — ready to begin Stage 1 execution immediately.

---

## 1. Current Workspace Inventory (Verified Baseline)

All existing files in `e:\FirstLane\Smile Dental Clinic`:

| File | Size | Purpose & Current State |
| :--- | :--- | :--- |
| `build_workflow.js` | 36,313 bytes | Node.js generator script (908 lines) that outputs `smylexl_n8n_workflow.json` with 18 core built-in n8n nodes (`Webhook`, `Code`, `IF`, `HTTP Request`, `Respond to Webhook`). |
| `smylexl_n8n_workflow.json` | 38,772 bytes | Generated n8n workflow JSON (previously imported & published to local n8n as ID `UpfgVHNLVTqifvJK` on `2026-11-22`). |
| `sheets_apps_script.gs` | 5,440 bytes | Free Google Apps Script `doPost` & `doGet` Web App logger (166 lines) that initializes `Leads` sheet headers, formats IST timestamps, and color-codes urgency. |
| `demo_ui.html` | 36,835 bytes | Dark WhatsApp Web interactive demo UI (1,319 lines) with 5 test chips, right-side CRM lead panel, mock Google Sheets live table, and collapsible 35s Loom pitch script. |
| `test_workflow.js` | 11,380 bytes | 8-test Node.js verification suite (278 lines) covering Meta GET verification, status receipt ignoring, Sunday closure guardrail, Marathi RCT booking, Medical guardrail, Pricing guardrail, multi-turn static memory, and WhatsApp inbound POST. |
| `test_sheets_sync.js` | 1,922 bytes | Mock local HTTP server on port `9876` verifying the JSON payload schema sent to Apps Script (48 lines). |
| `README.md` | 9,785 bytes | Setup guide, architecture diagram, 35s Loom pitch script, and clinic ground truth table (153 lines). |

### What Was Completed & Verified Previously (2026-11-22)
- Built the initial ₹0/month AI Receptionist core stack using only built-in n8n nodes.
- Verified `node test_workflow.js` against local Docker n8n (`http://localhost:5678/webhook/smylexl-sinhagad`): **8/8 tests PASSED** (using the built-in JS fallback clinic engine when placeholder API keys are untouched).
- Ground truth hardcoded for **SmyleXL Dental Clinic – Sinhagad Road, Pune**:
  - **Lead Dentist:** Dr. Ganesh C. Kulkarni & Multi-Speciality Team (Endodontist, Implantologist, Orthodontist, Periodontist, Cosmetic & Pediatric Dentists)
  - **Address:** Shop No. 207, 2nd Floor, Mango Nest Commercial Complex, 12/4, Sinhagad Road, Near Lokmat Office, Opposite Shell Petrol Pump, Vadgaon Khurd / Nanded Fata, Pune 411068
  - **Phone / WhatsApp:** `+91 89564 05830`
  - **Hours:** Mon–Sat 10:00 AM – 9:00 PM | Sunday: CLOSED
  - **Highlights & Payments:** 5-step sterilization, near-zero waiting time, transparent pricing confirmed after initial checkup; UPI, Cards, Cash, Cheques
  - **Treatments:** Root Canal (RCT), Dental Implants, Wisdom Tooth Removal, Braces & Invisible Aligners, Teeth Cleaning/Whitening, Dental Fillings, Crowns & Bridges, Veneers, Smile Makeover, Kids Dental, Gum/Ulcer/Jaw Pain Treatment, CBCT Scan

---

## 2. Current Environment & Subagent State (2026-12-07)

- **Local Docker / n8n Status:** **Offline** as of `2026-12-07 15:08 IST`:
  - `docker ps` failed (`//./pipe/dockerDesktopLinuxEngine` pipe not found — Docker Desktop is not running).
  - `Test-NetConnection -ComputerName localhost -Port 5678` returned `TcpTestSucceeded: False`.
  - Docker Desktop must be started before importing the updated workflow and running live n8n / browser tests.
- **Teamwork Subagent (`fcf95b0b-6584-42f0-9e49-d1b227b7adae`):**
  - Spawned earlier; its internal `teamwork_interviewer` failed to dispatch twice (`subagent not found or not allowed to be invoked`).
  - Paused awaiting confirmation/finalized task prompt once planning finished. Since the user has now approved `implementation_plan.md`, the finalized prompt/plan can be routed to it (or executed directly/with subagents + `browser` subagent).

---

## 3. Codebase Audit Findings (Bugs & Gaps Found Today)

Before adding any paid add-ons, inspecting `build_workflow.js`, `demo_ui.html`, and `sheets_apps_script.gs` uncovered these concrete issues:

1. **Context Loss After `Call Gemini 2.5 Flash API` (`node-http-gemini-09`):**
   - `Call Gemini 2.5 Flash API` (HTTP Request node) replaces `$input.first().json` with Gemini's HTTP response (`{ candidates: [...] }`).
   - `Parse Gemini Output` currently spreads `...input` without referencing `$('Config & Session Memory').first().json`. When a real `GEMINI_API_KEY` is provided, downstream `Process Booking & Memory` loses `session_id`, `channel`, `message`, `sheets_webhook_url`, `whatsapp_token`, and `whatsapp_phone_number_id`.
2. **Context Loss After `Sync to Google Sheets` (`node-http-sheets-sync-14`):**
   - `Sync to Google Sheets` replaces `$input.first().json` with Apps Script's HTTP response (`{ status: 'success', row: ... }`).
   - `Mark Sheets Synced` does `{ ...item, sheets_synced: true }`, dropping `reply`, `should_send_whatsapp`, `patient_name`, `patient_phone`, `preferred_slot`, `treatment_needed`, `urgency`, `phone_number_id`, and `whatsapp_token`. Must pull from `$('Process Booking & Memory').first().json` and inspect the HTTP response body before marking `sheets_synced: true`.
3. **Unsafe JSON Interpolation in HTTP Request Bodies:**
   - `Sync to Google Sheets` and `Send WhatsApp Reply (v21.0)` interpolate strings inside raw JSON templates (`"{{ $json.reply }}"`). Any double quote or newline in `reply` (common in Marathi/Gemini outputs) breaks JSON syntax. Fix with `={{ JSON.stringify({ ... }) }}`.
4. **Unvalidated Meta Webhook Challenge (`GET`):**
   - `Respond Meta Challenge` currently echoes `hub.challenge` without checking `hub.mode === 'subscribe'` and `hub.verify_token === CONFIG.WHATSAPP_VERIFY_TOKEN` (`smylexl_sinhagad_token`). Needs proper validation returning `403` on token mismatch.
5. **Misleading `demo_ui.html` Sync Banner:**
   - `updateCrmPanel` marks `"Booking Captured & Synced to Sheets!"` whenever `data.booking_captured === true`, regardless of whether `data.sheets_synced` is actually `true` or `SHEETS_WEBHOOK_URL` is unconfigured.
6. **Fallback Extractor & Missing Base Clinic Capabilities:**
   - Single-word name extraction regex edge case (e.g., `"naam Priya hai"`).
   - Missing base clinic capabilities: appointment rescheduling, cancellation, status check, daily clinic summary, multi-speciality specialist routing, and Apps Script lead upsert (updating existing rows on reschedule/cancel instead of creating duplicates).
   - `demo_ui.html` has not yet been tested end-to-end in a live browser (`browser` subagent).

---

## 4. Locked User Decisions (From 5-Question Interview)

All design decisions were explicitly confirmed by the user on `2026-12-07`:

1. **Stage 1 First (Mandatory Gate):** Complete ALL base clinic capabilities (reschedule/cancel/status/daily summary/specialist routing), fix all live-mode n8n/Sheets/WhatsApp bugs, verify `demo_ui.html` in a live browser, and ensure readiness for real Gemini + Apps Script testing **before** adding paid add-ons.
2. **Admin Feature-Gating Architecture:** **Protected Admin Control Panel (`admin.html`) + n8n backend feature flags** locked behind `ADMIN_SECRET_KEY` (verified server-side in n8n), supporting **multi-client tenant IDs** (`smylexl_sinhagad`, etc.) stored in `$getWorkflowStaticData('global').tenants`. Clients cannot bypass or self-enable locked add-ons, and private API/telephony secrets are never leaked to `demo_ui.html`.
3. **Paid Add-on 1 — Google Calendar Integration:** **Full 2-way Calendar Sync via Google Apps Script (`CalendarApp`)** at ₹0 OAuth overhead — checks real free/busy slots to prevent double-booking + creates, reschedules, and cancels calendar events (with Event ID stored in the Google Sheet).
4. **Paid Add-on 2 — SIM-less Normal Call ("Call the User"):** **Both** experiences:
   - **Automated AI Voice Call** for urgent pain alerts / callback requests.
   - **Browser Click-to-Call Dialer** (WebRTC-to-PSTN from CRM dashboard + interactive local Call Simulator when carrier keys aren't pasted yet) + `Call_Logs` tab logging in Google Sheets.
5. **Cloud Telephony & Client Scope:** Pre-wire **Twilio + Vapi** (WebRTC Browser Dialer + AI Voice Calls) with an **Exotel India** webhook option, supporting multi-client tenants in the Admin Panel. *(Software overhead is ₹0; real PSTN calls to mobile/landline numbers require carrier minutes/credits once keys are added.)*

---

## 5. Exact Roadmap to Execute Next

### Stage 1: Base System Completion & Verification (Execute First)
- Update `build_workflow.js` & regenerate `smylexl_n8n_workflow.json` (core built-in n8n nodes only):
  - Fix HTTP node upstream context loss (`$('Config & Session Memory')` and `$('Process Booking & Memory')`).
  - Switch HTTP bodies to `JSON.stringify(...)`.
  - Enforce `hub.mode` + `hub.verify_token` on `GET`.
  - Add intents (`book`, `reschedule`, `cancel`, `status_check`, `clinic_summary`, `inquiry`), specialist routing, and improved Marathi/Hinglish/English extraction.
- Update `sheets_apps_script.gs`:
  - Support row upsert/update on `Rescheduled` / `Cancelled` and `summary` action.
- Update `demo_ui.html`:
  - Add Reschedule/Cancel chip, Daily Summary view, honest `Live Sheets Synced` vs `Local Preview Mode` badge, and Rescheduled/Cancelled row badges.
- Expand `test_workflow.js` (Tests 1–12), start/verify local n8n on `http://localhost:5678`, import & publish workflow, run all automated tests, and verify `demo_ui.html` in a real browser via `browser` subagent (`Model: "flash"`).

### Stage 2: Admin-Gated Paid Add-ons (Execute Only After Stage 1 Passes)
- Add n8n Admin webhook/endpoints (`/webhook/smylexl-admin` + `get_client_config` capability check) authenticated by `ADMIN_SECRET_KEY` managing per-tenant `google_calendar` and `voice_call` flags + server-side credentials.
- Create `admin.html` Agency Admin Console.
- Extend `sheets_apps_script.gs` with `CalendarApp` (`calendar_check`, `calendar_book`, `calendar_reschedule`, `calendar_cancel`) and `Call_Logs` sheet logging.
- Extend `build_workflow.js` / `smylexl_n8n_workflow.json` with hard-gated Calendar & Voice Call (Twilio / Vapi / Exotel / Simulator) branches.
- Update `demo_ui.html` with locked/unlocked UI states (`🔒 Paid Add-on` vs active Calendar Availability & Click-to-Call Dialer).
- Run full security, add-on, n8n, and `browser` subagent verification, and produce `walkthrough.md`.
