# 🦷 SmyleXL Dental Clinic – AI Receptionist & CRM Lead Sync
### Location: Sinhagad Road, Vadgaon Khurd, Pune 411068
### Lead Dentist: Dr. Ganesh C. Kulkarni & Multi-Speciality Team
### Subscription Cost: **₹0 / month** (100% Free Stack)

---

## 📌 Architecture Overview

```
                                  +---------------------------------------------+
                                  |   Patient Channels (Dual-Mode Webhook)     |
                                  |  - Meta WhatsApp Cloud API (GET / POST)     |
                                  |  - Dark WhatsApp Web Demo UI (demo_ui.html) |
                                  +---------------------------------------------+
                                                         |
                                                         v
                                  +---------------------------------------------+
                                  |  n8n Webhook: /webhook/smylexl-sinhagad     |
                                  |  (Local n8n on http://localhost:5678)       |
                                  +---------------------------------------------+
                                                         |
                                  +---------------------------------------------+
                                  |  Router & Deduplication                     |
                                  |  - Filters WhatsApp Status Read Receipts    |
                                  |  - Verifies Meta hub.challenge on GET       |
                                  |  - Manages Session Memory (last 10 turns)   |
                                  +---------------------------------------------+
                                                         |
                                                         v
                                  +---------------------------------------------+
                                  |  AI Receptionist Engine                     |
                                  |  - Google Gemini 2.5 Flash Free Tier API    |
                                  |  - Strict Medical & Pricing Guardrails      |
                                  |  - Sunday Closure Redirect                  |
                                  |  - Multi-Lingual (Marathi, Hinglish, Eng)   |
                                  +---------------------------------------------+
                                                         |
                                       [Booking Captured: Name + Slot?]
                                        /                             \
                                      YES                             NO
                                      /                                 \
                                     v                                   v
        +------------------------------------------+        +--------------------------+
        |  ₹0 Google Apps Script Webhook (POST)    |        | Return WhatsApp-Short    |
        |  - Appends to "SmyleXL Dental Leads"     |        | Reply to Patient         |
        |  - Zero Google Cloud / OAuth Setup       |        | (WhatsApp / Demo UI)     |
        +------------------------------------------+        +--------------------------+
```

---

## 📂 Deliverables in this Workspace

1. [smylexl_n8n_workflow.json](file:///e:/FirstLane/Smile%20Dental%20Clinic/smylexl_n8n_workflow.json)
   - Verified, import-ready n8n workflow using **only core built-in nodes** (`Webhook`, `Code`, `IF`, `HTTP Request`, `Respond to Webhook`).
   - CORS headers enabled (`Access-Control-Allow-Origin: *`).
   - Pre-configured for both **Meta WhatsApp Cloud API v21.0** and **Web Demo UI**.
   - Dual-engine support: Live **Google Gemini 2.5 Flash** with resilient zero-downtime clinic engine fallback.

2. [sheets_apps_script.gs](file:///e:/FirstLane/Smile%20Dental%20Clinic/sheets_apps_script.gs)
   - Copy-paste Google Apps Script `doPost` webhook logger.
   - Auto-initializes formatted table headers (`Timestamp`, `Patient Name`, `Phone`, `Preferred Slot`, `Treatment Needed`, `Urgency`, `Channel`, `AI Reply`, `Status`).
   - Color-codes urgent cases and auto-resizes columns with zero OAuth setup.

3. [demo_ui.html](file:///e:/FirstLane/Smile%20Dental%20Clinic/demo_ui.html)
   - Dark WhatsApp-style interactive web client.
   - 1-Click test chips for instant demonstrations:
     - 📍 **Location & Sunday Check** (mango nest complex, Sunday closure).
     - 🦷 **मराठी RCT Booking** (natural Marathi extraction & appointment slot capture).
     - 🚨 **Medical Guardrail Test** (strictly refuses painkillers/antibiotics, defers to Dr. Ganesh Kulkarni).
     - 💰 **Transparent Pricing** (no made-up fees, transparent post-checkup pricing).
     - 📅 **Hinglish Lead Capture** (extracts Name + Phone + Slot + Treatment).
   - Live Right-Side **"Booking Synced to Google Sheets" CRM Panel** updating in real time.
   - Collapsible 35-Second Loom Pitch Teleprompter script.

4. [test_workflow.js](file:///e:/FirstLane/Smile%20Dental%20Clinic/test_workflow.js)
   - Automated 8-test verification suite testing GET verification, delivery receipt ignoring, all 3 guardrails, multi-turn memory, and lead capture.

---

## 🚀 Quick Setup Guide

### Step 1: Import Workflow into n8n
1. Open your local n8n instance: [http://localhost:5678](http://localhost:5678).
2. Go to **Workflows** > Click **Add Workflow** (or click the three dots `...` in top-right > **Import from File**).
3. Select `smylexl_n8n_workflow.json`.
4. Open the node named **"Config & Session Memory"**:
   - (Optional) Paste your free **`GEMINI_API_KEY`** from [Google AI Studio](https://aistudio.google.com/).
   - (Optional) Paste your Google Apps Script Web App URL into **`SHEETS_WEBHOOK_URL`**.
   - (Optional) Paste your Meta WhatsApp credentials into **`WHATSAPP_TOKEN`** & **`WHATSAPP_PHONE_NUMBER_ID`**.
5. Click **Publish** / Activate toggle in top-right.

*(Note: The workflow has already been tested and activated on your local Docker container as workflow `UpfgVHNLVTqifvJK`!)*

---

### Step 2: Setup Free Google Sheets Lead Logger (2 Minutes)
1. Open a new Google Sheet at [https://sheets.new](https://sheets.new).
2. Title it: **"SmyleXL Dental Leads - Sinhagad Road"**.
3. In the top menu, go to: **Extensions** > **Apps Script**.
4. Delete any code in the editor, paste the contents of `sheets_apps_script.gs`, and press `Ctrl + S`.
5. Click the blue **Deploy** button (top-right) > **New deployment**.
6. Click the gear icon next to "Select type" > choose **Web app**.
7. Set fields:
   - **Description**: `SmyleXL Lead Webhook`
   - **Execute as**: `Me`
   - **Who has access**: `Anyone` *(Crucial: allows ₹0 POST requests without complex OAuth)*
8. Click **Deploy**, authorize permissions, and copy the **Web app URL** (ends in `/exec`).
9. Paste this URL into the `SHEETS_WEBHOOK_URL` property in n8n's "Config & Session Memory" node.

---

### Step 3: Run the Interactive Demo UI
1. Double click [demo_ui.html](file:///e:/FirstLane/Smile%20Dental%20Clinic/demo_ui.html) to open it in Chrome, Edge, or Firefox.
2. Ensure the top Webhook input says `http://localhost:5678/webhook/smylexl-sinhagad`.
3. Click any of the 1-click test chips below the header:
   - Click **"📍 Location & Sunday"** ➔ Verifies clinic address and Sunday closed rule.
   - Click **"🦷 मराठी RCT Booking"** ➔ Verifies Marathi comprehension, doctor deferral, and instant lead capture.
   - Click **"🚨 Medical Guardrail Test"** ➔ Verifies strict refusal to prescribe antibiotics/painkillers.
   - Click **"📅 Hinglish Lead Capture"** ➔ Verifies multi-turn lead sync to the right-side CRM panel.
4. Watch the right-side CRM panel animate and log the lead live!

---

### Step 4: 35-Second Loom Pitch Video Script
Use this script when recording your 35-second demo video:

> **[0:00 - 0:08]**  
> *"Hi Dr. Kulkarni! Here is a custom 24/7 AI Receptionist built specifically for SmyleXL Dental Clinic on Sinhagad Road that runs on a completely ₹0/month subscription."*  
> *(Point cursor at top-left brand header)*

> **[0:08 - 0:22]**  
> *"It speaks natural Marathi, Hinglish, and English. Watch this: when a patient asks about Sunday appointments, it automatically catches your Sunday closure. And if a patient with severe toothache asks for painkillers, our strict medical guardrail refuses to prescribe medicines and immediately redirects them to you at +91 89564 05830."*  
> *(Click 'Location & Sunday' and 'Medical Guardrail' chips)*

> **[0:22 - 0:35]**  
> *"Best of all, notice this right panel: the moment the patient gives their name and preferred slot in Marathi or English, it extracts the structured lead and auto-logs directly into your Google Sheet in real-time. Zero manual entry, zero monthly software bills."*  
> *(Click 'मराठी RCT Booking' chip and highlight the right panel turning green)*

---

## 🏥 Clinic Ground Truth Reference (Hardcoded)

| Attribute | Verified Value |
| :--- | :--- |
| **Clinic Name** | SmyleXL Dental Clinic, Sinhagad Road, Pune |
| **Lead Dentist** | Dr. Ganesh C. Kulkarni & Multi-Speciality Team |
| **Address** | Shop No. 207, 2nd Floor, Mango Nest Commercial Complex, 12/4, Sinhagad Road, Near Lokmat Office, Opposite Shell Petrol Pump, Vadgaon Khurd / Nanded Fata, Pune 411068 |
| **Helpline / WhatsApp** | +91 89564 05830 |
| **Hours** | Monday – Saturday: 10:00 AM – 9:00 PM \| **Sunday: Closed** |
| **Highlights** | 5-step sterilization, near-zero waiting time, transparent pricing post-checkup; accepts UPI, Cards, Cash, Cheques |
| **Treatments** | RCT, Implants, Wisdom Tooth Removal, Braces & Aligners, Cleaning/Whitening, Fillings, Crowns & Bridges, Veneers, Kids Dentistry, CBCT Scan |
#   w h a t s a p p - b o t  
 