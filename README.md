# SmyleXL Dental Clinic — Multi-Tenant AI Receptionist Platform

**Initial Deployment:** SmyleXL Dental Clinic — Sinhagad Road, Pune, Maharashtra, India (`smylexl_sinhagad`)  
**Lead Dentist:** Dr. Ganesh C. Kulkarni & Multi-Speciality Team  
**Address:** Shop No. 207, 2nd Floor, Mango Nest Commercial Complex, 12/4, Sinhagad Road, Near Lokmat Office, Opposite Shell Petrol Pump, Vadgaon Khurd / Nanded Fata, Pune 411068  
**Helpline / WhatsApp:** +91 89564 05830  
**Timings:** Monday–Saturday 10:00 AM – 9:00 PM IST | Sunday: **CLOSED**

---

## 1. Platform Overview & Architecture

SmyleXL AI Receptionist is a self-hostable, ₹0/month-core multi-tenant WhatsApp & Web AI Receptionist platform built on **100% free built-in n8n nodes** (`Webhook`, `Code`, `IF`, `HTTP Request`, `Respond to Webhook`) with an integrated Node.js/Express execution server (`server.js` + `workflow_runner.js`).

### Stage 1 — Core Receptionist (`₹0/Mo Base Stack`)
- **Multilingual Conversational Receptionist:** Understands and responds naturally in **English, Hindi, Marathi (मराठी), and Hinglish**.
- **6 Core Intents:**
  1. `book` — Captures new appointments once Patient Name + (Phone OR Preferred Slot) are provided; never fabricates confirmations on incomplete requests.
  2. `reschedule` — Updates existing patient appointments in session memory and Google Sheets without creating duplicate rows.
  3. `cancel` — Marks existing appointments as `Cancelled` in memory and Google Sheets; prompts for patient name/phone if missing.
  4. `status_check` — Looks up and reports current appointment status (`New Lead`, `Rescheduled`, `Cancelled`).
  5. `inquiry` — Answers clinic location, hours, multi-speciality team, and sterilization questions.
  6. `clinic_summary` — Returns real-time daily reception KPIs (`total_today`, `new_leads`, `rescheduled`, `cancelled`, `urgent_count`) in **Asia/Kolkata (IST)**.
- **Strict Clinical, Pricing & Sunday Guardrails:**
  - **Medical Guardrail:** Never diagnoses conditions or prescribes antibiotics/painkillers; defers clinical questions to Dr. Ganesh C. Kulkarni and flags `callback_requested: true` + `human_handoff: true`.
  - **Pricing Guardrail:** Never invents treatment prices; explains that exact pricing is confirmed transparently after the initial checkup.
  - **Sunday Closure Guardrail:** Rejects Sunday appointment requests and suggests Monday–Saturday 10:00 AM – 9:00 PM IST slots.
- **Multi-Speciality Routing:**
  - `Endodontist & Dr. Ganesh Kulkarni` → Root Canal Treatment (RCT)
  - `Implantologist & Dr. Ganesh Kulkarni` → Dental Implants
  - `Orthodontist & Dr. Ganesh Kulkarni` → Braces & Invisible Aligners
  - `Periodontist & Dr. Ganesh Kulkarni` → Gum, Bleeding & Ulcer Care
  - `Cosmetic Dentist & Dr. Ganesh Kulkarni` → Veneers, Whitening & Smile Makeover
  - `Pediatric Dentist & Dr. Ganesh Kulkarni` → Kids Dental
- **Google Sheets CRM Integration (`sheets_apps_script.gs`):** Upserts patient leads by normalized 10-digit phone or name, preventing duplicate rows on repeat bookings, reschedules, or cancellations.

### Stage 2 — Agency Admin Console & Feature-Gated Paid Add-ons
- **Agency Admin Panel (`/admin.html` & `/webhook/smylexl-admin`):**
  - Protected server-side by `ADMIN_SECRET_KEY` (`X-Admin-Key` header). Invalid or missing keys return `HTTP 401 Unauthorized`.
  - Multi-tenant switcher and provisioning (`upsert_tenant` / `upsert_client`) with strict tenant isolation (`client_id`) across leads, sessions, summaries, calendar events, and call logs.
  - Server-side credential vault (`update_keys`) for Google Apps Script URL, Google Calendar ID, and voice carrier credentials (Twilio / Vapi / Exotel). Secrets are never returned by public endpoints.
- **Paid Add-on 1 — 2-Way Google Calendar Sync (`google_calendar`):**
  - **Locked by default (`enabled: false`):** Any request to `calendar_check` or `calendar_book` is blocked server-side with `HTTP 403 ADDON_DISABLED`.
  - **When unlocked via Agency Admin:** Performs real-time slot availability checks (`calendar_check`), books confirmed slots (`calendar_book`), rejects Sunday slots (`closed_sunday`), prevents double-booking conflicts (`conflict` with suggested IST slots), and syncs with Google CalendarApp in `Asia/Kolkata` timezone.
- **Paid Add-on 2 — SIM-less Voice Calling & Browser Click-to-Call (`voice_call`):**
  - **Locked by default (`enabled: false`):** Any request to `initiate_call` is blocked server-side with `HTTP 403 ADDON_DISABLED`.
  - **When unlocked via Agency Admin:** Enables the Browser Click-to-Call Dialer in `demo_ui.html`, automatic AI outbound callbacks on urgent dental pain chats, live carrier dispatch (Twilio / Vapi / Exotel) or honest **Local Call Simulator** fallback, and call auditing in the `Call_Logs` Google Sheet tab.

---

## 2. Repository Structure

| File | Description |
| :--- | :--- |
| `build_workflow.js` | Generator script that builds the 61-node `smylexl_n8n_workflow.json` using strictly free built-in n8n nodes. |
| `smylexl_n8n_workflow.json` | Importable n8n workflow JSON handling `/webhook/smylexl-sinhagad` (GET/POST) and `/webhook/smylexl-admin` (POST). |
| `workflow_runner.js` | In-process n8n workflow graph engine executing `smylexl_n8n_workflow.json` identically to n8n runtime. |
| `server.js` | Express server on port `3000` serving `/demo_ui.html`, `/admin.html`, `/health`, and `/webhook/:webhookPath`. |
| `demo_ui.html` | Interactive WhatsApp Web + Google Sheets CRM + Feature-Gated Calendar & Click-to-Call Reception UI. |
| `admin.html` | Agency Admin Console for multi-tenant management, add-on feature gating, and server-side credential configuration. |
| `sheets_apps_script.gs` | Google Apps Script Web App for `Leads` sheet upsert, `CalendarApp` 2-way IST sync, and `Call_Logs` recording. |
| `test_workflow.js` | End-to-end automated verification suite (20 Stage 1 & Stage 2 tests). |
| `test_sheets_sync.js` | Automated verification suite for Google Apps Script CRM upsert, duplicate prevention, Calendar, and `Call_Logs`. |
| `workflow_runner.test.js` | Node.js `node:test` unit test suite for `workflow_runner.js`. |
| `walkthrough.md` | Full engineering walkthrough, test report, and completion checklist. |

---

## 3. Quick Start & Deployment Guide

### Option A: Run Directly with Built-In Express Workflow Server (Port 3000)
```bash
npm install
node build_workflow.js
npm start
```
- **Clinic Reception UI:** `http://localhost:3000/` (or `http://localhost:3000/demo_ui.html`)
- **Agency Admin Console:** `http://localhost:3000/admin.html`
- **Reception Webhook:** `http://localhost:3000/webhook/smylexl-sinhagad`
- **Admin Webhook:** `http://localhost:3000/webhook/smylexl-admin`

### Option B: Self-Hosted Docker n8n Deployment (Port 5678)
```bash
docker run -it --rm --name n8n -p 5678:5678 -v n8n_data:/home/node/.n8n docker.n8n.io/n8nio/n8n
```
1. Open `http://localhost:5678` and import `smylexl_n8n_workflow.json`.
2. Toggle the workflow to **Active**.
3. In `demo_ui.html`, set the Webhook URL to `http://localhost:5678/webhook/smylexl-sinhagad` (or use `/webhook/smylexl-sinhagad` on port 3000).

---

## 4. Integration Configuration Guide

1. **Environment Variables (`.env` / `.env.example`):**
   - `ADMIN_SECRET_KEY`: Server-side password for `/admin.html` and `/webhook/smylexl-admin` (default in dev: `smylexl_admin_secret_2026`).
   - `GEMINI_API_KEY`: Optional Google Gemini 2.5 Flash API key (falls back to built-in deterministic multilingual clinic engine when omitted).
   - `SHEETS_WEBHOOK_URL`: Deployed Google Apps Script Web App URL.
2. **Google Sheets & CalendarApp (`sheets_apps_script.gs`):**
   - Create a Google Sheet, open **Extensions → Apps Script**, paste `sheets_apps_script.gs`, and click **Deploy → New deployment → Web app** (`Execute as: Me`, `Who has access: Anyone`).
   - Paste the Web App URL into **Agency Admin Console → Server-Side Integration Credentials** (or `SHEETS_WEBHOOK_URL`).
3. **Meta WhatsApp Cloud API (v21.0):**
   - Configure your Meta Callback URL to `/webhook/smylexl-sinhagad` with Verify Token `smylexl_sinhagad_token`.

---

## 5. Running the Automated Verification Suites

```bash
# Regenerate 61-node n8n workflow JSON
node build_workflow.js

# Run 20-test Stage 1 + Stage 2 workflow verification suite
node test_workflow.js --sim

# Run Google Apps Script CRM, Calendar & Call_Logs test suite
node test_sheets_sync.js

# Run unit tests
node --test workflow_runner.test.js
```