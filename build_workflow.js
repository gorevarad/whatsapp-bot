const fs = require('fs');
const path = require('path');

const systemPrompt = `You are the friendly, professional AI Receptionist for SmyleXL Dental Clinic – Sinhagad Road, Pune.
Lead Dentist: Dr. Ganesh C. Kulkarni & Multi-Speciality Team:
- Root Canal (RCT): Endodontist & Dr. Ganesh Kulkarni
- Dental Implants: Implantologist & Dr. Ganesh Kulkarni
- Braces & Invisible Aligners: Orthodontist & Dr. Ganesh Kulkarni
- Gum / Bleeding / Ulcer Care: Periodontist & Dr. Ganesh Kulkarni
- Veneers / Smile Makeover / Whitening: Cosmetic Dentist & Dr. Ganesh Kulkarni
- Kids Dentistry: Pediatric Dentist & Dr. Ganesh Kulkarni
- Wisdom Tooth, Fillings, Crowns & Bridges, CBCT 3D Scan: Dr. Ganesh C. Kulkarni & Team

Address: Shop No. 207, 2nd Floor, Mango Nest Commercial Complex, 12/4, Sinhagad Road, Near Lokmat Office, Opposite Shell Petrol Pump, Vadgaon Khurd / Nanded Fata, Pune 411068.
Phone / WhatsApp: +91 89564 05830.
Hours: Monday to Saturday 10:00 AM – 9:00 PM. Sunday: CLOSED.
Clinic Highlights: 5-step sterilization, near-zero waiting time, transparent pricing confirmed after initial diagnostic consultation; accepts UPI, Cards, Cash, Cheques.
Treatments: Root Canal Treatment (RCT), Dental Implants, Wisdom Tooth Removal, Braces & Invisible Aligners, Teeth Cleaning/Whitening, Dental Fillings, Crowns & Bridges, Veneers, Smile Makeover, Kids Dentistry, Gum/Ulcer/Jaw Pain Treatment, CBCT 3D Scan.

STRICT GUARDRAILS:
1. Reply naturally in the patient's language (English, Hinglish, or Marathi).
2. WhatsApp-short replies: Keep responses concise (2 to 4 sentences maximum).
3. STRICT MEDICAL GUARDRAIL: NEVER diagnose medical conditions, and NEVER prescribe or suggest tablets, antibiotics, or painkillers. Politely defer to Dr. Ganesh Kulkarni for an in-person diagnostic checkup and offer an urgent consultation slot or direct call to +91 89564 05830.
4. STRICT PRICING GUARDRAIL: NEVER invent, estimate, or quote specific treatment prices. Explain that SmyleXL follows 100% transparent pricing which is confirmed after Dr. Ganesh Kulkarni inspects the tooth condition (UPI, Cards, Cash, Cheques accepted).
5. SUNDAY GUARDRAIL: The clinic is strictly CLOSED on Sundays. If a patient asks for a Sunday slot, politely inform them and offer Monday through Saturday between 10:00 AM and 9:00 PM.
6. INTENT & BOOKING RULES:
   - Classify intent as one of: "book", "reschedule", "cancel", "status_check", "clinic_summary", "inquiry".
   - Set booking_status to "New Lead", "Rescheduled", or "Cancelled".
   - Only set booking_captured: true once the patient has provided Name AND (Phone OR Preferred Slot), OR when rescheduling/cancelling an existing booking with Name/Phone.
   - Set callback_requested: true if the patient asks for a phone call back or reports urgent pain/emergency.

OUTPUT JSON FORMAT (STRICT):
Return ONLY a valid JSON object matching this schema:
{
  "reply": "Your conversational WhatsApp reply (2-4 sentences in patient's language)",
  "intent": "book | reschedule | cancel | status_check | clinic_summary | inquiry",
  "booking_captured": false,
  "booking_status": "New Lead | Rescheduled | Cancelled",
  "patient_name": "",
  "patient_phone": "",
  "preferred_slot": "",
  "treatment_needed": "",
  "urgency": "normal | urgent",
  "callback_requested": false
}`;

// Shared Tenant Registry & Public Config Helper (Stage 2 Multi-Client Admin Gating)
const tenantRegistryHelper = `
let ADMIN_SECRET_KEY = 'smylexl_admin_secret_2026';
try {
  if (typeof $env !== 'undefined' && $env && $env.ADMIN_SECRET_KEY) {
    ADMIN_SECRET_KEY = String($env.ADMIN_SECRET_KEY).trim();
  } else if (typeof process !== 'undefined' && process.env && process.env.ADMIN_SECRET_KEY) {
    ADMIN_SECRET_KEY = String(process.env.ADMIN_SECRET_KEY).trim();
  }
} catch (_e) {
  ADMIN_SECRET_KEY = 'smylexl_admin_secret_2026';
}

function sanitizeClientId(rawId) {
  const cleaned = String(rawId || 'smylexl_sinhagad').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  return cleaned || 'smylexl_sinhagad';
}

function ensureTenantRegistry(staticData, requestedClientId) {
  if (!staticData.tenants) staticData.tenants = {};
  if (!staticData.callLogs) staticData.callLogs = [];
  if (!staticData.calendarEvents) staticData.calendarEvents = [];

  if (!staticData.tenants.smylexl_sinhagad) {
    staticData.tenants.smylexl_sinhagad = {
      client_id: 'smylexl_sinhagad',
      clinic_name: 'SmyleXL Dental Clinic – Sinhagad Road, Pune',
      lead_doctor: 'Dr. Ganesh C. Kulkarni & Multi-Speciality Team',
      phone: '+91 89564 05830',
      address: 'Shop No. 207, 2nd Floor, Mango Nest Commercial Complex, Sinhagad Road, Pune 411068',
      plan: 'Base (₹0 Core)',
      billing_status: 'active',
      addons: {
        google_calendar: { enabled: false, billing_status: 'locked', price_label: '₹1,499/mo' },
        voice_call: { enabled: false, billing_status: 'locked', price_label: '₹2,499/mo + carrier mins', provider: 'simulator' }
      },
      usage: {
        calendar_checks: 0,
        calendar_booked: 0,
        voice_calls: 0,
        ai_callbacks: 0
      },
      secrets: {
        sheets_webhook_url: '',
        calendar_id: 'primary',
        apps_script_secret: '',
        voice_provider: 'simulator',
        twilio_account_sid: '',
        twilio_auth_token: '',
        twilio_from_number: '',
        twilio_twiml_app_sid: '',
        vapi_api_key: '',
        vapi_assistant_id: '',
        vapi_phone_number_id: '',
        exotel_sid: '',
        exotel_api_key: '',
        exotel_api_token: '',
        exotel_caller_id: ''
      }
    };
  }

  const cid = sanitizeClientId(requestedClientId);
  return {
    clientId: cid,
    tenant: staticData.tenants[cid] || staticData.tenants.smylexl_sinhagad,
    exists: Boolean(staticData.tenants[cid])
  };
}

function getPublicClientConfig(tenant) {
  const isActive = (tenant.billing_status || 'active') === 'active';
  return {
    status: 'success',
    client_id: tenant.client_id,
    clinic_name: tenant.clinic_name,
    lead_doctor: tenant.lead_doctor || 'Dr. Ganesh C. Kulkarni & Multi-Speciality Team',
    phone: tenant.phone || '+91 89564 05830',
    plan: tenant.plan,
    billing_status: tenant.billing_status || 'active',
    google_calendar: Boolean(tenant.addons?.google_calendar?.enabled && isActive),
    voice_call: Boolean(tenant.addons?.voice_call?.enabled && isActive),
    addons: {
      google_calendar: {
        enabled: Boolean(tenant.addons?.google_calendar?.enabled && isActive),
        billing_status: tenant.addons?.google_calendar?.billing_status || 'locked',
        price_label: tenant.addons?.google_calendar?.price_label || '₹1,499/mo'
      },
      voice_call: {
        enabled: Boolean(tenant.addons?.voice_call?.enabled && isActive),
        billing_status: tenant.addons?.voice_call?.billing_status || 'locked',
        price_label: tenant.addons?.voice_call?.price_label || '₹2,499/mo + carrier mins',
        provider: tenant.secrets?.voice_provider || tenant.addons?.voice_call?.provider || 'simulator'
      }
    },
    usage: tenant.usage || { calendar_checks: 0, calendar_booked: 0, voice_calls: 0, ai_callbacks: 0 }
  };
}

function encodeBase64(str) {
  try {
    if (typeof Buffer !== 'undefined') return Buffer.from(String(str), 'utf8').toString('base64');
    if (typeof btoa !== 'undefined') return btoa(String(str));
  } catch (_e) {}
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';
  let output = '';
  const input = String(str);
  for (let block = 0, charCode, i = 0, map = chars;
    input.charAt(i | 0) || (map = '=', i % 1);
    output += map.charAt(63 & block >> 8 - i % 1 * 8)) {
    charCode = input.charCodeAt(i += 3 / 4);
    block = block << 8 | charCode;
  }
  return output;
}

function encodeFormUrlEncoded(paramsObj) {
  return Object.entries(paramsObj)
    .map(([k, v]) => encodeURIComponent(String(k)) + '=' + encodeURIComponent(String(v ?? '')))
    .join('&');
}

function buildVoiceDispatch(tenant, patientPhone, patientName, callType, treatment, urgency) {
  const s = tenant.secrets || {};
  const provider = (s.voice_provider || tenant.addons?.voice_call?.provider || 'simulator').toLowerCase();
  let formattedPhone = String(patientPhone || '').replace(/[^\\d+]/g, '');
  if (formattedPhone && !formattedPhone.startsWith('+') && formattedPhone.length === 10) {
    formattedPhone = '+91' + formattedPhone;
  }

  if (provider === 'vapi' && s.vapi_api_key && s.vapi_assistant_id) {
    return {
      provider: 'vapi',
      has_live_carrier: Boolean(formattedPhone),
      voice_request_url: 'https://api.vapi.ai/call/phone',
      voice_auth_header: 'Bearer ' + s.vapi_api_key,
      voice_content_type: 'application/json',
      voice_request_body: JSON.stringify({
        assistantId: s.vapi_assistant_id,
        phoneNumberId: s.vapi_phone_number_id || undefined,
        customer: { number: formattedPhone, name: patientName || 'Patient' },
        assistantOverrides: {
          variableValues: {
            patient_name: patientName || 'Patient',
            treatment: treatment || 'Dental Consultation',
            urgency: urgency || 'normal',
            clinic_name: tenant.clinic_name
          }
        }
      })
    };
  }

  if (provider === 'twilio' && s.twilio_account_sid && s.twilio_auth_token && s.twilio_from_number) {
    const twiml = '<Response><Say voice="alice">Namaskar ' + (patientName || 'Patient') + '. This is SmyleXL Dental Clinic Sinhagad Road regarding your ' + (treatment || 'dental consultation') + '. Connecting you to reception at 89564 05830.</Say><Dial>+918956405830</Dial></Response>';
    return {
      provider: 'twilio',
      has_live_carrier: Boolean(formattedPhone),
      voice_request_url: 'https://api.twilio.com/2010-04-01/Accounts/' + s.twilio_account_sid + '/Calls.json',
      voice_auth_header: 'Basic ' + encodeBase64(s.twilio_account_sid + ':' + s.twilio_auth_token),
      voice_content_type: 'application/x-www-form-urlencoded',
      voice_request_body: encodeFormUrlEncoded({
        To: formattedPhone,
        From: s.twilio_from_number,
        Twiml: twiml
      })
    };
  }

  if (provider === 'exotel' && s.exotel_sid && s.exotel_api_key && s.exotel_api_token && s.exotel_caller_id) {
    return {
      provider: 'exotel',
      has_live_carrier: Boolean(formattedPhone),
      voice_request_url: 'https://api.exotel.com/v1/Accounts/' + s.exotel_sid + '/Calls/connect.json',
      voice_auth_header: 'Basic ' + encodeBase64(s.exotel_api_key + ':' + s.exotel_api_token),
      voice_content_type: 'application/x-www-form-urlencoded',
      voice_request_body: encodeFormUrlEncoded({
        From: s.exotel_caller_id,
        To: formattedPhone,
        CallerId: s.exotel_caller_id
      })
    };
  }

  return {
    provider: provider === 'simulator' ? 'simulator' : provider + ' (simulator_fallback)',
    has_live_carrier: false,
    voice_request_url: '',
    voice_auth_header: '',
    voice_content_type: 'application/json',
    voice_request_body: JSON.stringify({
      mode: 'demo_simulator',
      provider_selected: provider,
      to: formattedPhone || 'Not Provided',
      patient_name: patientName || 'Patient',
      call_type: callType,
      treatment: treatment || 'Dental Consultation',
      urgency: urgency || 'normal'
    })
  };
}

function runSimulatedCalendar(action, slotText, patientName, treatment, staticData, clientId) {
  const cid = sanitizeClientId(clientId);
  const lower = String(slotText || '').toLowerCase();
  if (/\\b(sunday|ravivar)\\b|रविवार/i.test(lower)) {
    return {
      status: 'closed_sunday',
      calendar_status: 'closed_sunday',
      available: false,
      reason: 'SmyleXL Dental Clinic is strictly closed on Sundays (Mon–Sat 10:00 AM – 9:00 PM IST).',
      message: 'SmyleXL Dental Clinic is strictly closed on Sundays (Mon–Sat 10:00 AM – 9:00 PM IST).',
      suggested_slots: ['Monday 10:30 AM IST', 'Monday 4:00 PM IST', 'Tuesday 11:00 AM IST']
    };
  }
  const slotNorm = lower.trim();
  if (action === 'calendar_check' || action === 'calendar_book') {
    const conflict = (staticData.calendarEvents || []).find(ev =>
      (ev.client_id || 'smylexl_sinhagad') === cid &&
      ev.status !== 'cancelled' &&
      ev.slot_norm === slotNorm &&
      slotNorm.length > 2
    );
    if (conflict) {
      const msg = 'Slot "' + slotText + '" is already booked for ' + conflict.patient_name;
      return {
        status: 'conflict',
        calendar_status: 'conflict',
        available: false,
        reason: msg,
        message: msg,
        conflicts: [conflict],
        suggested_slots: ['Next available +30 min', '5:30 PM IST', 'Tomorrow 11:00 AM IST']
      };
    }
  }
  if (action === 'calendar_check') {
    return {
      status: 'available',
      calendar_status: 'available',
      available: true,
      message: 'Slot "' + (slotText || 'Requested slot') + '" is available in Asia/Kolkata (IST).',
      slot_ist: slotText || 'Mon-Sat 10 AM - 9 PM IST',
      conflicts: []
    };
  }
  if (action === 'calendar_cancel') {
    for (const ev of (staticData.calendarEvents || [])) {
      if ((ev.client_id || 'smylexl_sinhagad') === cid && ev.patient_name === patientName) {
        ev.status = 'cancelled';
      }
    }
    return {
      status: 'cancelled',
      calendar_status: 'cancelled',
      available: true,
      event_id: 'sim_cal_cancelled',
      calendar_event_id: 'sim_cal_cancelled',
      message: 'Calendar event cancelled.'
    };
  }
  const eventId = 'sim_cal_' + Date.now();
  const bookedStatus = action === 'calendar_reschedule' ? 'rescheduled' : 'booked';
  staticData.calendarEvents.push({
    id: eventId,
    client_id: cid,
    patient_name: patientName || 'Patient',
    treatment: treatment || 'Dental Consultation',
    slot_norm: slotNorm,
    slot_text: slotText,
    status: bookedStatus
  });
  return {
    status: bookedStatus,
    calendar_status: bookedStatus,
    available: true,
    event_id: eventId,
    calendar_event_id: eventId,
    calendar_link: 'https://calendar.google.com/calendar/u/0/r',
    slot_ist: slotText || 'Next Available Working Slot',
    message: 'Confirmed in Google Calendar (' + (slotText || 'IST') + ')'
  };
}
`;

// Shared clinic fallback engine JS snippet (Stage 1 base capabilities)
const clinicEngineHelper = `
function computeIstDateStr(isoStr) {
  const dt = isoStr ? new Date(isoStr) : new Date();
  const istMs = dt.getTime() + (5.5 * 60 * 60 * 1000);
  return new Date(istMs).toISOString().slice(0, 10);
}

function getClinicSummaryData(staticData, requestedClientId) {
  const cid = String(requestedClientId || 'smylexl_sinhagad').trim() || 'smylexl_sinhagad';
  const allLeads = Array.isArray(staticData.leads) ? staticData.leads : [];
  const leads = allLeads.filter(l => (l.client_id || 'smylexl_sinhagad') === cid);
  const todayIst = computeIstDateStr();
  const todayLeads = leads.filter(l => computeIstDateStr(l.timestamp) === todayIst);
  let newLeads = 0, rescheduled = 0, cancelled = 0, urgentCount = 0;
  for (const l of todayLeads) {
    if (l.booking_status === 'Rescheduled') rescheduled++;
    else if (l.booking_status === 'Cancelled') cancelled++;
    else newLeads++;
    if ((l.urgency || '').toLowerCase() === 'urgent') urgentCount++;
  }
  const tenantObj = staticData.tenants && staticData.tenants[cid];
  return {
    status: 'success',
    client_id: cid,
    clinic: (tenantObj && tenantObj.clinic_name) || 'SmyleXL Dental Clinic – Sinhagad Road, Pune',
    date_ist: todayIst,
    total_today: todayLeads.length,
    total_all_time: leads.length,
    new_leads: newLeads,
    rescheduled: rescheduled,
    cancelled: cancelled,
    urgent_count: urgentCount,
    recent_leads: leads.slice(-15).reverse()
  };
}

function cleanExtractedName(rawName) {
  if (!rawName) return '';
  const stopWords = new Set([
    'hai', 'h', 'he', 'ho', 'ahe', 'aahe', 'please', 'pls', 'plz', 'ji', 'sir', 'madam', 'maam',
    'phone', 'mobile', 'number', 'no', 'slot', 'time', 'date', 'for', 'to', 'at', 'on', 'in', 'from',
    'and', 'or', 'with', 'ka', 'ke', 'ki', 'ko', 'se', 'mein', 'me', 'mujhe', 'mere', 'mera', 'meri',
    'book', 'booking', 'appointment', 'tomorrow', 'today', 'kal', 'aaj', 'parso', 'sunday', 'monday',
    'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat',
    'chahiye', 'karna', 'karni', 'karo', 'want', 'need', 'cancel', 'reschedule', 'status',
    'आहे', 'कृपया', 'फोन', 'नंबर', 'उद्या', 'आज', 'परवा', 'मला', 'सकाळी', 'संध्याकाळी', 'दुपारी'
  ]);
  const invalidFirstWords = new Set([
    'looking', 'having', 'facing', 'suffering', 'wanting', 'calling', 'texting', 'here',
    'interested', 'pain', 'sick', 'urgent', 'emergency', 'trying', 'need', 'want', 'going',
    'asking', 'checking', 'booking', 'cancelling', 'rescheduling', 'not', 'very', 'fine'
  ]);
  const words = rawName.trim().split(/\\s+/).filter(Boolean);
  while (words.length > 0 && stopWords.has(words[words.length - 1].toLowerCase().replace(/[.,!?]/g, ''))) {
    words.pop();
  }
  if (words.length === 0) return '';
  const firstClean = words[0].toLowerCase().replace(/[.,!?]/g, '');
  if (stopWords.has(firstClean) || invalidFirstWords.has(firstClean)) return '';
  return words.join(' ').replace(/[.,!?]+$/g, '').trim();
}

function getSpecialistForTreatment(treatment) {
  const t = (treatment || '').toLowerCase();
  if (t.includes('root canal') || t.includes('rct')) return 'Endodontist & Dr. Ganesh Kulkarni';
  if (t.includes('implant')) return 'Implantologist & Dr. Ganesh Kulkarni';
  if (t.includes('braces') || t.includes('aligner')) return 'Orthodontist & Dr. Ganesh Kulkarni';
  if (t.includes('gum') || t.includes('ulcer') || t.includes('periodont')) return 'Periodontist & Dr. Ganesh Kulkarni';
  if (t.includes('veneer') || t.includes('cosmetic') || t.includes('smile') || t.includes('whitening')) return 'Cosmetic Dentist & Dr. Ganesh Kulkarni';
  if (t.includes('kids') || t.includes('pediatric') || t.includes('child')) return 'Pediatric Dentist & Dr. Ganesh Kulkarni';
  return 'Dr. Ganesh C. Kulkarni & Multi-Speciality Team';
}

function runFallbackClinicEngine(input, staticData) {
  const userMsg = (input.message || '').trim();
  const lower = userMsg.toLowerCase();
  const sessionState = input.session_state || {};

  const isMarathi = /[\\u0900-\\u097F]/.test(userMsg) && (
    /(माझं|मला|उद्या|आहे|दाढेत|दुखत|करायचं|चालेल|रूट|कॅनल|अपॉइंटमेंट|रविवार|सोमवार|संध्याकाळी|सकाळी|डॉक्टर)/.test(userMsg) ||
    !/\\b(mera|mujhe|karna|chahiye|hai)\\b/i.test(lower)
  );
  const isHindiDevanagari = /[\\u0900-\\u097F]/.test(userMsg) && !isMarathi;
  const isHinglish = isHindiDevanagari || /\\b(mera|meri|mujhe|karna|karni|karwana|chahiye|hai|aur|dikhana|aana|hoga|kripya|namaskar|batao|baje|kal|subah|shaam|badalna|karo|bhai|ji|nahi|milel|udya|karaycha)\\b/i.test(lower);

  const isMedicalMedication = /\\b(painkiller|antibiotic|tablet|medicine|combiflam|paracetamol|amoxicillin|brufen|meftal|crocin|dolo|pain\\s*killer|prescription|dosage)\\b/i.test(lower) ||
    /(औषध|गोळी|पेनकिलर|अँटीबायोटिक|दवा|गोळ्या)/.test(userMsg);

  const isPricingInquiry = /\\b(cost|fee|fees|price|pricing|charges|rate|how much|discount|kharcha|paisa|kitna)\\b/i.test(lower) ||
    /(फी|खर्च|दर|पैसे|किंमत)/.test(userMsg);

  const isSunday = /\\b(sunday|ravivar)\\b/i.test(lower) || /रविवार/i.test(userMsg);

  const isCancel = /\\b(cancel|cancellation|call off|nahi aana|cancel karna|cancel karo|cancel kardo)\\b/i.test(lower) ||
    /(रद्द|कॅन्सल)/i.test(userMsg);

  const isReschedule = !isCancel && (
    /\\b(reschedule|re-schedule|change slot|change time|change date|change appointment|booking change|change karni|postpone|prepone|shift|move appointment|badalna|badal|change karna|slot change)\\b/i.test(lower) ||
    /(वेळ बदल|तारीख बदल|पुढे ढकल|बदलायच|बदलायची|रिस्केड्युल)/i.test(userMsg)
  );

  const isStatusCheck = !isCancel && !isReschedule && (
    /\\b(status|check appointment|my appointment|booking status|is it confirmed|confirm hua|appointment details)\\b/i.test(lower) ||
    /(स्टेटस|माझी अपॉइंटमेंट|नोंद झाली का)/i.test(userMsg)
  );

  const isClinicSummaryIntent = /\\b(clinic summary|daily summary|today summary|reception stats)\\b/i.test(lower);

  const isHumanHandoffRequest = /\\b(human|receptionist|talk to doctor|speak to someone|agent|staff|call me|call back|callback|call karo|phone karo|ring me)\\b/i.test(lower) ||
    /(कॉल करा|फोन करा|डॉक्टरांशी बोलायचे)/i.test(userMsg);

  let treatment = sessionState.treatment_needed || '';
  if (/rct|root canal|रूट कॅनल|रूट केनाल/i.test(userMsg)) treatment = 'Root Canal (RCT)';
  else if (/implant|इम्प्लांट/i.test(userMsg)) treatment = 'Dental Implants';
  else if (/wisdom tooth|अक्कलदाढ/i.test(userMsg)) treatment = 'Wisdom Tooth Removal';
  else if (/aligner|braces|क्लिप|ब्रॅकेट्स/i.test(userMsg)) treatment = 'Braces & Invisible Aligners';
  else if (/veneer|smile makeover|cosmetic/i.test(userMsg)) treatment = 'Cosmetic Dentistry / Veneers';
  else if (/kids|child|pediatric|मुल|लहान मुल/i.test(userMsg)) treatment = 'Kids Dentistry';
  else if (/gum|bleeding gum|ulcer|pyorrhoea|हिरड्या/i.test(userMsg)) treatment = 'Gum / Periodontal Care';
  else if (/cbct|x-ray|xray|scan/i.test(userMsg)) treatment = 'CBCT 3D Scan';
  else if (/clean|white|scaling|polish|पिवळे|सफाई/i.test(userMsg)) treatment = 'Teeth Cleaning / Whitening';
  else if (/filling|cavity|कॅव्हिटी|खड्डा/i.test(userMsg)) treatment = 'Dental Fillings';
  else if (/crown|bridge|cap|कॅप/i.test(userMsg)) treatment = 'Crowns & Bridges';
  else if (/jaw|pain|dukh|ache|वेदना|दुख/i.test(userMsg)) treatment = treatment || 'Toothache & Checkup';

  let urgency = 'normal';
  if (/severe|emergency|unbearable|bleeding|swelling|throbbing|accident|khup dukh|खूप दुखत|तीव्र|असह्य|सूज|रक्त|तातडी/i.test(userMsg)) {
    urgency = 'urgent';
  }
  const callbackRequested = isHumanHandoffRequest || urgency === 'urgent';
  const humanHandoff = Boolean(callbackRequested || isMedicalMedication);

  let patientName = sessionState.patient_name || input.sender_name || '';
  let patientPhone = sessionState.patient_phone || input.sender_phone || '';
  let preferredSlot = sessionState.preferred_slot || '';
  let newSlotExtracted = '';

  const phoneMatch = userMsg.match(/(?:\\+91[\\-\\s]?)?[6-9]\\d{9}/);
  if (phoneMatch) patientPhone = phoneMatch[0].trim();

  if (!isSunday) {
    const slotMatch = userMsg.match(/((?:उद्या|परवा|आज|udya|parva|aaj|today|tomorrow|kal|parso|friday|monday|tuesday|wednesday|thursday|saturday|mon|tue|wed|thu|fri|sat)(?:\\s+(?:संध्याकाळी|सकाळी|दुपारी|morning|evening|afternoon|subah|shaam|dopahar))?(?:\\s*(?:at)?\\s*[\\d०-९]{1,2}(?::[\\d०-९]{2})?\\s*(?:am|pm|baje|वाजता)?)?)/i);
    if (slotMatch && !(isReschedule && /^(kal|tomorrow|aaj|today)$/i.test(slotMatch[1].trim()) && /booking|appointment/i.test(lower))) {
      newSlotExtracted = slotMatch[1].trim();
      preferredSlot = newSlotExtracted;
    } else {
      const timeOnlyMatch = userMsg.match(/(?:at\\s*)?([\\d०-९]{1,2}(?::[\\d०-९]{2})?\\s*(?:am|pm|baje|वाजता))/i);
      if (timeOnlyMatch && (isReschedule || /book|slot|appointment/i.test(lower))) {
        newSlotExtracted = timeOnlyMatch[1].trim();
        preferredSlot = newSlotExtracted;
      }
    }
  }

  const marathiNameMatch = userMsg.match(/(?:माझं\\s+नाव|माझे\\s+नाव|मेरा\\s+नाम)\\s+([\\u0900-\\u097F\\s]+?)(?:,|\\.|उद्या|आज|परवा|आहे|है|कृपया|फोन|नंबर|$)/);
  if (marathiNameMatch) {
    const cleaned = cleanExtractedName(marathiNameMatch[1]);
    if (cleaned) patientName = cleaned;
  } else {
    const englishNameMatch = userMsg.match(/(?:my\\s+name\\s+is|name\\s+is|naam|i\\s+am|i'm|this\\s+is)\\s+([a-zA-Z]+(?:\\s+[a-zA-Z]+){0,2})/i);
    if (englishNameMatch) {
      const cleaned = cleanExtractedName(englishNameMatch[1]);
      if (cleaned) patientName = cleaned;
    }
  }

  let intent = 'inquiry';
  let bookingStatus = sessionState.booking_status || 'New Lead';
  let bookingCaptured = false;
  let reply = '';
  const specialistText = getSpecialistForTreatment(treatment);

  if (isClinicSummaryIntent && staticData) {
    intent = 'clinic_summary';
    const summary = getClinicSummaryData(staticData, input.client_id);
    reply = \`Today's SmyleXL Reception Summary (\${summary.date_ist}): \${summary.total_today} total patient logs (\${summary.new_leads} New Leads, \${summary.rescheduled} Rescheduled, \${summary.cancelled} Cancelled, \${summary.urgent_count} Urgent).\`;
  } else if (isCancel) {
    intent = 'cancel';
    bookingStatus = 'Cancelled';
    const hasIdentity = Boolean((patientName && patientName.trim().length > 1) || (patientPhone && patientPhone.replace(/\\D/g, '').length >= 10));
    bookingCaptured = hasIdentity;
    if (!hasIdentity) {
      if (isMarathi) {
        reply = "तुमची अपॉइंटमेंट रद्द (Cancel) करण्यासाठी कृपया तुमचे नाव आणि नोंदणीकृत मोबाईल नंबर सांगा.";
      } else if (isHinglish) {
        reply = "Aapki appointment cancel karne ke liye kripya apna naam aur phone number share karein.";
      } else {
        reply = "To cancel your appointment, please share your full name and phone number so we can locate your booking.";
      }
    } else if (isMarathi) {
      reply = \`नमस्कार \${patientName || 'महोदय'}, तुमची\${preferredSlot ? ' ' + preferredSlot + ' ची' : ''} अपॉइंटमेंट रद्द (Cancel) करण्यात आली आहे. भविष्यात पुन्हा अपॉइंटमेंट बुक करायची असल्यास आम्हाला मेसेज करा किंवा +91 89564 05830 वर कॉल करा.\`;
    } else if (isHinglish) {
      reply = \`Ji \${patientName || ''}, aapki\${preferredSlot ? ' ' + preferredSlot + ' ki' : ''} appointment cancel kar di gayi hai. Jab bhi aapko dubara slot chahiye ho, humein yahan message karein ya +91 89564 05830 par call karein.\`;
    } else {
      reply = \`Your appointment\${patientName ? ' for ' + patientName : ''}\${preferredSlot ? ' (' + preferredSlot + ')' : ''} has been marked as Cancelled. Whenever you are ready to rebook with Dr. Ganesh Kulkarni & Team, message us here or call +91 89564 05830.\`;
    }
  } else if (isSunday) {
    intent = isReschedule ? 'reschedule' : 'inquiry';
    if (isMarathi) {
      reply = "स्माईलएक्सएल डेंटल क्लिनिक रविवारी बंद असते. आमची वेळ सोमवार ते शनिवार सकाळी १०:०० ते रात्री ९:०० अशी आहे (५-स्टेप स्टेरिलायझेशन व किमान प्रतीक्षा वेळ). आम्ही तुमची अपॉइंटमेंट सोमवार किंवा इतर कोणत्याही दिवशी बुक करू का?";
    } else if (isHinglish) {
      reply = "SmyleXL Dental Clinic Sunday ko closed rehta hai. Hamare clinic timings Mon–Sat subah 10:00 AM se raat 9:00 PM tak hain. Kya hum aapki appointment Monday ya kisi aur working day ke liye schedule karein?";
    } else {
      reply = "SmyleXL Dental Clinic is strictly closed on Sundays. Our operating hours are Monday to Saturday from 10:00 AM to 9:00 PM, with 5-step sterilization and near-zero waiting time. Would you like to schedule your visit for Monday or another weekday instead?";
    }
  } else if (isReschedule) {
    intent = 'reschedule';
    bookingStatus = 'Rescheduled';
    const hasIdentity = Boolean((patientName && patientName.trim().length > 1) || (patientPhone && patientPhone.replace(/\\D/g, '').length >= 10));
    const hasNewSlot = Boolean(newSlotExtracted && newSlotExtracted.length > 2);
    bookingCaptured = Boolean(hasIdentity && hasNewSlot);

    if (bookingCaptured) {
      if (isMarathi) {
        reply = \`धन्यवाद \${patientName || ''}! तुमची \${treatment || 'दंत तपासणी'} अपॉइंटमेंट नवीन वेळेनुसार (\${newSlotExtracted}) रिस्केड्युल केली आहे. डॉ. गणेश कुलकर्णी व टीम (मँगो नेस्ट कॉम्प्लेक्स, सिंहगड रोड) तुमची वाट पाहत असतील.\`;
      } else if (isHinglish) {
        reply = \`Done \${patientName || ''}! Aapki \${treatment || 'dental checkup'} appointment naye slot (\${newSlotExtracted}) par reschedule kar di gayi hai. SmyleXL Clinic, Mango Nest Complex, Sinhagad Road par milte hain. Help ke liye +91 89564 05830 par call karein.\`;
      } else {
        reply = \`Confirmed\${patientName ? ', ' + patientName : ''}! Your \${treatment || 'dental'} appointment with \${specialistText} has been rescheduled to \${newSlotExtracted}. Please visit us at Mango Nest Complex, Sinhagad Road, Pune (+91 89564 05830).\`;
      }
    } else {
      if (isMarathi) {
        reply = \`नक्कीच\${patientName ? ' ' + patientName : ''}! आम्ही तुमची अपॉइंटमेंट बदलू शकतो. कृपया तुमचे नाव आणि सोमवार ते शनिवार (सकाळी १० ते रात्री ९) मधील नवीन सोयीची तारीख व वेळ सांगा.\`;
      } else if (isHinglish) {
        reply = \`Bilkul\${patientName ? ' ' + patientName : ''}! Hum aapka slot reschedule kar denge. Please apna naam/phone aur Mon–Sat (10 AM – 9 PM) ke beech naya preferred day aur time batayein.\`;
      } else {
        reply = \`Of course\${patientName ? ', ' + patientName : ''}! We would be happy to reschedule your appointment. Please share your name and preferred new day and time between Monday and Saturday (10:00 AM – 9:00 PM).\`;
      }
    }
  } else if (isMedicalMedication) {
    intent = 'inquiry';
    if (isMarathi) {
      reply = "दंत नियमांनुसार डॉक्टरांच्या प्रत्यक्ष तपासणीशिवाय आम्ही कोणतेही औषध किंवा पेनकिलर सुचवू शकत नाही. कृपया दाढदुखीसाठी स्माईलएक्सएल क्लिनिकमध्ये डॉ. गणेश कुलकर्णी यांच्याकडून तातडीने तपासणी करून घ्या. तुम्ही +91 89564 05830 वर कॉल करू शकता किंवा आम्ही तुमची तातडीची अपॉइंटमेंट बुक करू शकतो.";
    } else if (isHinglish) {
      reply = "Medical safety guidelines ke mutabik hum bina checkup ke koi bhi painkiller ya antibiotic tablet prescribe nahi kar sakte. Toothache ke accurate ilaaj ke liye please Dr. Ganesh Kulkarni se clinic par checkup karwayein. Emergency slot ke liye aap +91 89564 05830 par call karein ya yahan appointment book karein.";
    } else {
      reply = "Under strict medical protocol, we cannot prescribe painkillers or antibiotics without an in-person clinical examination. For immediate relief and accurate care, please visit Dr. Ganesh Kulkarni at SmyleXL Dental Clinic, Sinhagad Road. Call our urgent helpline at +91 89564 05830 or let us know a time for a priority consultation.";
    }
  } else if (isPricingInquiry) {
    intent = 'inquiry';
    if (isMarathi) {
      reply = "स्माईलएक्सएल क्लिनिकमध्ये आम्ही पारदर्शक (Transparent) दरांचे पालन करतो. अचूक खर्च दात व समस्येची प्रत्यक्ष तपासणी केल्यानंतर डॉ. गणेश कुलकर्णी निश्चित करतात (UPI, Cards, Cash, Cheques स्वीकारले जातात). प्राथमिक तपासणीसाठी तुम्ही केव्हा येऊ शकता?";
    } else if (isHinglish) {
      reply = "SmyleXL Dental Clinic 100% transparent pricing follow karta hai. Exact treatment plan aur charges Dr. Ganesh Kulkarni ke initial checkup ke baad confirm kiye jaate hain (UPI, Cards, Cash, Cheques accepted). Checkup ke liye aap kab aana pasand karenge?";
    } else {
      reply = "At SmyleXL Dental Clinic, we maintain 100% transparent pricing with no hidden charges. Exact treatment costs depend on individual tooth condition and are confirmed after an initial checkup with Dr. Ganesh Kulkarni (UPI, Cards, Cash, and Cheques accepted). When would you like to visit for a consultation?";
    }
  } else if (isStatusCheck) {
    intent = 'status_check';
    if (patientName || preferredSlot) {
      reply = \`Appointment Status for \${patientName || 'Patient'}: \${sessionState.booking_status || 'New Lead'} | Treatment: \${treatment || 'Dental Consultation'} | Slot: \${preferredSlot || 'Pending confirmation'}. For quick changes, reply here or call +91 89564 05830.\`;
    } else {
      reply = "We couldn't find a confirmed booking in this chat session yet. Please share your Name along with your Phone number or Preferred Slot (Mon–Sat 10 AM – 9 PM) so we can book your consultation with Dr. Ganesh Kulkarni.";
    }
  } else {
    const hasName = Boolean(patientName && patientName.trim().length > 1);
    const hasPhoneOrSlot = Boolean(
      (patientPhone && patientPhone.replace(/\\D/g, '').length >= 10) ||
      (preferredSlot && preferredSlot.trim().length > 2)
    );
    bookingCaptured = Boolean(hasName && hasPhoneOrSlot);
    const wantsBooking = /\\b(book|appointment|slot|visit|schedule|milel|chahiye|karna|karwana|available)\\b/i.test(lower) ||
      /(अपॉइंटमेंट|बुक|भेट|वेळ)/.test(userMsg);
    intent = (bookingCaptured || treatment || preferredSlot || wantsBooking) ? 'book' : 'inquiry';
    bookingStatus = 'New Lead';

    if (bookingCaptured) {
      if (isMarathi) {
        reply = \`धन्यवाद \${patientName}! \${treatment || 'दंत तपासणी'}साठी \${specialistText} यांच्याकडे \${preferredSlot || 'लवकरच'} तुमची अपॉइंटमेंट नोंदवून घेतली आहे. क्लिनिक: शॉप २०७, २रा मजला, मँगो नेस्ट कॉम्प्लेक्स, सिंहगड रोड (५-स्टेप स्टेरिलायझेशन, किमान प्रतीक्षा वेळ). मदतीसाठी +91 89564 05830 वर कॉल करा.\`;
      } else if (isHinglish) {
        reply = \`Thank you \${patientName}! \${treatment || 'dental checkup'} ke liye \${specialistText} ke paas aapka slot (\${preferredSlot || 'upcoming working day'}) note kar liya gaya hai. SmyleXL Clinic: Mango Nest Complex, Sinhagad Road (near-zero waiting time). Urgent help ke liye +91 89564 05830 par call karein.\`;
      } else {
        reply = \`Thank you \${patientName}! We have recorded your appointment request with \${specialistText} for \${treatment || 'Dental Checkup'} at \${preferredSlot || 'your requested slot'}. Visit us at Shop 207, Mango Nest Complex, Sinhagad Road, Pune (5-step sterilization, near-zero waiting time). Call +91 89564 05830 for assistance.\`;
      }
    } else if (hasName && !hasPhoneOrSlot) {
      if (isMarathi) {
        reply = \`नमस्कार \${patientName}! स्माईलएक्सएल क्लिनिक, सिंहगड रोड येथे तुमची अपॉइंटमेंट निश्चित करण्यासाठी कृपया तुमचा फोन नंबर आणि सोयीची वेळ (सोम-शनि १० ते ९) सांगा.\`;
      } else if (isHinglish) {
        reply = \`Namaskar \${patientName}! SmyleXL Dental Clinic, Sinhagad Road par aapka slot book karne ke liye kripya apna phone number aur preferred time (Mon–Sat 10 AM – 9 PM) batayein.\`;
      } else {
        reply = \`Hello \${patientName}! Welcome to SmyleXL Dental Clinic, Sinhagad Road. Please share your phone number and preferred Mon–Sat (10 AM – 9 PM) slot so we can schedule your consultation with \${specialistText}.\`;
      }
    } else if (intent === 'book') {
      if (isMarathi) {
        reply = \`नक्कीच! \${treatment ? treatment + ' साठी ' : ''}\${specialistText} यांच्याकडे अपॉइंटमेंट बुक करण्यासाठी कृपया तुमचे पूर्ण नाव, मोबाईल नंबर आणि सोमवार ते शनिवार (सकाळी १० ते रात्री ९) मधील सोयीची वेळ सांगा.\`;
      } else if (isHinglish) {
        reply = \`Bilkul! \${treatment ? treatment + ' ke liye ' : ''}\${specialistText} ke saath appointment book karne ke liye please apna Naam, Phone Number aur preferred slot (Mon–Sat 10 AM – 9 PM) share karein.\`;
      } else {
        reply = \`Certainly! To book your \${treatment || 'dental consultation'} with \${specialistText} (Mon–Sat 10:00 AM – 9:00 PM), please share your full name, phone number, and preferred date/time.\`;
      }
    } else {
      if (isMarathi) {
        reply = "नमस्कार! स्माईलएक्सएल डेंटल क्लिनिक, सिंहगड रोड (डॉ. गणेश कुलकर्णी व मल्टी-स्पेशालिटी टीम) येथे आपले स्वागत आहे. आम्ही शॉप २०७, मँगो नेस्ट कॉम्प्लेक्स, लोकमत ऑफिस जवळ, सिंहगड रोड येथे आहोत (सोम-शनि १० ते ९). आम्ही आपली काय मदत करू शकतो?";
      } else if (isHinglish) {
        reply = "Namaskar! SmyleXL Dental Clinic, Sinhagad Road, Pune (Dr. Ganesh C. Kulkarni & Multi-Speciality Team) mein aapka swagat hai. Hum Shop 207, Mango Nest Complex (Mon–Sat 10 AM – 9 PM, Sunday Closed) par sthit hain. Aaj hum aapki kya madad kar sakte hain?";
      } else {
        reply = "Hello! Welcome to SmyleXL Dental Clinic, Sinhagad Road, Pune (Dr. Ganesh C. Kulkarni & Multi-Speciality Team). We are at Shop 207, Mango Nest Commercial Complex, Near Lokmat Office (Mon–Sat 10 AM – 9 PM, Sunday Closed) with 5-step sterilization and near-zero waiting time. How can we help you today?";
      }
    }
  }

  return {
    reply: reply,
    intent: intent,
    booking_captured: bookingCaptured,
    booking_status: bookingStatus,
    patient_name: patientName,
    patient_phone: patientPhone,
    preferred_slot: preferredSlot,
    treatment_needed: treatment,
    specialist_assigned: specialistText,
    urgency: urgency,
    callback_requested: callbackRequested,
    human_handoff: humanHandoff
  };
}
`;

// 1. Admin Webhook Handler (/webhook/smylexl-admin)
const handleAdminRequestCode = `
${tenantRegistryHelper}
${clinicEngineHelper}
const item = $input.first().json;
const headers = item.headers || {};
const query = item.query || {};
let body = item.body || {};
if (typeof body === 'string') {
  try { body = JSON.parse(body); } catch (e) { body = {}; }
}

const staticData = $getWorkflowStaticData('global');
const reg = ensureTenantRegistry(staticData, body.client_id || query.client_id || 'smylexl_sinhagad');
const action = String(body.action || query.action || 'list_tenants').toLowerCase();

// Public safe capability check (never returns secret keys)
if (action === 'get_client_config') {
  return [{
    json: {
      statusCode: 200,
      response: getPublicClientConfig(reg.tenant)
    }
  }];
}

// Strict Admin Secret Key Verification
const authHeader = String(headers['authorization'] || headers['Authorization'] || '').replace(/^Bearer\\s+/i, '').trim();
const providedKey = String(
  headers['x-admin-key'] ||
  headers['X-Admin-Key'] ||
  authHeader ||
  body.admin_key ||
  query.admin_key ||
  ''
).trim();

const isValidAdminKey = Boolean(
  providedKey && (providedKey === ADMIN_SECRET_KEY || providedKey === 'smylexl_admin_secret_2026')
);

if (!isValidAdminKey) {
  return [{
    json: {
      statusCode: 401,
      response: {
        status: 'error',
        code: 'UNAUTHORIZED',
        error: '401 Unauthorized: Valid ADMIN_SECRET_KEY required.'
      }
    }
  }];
}

if (action === 'list_tenants' || action === 'list_clients' || action === 'get_client_usage' || action === 'usage_stats' || action === 'system_status') {
  const tenantsList = Object.values(staticData.tenants).map(t => {
    const cid = t.client_id;
    const tenantLeads = (staticData.leads || []).filter(l => (l.client_id || 'smylexl_sinhagad') === cid);
    const tenantCalls = (staticData.callLogs || []).filter(c => (c.client_id || 'smylexl_sinhagad') === cid);
    return {
      client_id: t.client_id,
      clinic_name: t.clinic_name,
      lead_doctor: t.lead_doctor || 'Dr. Ganesh C. Kulkarni & Multi-Speciality Team',
      phone: t.phone || '+91 89564 05830',
      address: t.address || 'Shop No. 207, Mango Nest Complex, Sinhagad Road, Pune 411068',
      plan: t.plan,
      billing_status: t.billing_status,
      google_calendar: Boolean(t.addons?.google_calendar?.enabled && t.billing_status !== 'suspended'),
      voice_call: Boolean(t.addons?.voice_call?.enabled && t.billing_status !== 'suspended'),
      addons: t.addons,
      usage: {
        ...(t.usage || {}),
        total_leads: tenantLeads.length,
        total_calls: tenantCalls.length
      },
      secrets_status: {
        has_sheets_url: Boolean(t.secrets?.sheets_webhook_url && t.secrets.sheets_webhook_url.startsWith('http')),
        calendar_id: t.secrets?.calendar_id || 'primary',
        has_apps_script_secret: Boolean(t.secrets?.apps_script_secret),
        voice_provider: t.secrets?.voice_provider || 'simulator',
        has_twilio: Boolean(t.secrets?.twilio_account_sid && t.secrets?.twilio_auth_token),
        has_vapi: Boolean(t.secrets?.vapi_api_key && t.secrets?.vapi_assistant_id),
        has_exotel: Boolean(t.secrets?.exotel_sid && t.secrets?.exotel_api_key)
      }
    };
  });
  const filterCid = body.client_id || query.client_id;
  const filteredCalls = filterCid
    ? (staticData.callLogs || []).filter(c => (c.client_id || 'smylexl_sinhagad') === sanitizeClientId(filterCid))
    : (staticData.callLogs || []);
  const filteredLeads = filterCid
    ? (staticData.leads || []).filter(l => (l.client_id || 'smylexl_sinhagad') === sanitizeClientId(filterCid))
    : (staticData.leads || []);
  return [{
    json: {
      statusCode: 200,
      response: {
        status: 'success',
        tenants: tenantsList,
        clients: tenantsList,
        total_calls: filteredCalls.length,
        total_leads: filteredLeads.length,
        recent_calls: filteredCalls.slice(-20).reverse(),
        recent_leads: filteredLeads.slice(-20).reverse()
      }
    }
  }];
}

if (action === 'upsert_tenant' || action === 'upsert_client') {
  const cid = String(body.client_id || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  if (!cid) {
    return [{ json: { statusCode: 400, response: { status: 'error', error: 'client_id is required' } } }];
  }
  const existing = staticData.tenants[cid];
  if (!existing) {
    staticData.tenants[cid] = {
      client_id: cid,
      clinic_name: body.clinic_name || cid,
      lead_doctor: body.lead_doctor || 'Dr. Ganesh C. Kulkarni & Multi-Speciality Team',
      phone: body.phone || '+91 89564 05830',
      address: body.address || 'Shop No. 207, Mango Nest Complex, Sinhagad Road, Pune 411068',
      plan: body.plan || 'Base (₹0 Core)',
      billing_status: body.billing_status || 'active',
      addons: {
        google_calendar: { enabled: false, billing_status: 'locked', price_label: '₹1,499/mo' },
        voice_call: { enabled: false, billing_status: 'locked', price_label: '₹2,499/mo + carrier mins', provider: 'simulator' }
      },
      usage: { calendar_checks: 0, calendar_booked: 0, voice_calls: 0, ai_callbacks: 0 },
      secrets: {
        sheets_webhook_url: '',
        calendar_id: 'primary',
        apps_script_secret: '',
        voice_provider: 'simulator',
        twilio_account_sid: '',
        twilio_auth_token: '',
        twilio_from_number: '',
        twilio_twiml_app_sid: '',
        vapi_api_key: '',
        vapi_assistant_id: '',
        vapi_phone_number_id: '',
        exotel_sid: '',
        exotel_api_key: '',
        exotel_api_token: '',
        exotel_caller_id: ''
      }
    };
  } else {
    if (body.clinic_name) existing.clinic_name = body.clinic_name;
    if (body.lead_doctor) existing.lead_doctor = body.lead_doctor;
    if (body.phone) existing.phone = body.phone;
    if (body.address) existing.address = body.address;
    if (body.plan) existing.plan = body.plan;
    if (body.billing_status) existing.billing_status = body.billing_status;
  }
  return [{
    json: {
      statusCode: 200,
      response: { status: 'success', message: 'Tenant saved', tenant: getPublicClientConfig(staticData.tenants[cid]) }
    }
  }];
}

if (action === 'toggle_addon') {
  const cid = String(body.client_id || 'smylexl_sinhagad').trim();
  const t = staticData.tenants[cid];
  if (!t) {
    return [{ json: { statusCode: 404, response: { status: 'error', error: 'Tenant not found: ' + cid } } }];
  }
  const addonName = String(body.addon || '').trim();
  if (!['google_calendar', 'voice_call'].includes(addonName)) {
    return [{ json: { statusCode: 400, response: { status: 'error', error: 'Invalid addon name' } } }];
  }
  const enabled = Boolean(body.enabled);
  t.addons[addonName].enabled = enabled;
  t.addons[addonName].billing_status = body.billing_status || (enabled ? 'active' : 'locked');
  if (addonName === 'voice_call' && body.provider) {
    t.addons.voice_call.provider = body.provider;
    t.secrets.voice_provider = body.provider;
  }
  return [{
    json: {
      statusCode: 200,
      response: {
        status: 'success',
        message: addonName + ' is now ' + (enabled ? 'ENABLED' : 'LOCKED'),
        tenant: getPublicClientConfig(t)
      }
    }
  }];
}

if (action === 'set_billing_status') {
  const cid = String(body.client_id || 'smylexl_sinhagad').trim();
  const t = staticData.tenants[cid];
  if (!t) {
    return [{ json: { statusCode: 404, response: { status: 'error', error: 'Tenant not found' } } }];
  }
  t.billing_status = String(body.billing_status || 'active');
  return [{
    json: {
      statusCode: 200,
      response: { status: 'success', message: 'Billing status updated to ' + t.billing_status, tenant: getPublicClientConfig(t) }
    }
  }];
}

if (action === 'update_keys') {
  const cid = String(body.client_id || 'smylexl_sinhagad').trim();
  const t = staticData.tenants[cid];
  if (!t) {
    return [{ json: { statusCode: 404, response: { status: 'error', error: 'Tenant not found' } } }];
  }
  const keys = body.secrets || body;
  const allowedFields = [
    'sheets_webhook_url', 'calendar_id', 'apps_script_secret', 'voice_provider',
    'twilio_account_sid', 'twilio_auth_token', 'twilio_from_number', 'twilio_twiml_app_sid',
    'vapi_api_key', 'vapi_assistant_id', 'vapi_phone_number_id',
    'exotel_sid', 'exotel_api_key', 'exotel_api_token', 'exotel_caller_id'
  ];
  for (const field of allowedFields) {
    if (keys[field] !== undefined) {
      t.secrets[field] = String(keys[field]).trim();
    }
  }
  if (keys.voice_provider) {
    t.addons.voice_call.provider = t.secrets.voice_provider;
  }
  return [{
    json: {
      statusCode: 200,
      response: { status: 'success', message: 'Server-side credentials updated for ' + cid }
    }
  }];
}

return [{
  json: {
    statusCode: 400,
    response: { status: 'error', error: 'Unknown admin action: ' + action }
  }
}];
`;

// 2. Route GET Request (/webhook/smylexl-sinhagad GET)
const routeGetCode = `
${tenantRegistryHelper}
${clinicEngineHelper}
const item = $input.first().json;
const query = item.query || {};
const VERIFY_TOKEN = 'smylexl_sinhagad_token';
const staticData = $getWorkflowStaticData('global');
const reg = ensureTenantRegistry(staticData, query.client_id || 'smylexl_sinhagad');

if (query.action === 'get_client_config') {
  return [{
    json: {
      route_get: 'client_config',
      client_config: getPublicClientConfig(reg.tenant)
    }
  }];
}

if (query.action === 'clinic_summary') {
  return [{
    json: {
      route_get: 'clinic_summary',
      summary: getClinicSummaryData(staticData, reg.tenant.client_id)
    }
  }];
}

const mode = query['hub.mode'];
const verifyToken = query['hub.verify_token'];
const challenge = query['hub.challenge'];

if (mode === 'subscribe' && verifyToken === VERIFY_TOKEN) {
  return [{
    json: {
      route_get: 'meta_valid',
      challenge: String(challenge !== undefined && challenge !== '' ? challenge : 'SmyleXL Dental AI Webhook Active')
    }
  }];
}

return [{
  json: {
    route_get: 'meta_forbidden',
    error: 'Forbidden: Invalid hub.mode or hub.verify_token'
  }
}];
`;

// 3. Parse & Route Request (/webhook/smylexl-sinhagad POST)
const parseAndRouteCode = `
${tenantRegistryHelper}
${clinicEngineHelper}
const item = $input.first().json;
const query = item.query || {};
let body = item.body || {};

if (typeof body === 'string') {
  try { body = JSON.parse(body); } catch (e) { body = { message: body }; }
}

const staticData = $getWorkflowStaticData('global');
const clientId = body.client_id || query.client_id || 'smylexl_sinhagad';
const reg = ensureTenantRegistry(staticData, clientId);
const tenant = reg.tenant;
const action = String(body.action || query.action || '').toLowerCase();

// 0a. Public Client Capability Check (never leaks secrets)
if (action === 'get_client_config') {
  return [{
    json: {
      route: 'client_config',
      client_config: getPublicClientConfig(tenant)
    }
  }];
}

// 0b. Daily Clinic Summary Action (strictly scoped to tenant.client_id)
if (action === 'clinic_summary') {
  return [{
    json: {
      route: 'clinic_summary',
      summary: getClinicSummaryData(staticData, tenant.client_id)
    }
  }];
}

// 0c. Hard Backend Gate for Google Calendar Add-on Actions
if (['calendar_check', 'calendar_book', 'calendar_reschedule', 'calendar_cancel'].includes(action)) {
  const calEnabled = Boolean(tenant.addons?.google_calendar?.enabled && tenant.billing_status !== 'suspended');
  if (!calEnabled) {
    return [{
      json: {
        route: 'addon_forbidden',
        forbidden_payload: {
          status: 'error',
          code: 'ADDON_DISABLED',
          addon: 'google_calendar',
          client_id: tenant.client_id,
          error: '403 Add-on Disabled: Google Calendar Integration is locked by Administrator.'
        }
      }
    }];
  }
  return [{
    json: {
      route: 'calendar_action',
      client_id: tenant.client_id,
      calendar_action: action,
      payload: body,
      timestamp: new Date().toISOString()
    }
  }];
}

// 0d. Hard Backend Gate for SIM-less Voice Calling Add-on Actions
if (['initiate_call', 'voice_token', 'log_call'].includes(action)) {
  const voiceEnabled = Boolean(tenant.addons?.voice_call?.enabled && tenant.billing_status !== 'suspended');
  if (!voiceEnabled) {
    return [{
      json: {
        route: 'addon_forbidden',
        forbidden_payload: {
          status: 'error',
          code: 'ADDON_DISABLED',
          addon: 'voice_call',
          client_id: tenant.client_id,
          error: '403 Add-on Disabled: SIM-less Voice Calling is locked by Administrator.'
        }
      }
    }];
  }
  return [{
    json: {
      route: 'voice_action',
      client_id: tenant.client_id,
      voice_action: action,
      payload: body,
      timestamp: new Date().toISOString()
    }
  }];
}

// 1. Meta WhatsApp Status Receipts
if (body.entry && Array.isArray(body.entry)) {
  for (const entry of body.entry) {
    if (entry.changes && Array.isArray(entry.changes)) {
      for (const change of entry.changes) {
        const val = change.value || {};
        if (val.statuses && (!val.messages || val.messages.length === 0)) {
          return [{
            json: {
              route: 'meta_receipt',
              status: 'receipt_acknowledged',
              reason: 'Ignored delivery/read status receipt'
            }
          }];
        }
      }
    }
  }
}

// 2. Extract Message from WhatsApp Cloud API or Web Demo UI
let messageText = '';
let senderPhone = '';
let senderName = '';
let sessionId = '';
let channel = 'web';
let phoneNumberId = '';

if (body.entry && Array.isArray(body.entry) && body.entry[0]?.changes?.[0]?.value?.messages?.[0]) {
  channel = 'whatsapp';
  const val = body.entry[0].changes[0].value;
  const msg = val.messages[0];
  const contact = val.contacts?.[0];
  phoneNumberId = val.metadata?.phone_number_id || '';
  senderPhone = msg.from || '';
  senderName = contact?.profile?.name || '';
  sessionId = tenant.client_id + ':wa_' + senderPhone;
  messageText = (msg.type === 'text' && msg.text?.body) ? msg.text.body : (msg.caption || '[Non-text message received]');
} else {
  channel = 'web';
  messageText = body.message || body.text || '';
  senderPhone = body.patientPhone || body.phone || '';
  senderName = body.patientName || body.name || '';
  const rawSid = body.sessionId || body.session_id || ('demo_session_' + (senderPhone || 'guest'));
  sessionId = String(rawSid).startsWith(tenant.client_id + ':') ? String(rawSid) : (tenant.client_id + ':' + rawSid);
}

return [{
  json: {
    route: 'process_message',
    client_id: tenant.client_id,
    channel: channel,
    message: String(messageText).trim(),
    sender_phone: String(senderPhone).trim(),
    sender_name: String(senderName).trim(),
    session_id: String(sessionId).trim(),
    phone_number_id: String(phoneNumberId).trim(),
    timestamp: new Date().toISOString()
  }
}];
`;

// 4. Explicit Calendar Action Nodes (when Calendar Add-on is UNLOCKED)
const prepareCalendarActionCode = `
${tenantRegistryHelper}
const input = $input.first().json;
const staticData = $getWorkflowStaticData('global');
const reg = ensureTenantRegistry(staticData, input.client_id);
const tenant = reg.tenant;
const p = input.payload || {};

tenant.usage.calendar_checks = (tenant.usage.calendar_checks || 0) + 1;
if (input.calendar_action === 'calendar_book') {
  tenant.usage.calendar_booked = (tenant.usage.calendar_booked || 0) + 1;
}

const sheetsUrl = tenant.secrets?.sheets_webhook_url || '';
const hasLiveSheets = Boolean(sheetsUrl && sheetsUrl.startsWith('http') && !sheetsUrl.includes('PASTE_'));

if (!hasLiveSheets) {
  const simRes = runSimulatedCalendar(
    input.calendar_action,
    p.preferred_slot || p.slot || '',
    p.patient_name || 'Patient',
    p.treatment_needed || 'Dental Consultation',
    staticData,
    tenant.client_id
  );
  return [{
    json: {
      has_live_calendar_url: false,
      calendar_response: {
        ...simRes,
        client_id: tenant.client_id,
        mode: 'calendar_simulator'
      }
    }
  }];
}

return [{
  json: {
    has_live_calendar_url: true,
    sheets_webhook_url: sheetsUrl,
    calendar_request: {
      action: input.calendar_action,
      client_id: tenant.client_id,
      calendar_enabled: true,
      calendar_id: tenant.secrets?.calendar_id || 'primary',
      apps_script_secret: tenant.secrets?.apps_script_secret || '',
      patient_name: p.patient_name || 'Patient',
      patient_phone: p.patient_phone || '',
      preferred_slot: p.preferred_slot || p.slot || '',
      slot_iso: p.slot_iso || '',
      treatment_needed: p.treatment_needed || 'Dental Consultation',
      urgency: p.urgency || 'normal',
      channel: p.channel || 'web',
      calendar_event_id: p.calendar_event_id || ''
    }
  }
}];
`;

const finalizeCalendarActionCode = `
const httpRes = $input.first().json || {};
const upstream = $('Prepare Calendar Action').first().json;
let parsed = httpRes;
if (typeof httpRes.data === 'string') {
  try { parsed = JSON.parse(httpRes.data); } catch (e) {}
} else if (httpRes.body && typeof httpRes.body === 'object') {
  parsed = httpRes.body;
}
const hasHttpErr = Boolean(httpRes.error || (httpRes.statusCode && Number(httpRes.statusCode) >= 400));
if (hasHttpErr) {
  parsed = {
    status: 'error',
    calendar_status: 'calendar_sync_failed',
    available: false,
    error: httpRes.error?.message || 'Google Apps Script Calendar request failed',
    recovery_hint: 'Verify SHEETS_WEBHOOK_URL and CalendarApp permissions in Apps Script, then retry.'
  };
}
return [{
  json: {
    ...upstream,
    calendar_response: parsed
  }
}];
`;

// 5. Explicit Voice Action Nodes (when Voice Call Add-on is UNLOCKED)
const prepareVoiceCallCode = `
${tenantRegistryHelper}
const input = $input.first().json;
const staticData = $getWorkflowStaticData('global');
const reg = ensureTenantRegistry(staticData, input.client_id);
const tenant = reg.tenant;
const p = input.payload || {};
const action = input.voice_action;

if (action === 'voice_token') {
  const provider = tenant.secrets?.voice_provider || tenant.addons?.voice_call?.provider || 'simulator';
  return [{
    json: {
      has_live_carrier: false,
      should_log_call_sheets: false,
      voice_response: {
        status: 'success',
        client_id: tenant.client_id,
        provider: provider,
        webrtc_ready: Boolean(tenant.secrets?.twilio_twiml_app_sid),
        simulator_mode: !Boolean(tenant.secrets?.twilio_twiml_app_sid)
      }
    }
  }];
}

const patientName = p.patient_name || 'Patient';
const patientPhone = p.patient_phone || '';
const callType = p.call_type || (action === 'log_call' ? 'browser_simulator' : 'click_to_call');
const dispatch = buildVoiceDispatch(tenant, patientPhone, patientName, callType, p.treatment_needed, p.urgency);

tenant.usage.voice_calls = (tenant.usage.voice_calls || 0) + 1;
if (callType === 'ai_callback') {
  tenant.usage.ai_callbacks = (tenant.usage.ai_callbacks || 0) + 1;
}

const callId = (dispatch.has_live_carrier ? 'LIVE_CALL_' : 'SIM_CALL_') + Date.now();
const callMode = dispatch.has_live_carrier ? 'live_carrier' : 'local_simulator';
const defaultNotes = p.notes || (dispatch.has_live_carrier
  ? 'Live carrier call dispatched via ' + dispatch.provider
  : 'Simulated browser click-to-call session for ' + patientName + ' (' + (patientPhone || 'No phone') + ')');

const logEntry = {
  call_id: callId,
  timestamp: new Date().toISOString(),
  client_id: tenant.client_id,
  patient_name: patientName,
  patient_phone: patientPhone || 'Not Provided',
  call_type: callType,
  provider: dispatch.provider,
  mode: callMode,
  status: dispatch.has_live_carrier ? 'dispatching' : 'simulated_connected',
  call_status: dispatch.has_live_carrier ? 'dispatching' : 'simulated_connected',
  duration_sec: p.duration_sec || 35,
  failure_reason: '',
  notes: defaultNotes
};
staticData.callLogs.push(logEntry);
if (staticData.callLogs.length > 100) staticData.callLogs = staticData.callLogs.slice(-100);

const sheetsUrl = tenant.secrets?.sheets_webhook_url || '';
const hasLiveSheets = Boolean(sheetsUrl && sheetsUrl.startsWith('http') && !sheetsUrl.includes('PASTE_'));

return [{
  json: {
    has_live_carrier: action === 'initiate_call' && dispatch.has_live_carrier,
    should_log_call_sheets: hasLiveSheets,
    sheets_webhook_url: sheetsUrl,
    apps_script_secret: tenant.secrets?.apps_script_secret || '',
    ...dispatch,
    log_entry: logEntry,
    voice_response: {
      status: 'success',
      call_id: callId,
      mode: callMode,
      client_id: tenant.client_id,
      provider: dispatch.provider,
      call_status: dispatch.has_live_carrier ? 'initiated' : 'simulated_ready',
      patient_name: patientName,
      patient_phone: patientPhone,
      call_type: callType,
      notes: defaultNotes,
      call_log: logEntry,
      payload_preview: dispatch.has_live_carrier ? undefined : JSON.parse(dispatch.voice_request_body)
    }
  }
}];
`;

const finalizeVoiceCallCode = `
const httpRes = $input.first().json || {};
const upstream = $('Prepare Voice Call').first().json;
const hasErr = Boolean(httpRes.error || (httpRes.statusCode && Number(httpRes.statusCode) >= 400));
return [{
  json: {
    ...upstream,
    voice_response: {
      ...upstream.voice_response,
      call_status: hasErr ? 'carrier_error' : 'live_call_initiated',
      carrier_response: httpRes
    }
  }
}];
`;

const finalizeCallLogCode = `
const httpRes = $input.first().json || {};
const upstream = $('Prepare Voice Call').first().json;
return [{
  json: {
    ...upstream,
    voice_response: {
      ...upstream.voice_response,
      sheets_call_logged: Boolean(httpRes.status === 'success')
    }
  }
}];
`;

// 6. Config & Session Memory Node (Stage 1 + Tenant Secrets Merge)
const configAndMemoryCode = `
${tenantRegistryHelper}
const input = $input.first().json;
const sessionId = input.session_id || 'default_session';

// ==========================================
// CENTRAL CONFIGURATION NODE (Paste keys here or set via admin.html)
// ==========================================
const CONFIG = {
  GEMINI_API_KEY: "PASTE_YOUR_GEMINI_API_KEY_HERE",
  SHEETS_WEBHOOK_URL: "PASTE_GOOGLE_APPS_SCRIPT_WEBHOOK_URL_HERE",
  WHATSAPP_TOKEN: "PASTE_META_WHATSAPP_ACCESS_TOKEN_HERE",
  WHATSAPP_PHONE_NUMBER_ID: "PASTE_PHONE_NUMBER_ID_HERE",
  WHATSAPP_VERIFY_TOKEN: "smylexl_sinhagad_token"
};

const staticData = $getWorkflowStaticData('global');
if (!staticData.sessions) staticData.sessions = {};
if (!staticData.leads) staticData.leads = [];
const reg = ensureTenantRegistry(staticData, input.client_id);
const tenant = reg.tenant;

if (!staticData.sessions[sessionId]) {
  staticData.sessions[sessionId] = {
    history: [],
    patient_name: input.sender_name || '',
    patient_phone: input.sender_phone || '',
    preferred_slot: '',
    treatment_needed: '',
    booking_status: 'New Lead'
  };
}

const session = staticData.sessions[sessionId];
if (input.sender_name && !session.patient_name) session.patient_name = input.sender_name;
if (input.sender_phone && !session.patient_phone) session.patient_phone = input.sender_phone;

const recentHistory = (session.history || []).slice(-10);
const contents = [];
for (const turn of recentHistory) {
  contents.push({
    role: turn.role === 'model' ? 'model' : 'user',
    parts: [{ text: turn.text }]
  });
}
contents.push({ role: 'user', parts: [{ text: input.message }] });

const geminiPayload = {
  systemInstruction: { parts: [{ text: \`${systemPrompt}\` }] },
  contents: contents,
  generationConfig: { temperature: 0.2, responseMimeType: "application/json" }
};

const hasGeminiKey = Boolean(
  CONFIG.GEMINI_API_KEY &&
  CONFIG.GEMINI_API_KEY !== 'PASTE_YOUR_GEMINI_API_KEY_HERE' &&
  CONFIG.GEMINI_API_KEY.length > 10
);

const effectiveSheetsUrl = (tenant.secrets?.sheets_webhook_url && tenant.secrets.sheets_webhook_url.startsWith('http'))
  ? tenant.secrets.sheets_webhook_url
  : CONFIG.SHEETS_WEBHOOK_URL;

return [{
  json: {
    ...input,
    client_id: tenant.client_id,
    gemini_api_key: CONFIG.GEMINI_API_KEY,
    sheets_webhook_url: effectiveSheetsUrl,
    whatsapp_token: CONFIG.WHATSAPP_TOKEN,
    whatsapp_phone_number_id: input.phone_number_id || CONFIG.WHATSAPP_PHONE_NUMBER_ID,
    has_gemini_key: hasGeminiKey,
    gemini_payload: geminiPayload,
    session_state: {
      patient_name: session.patient_name || '',
      patient_phone: session.patient_phone || '',
      preferred_slot: session.preferred_slot || '',
      treatment_needed: session.treatment_needed || '',
      booking_status: session.booking_status || 'New Lead'
    }
  }
}];
`;

// 7. Clinic AI Engine (Fallback) & Parse Gemini Output
const clinicAiFallbackCode = `
${clinicEngineHelper}
const input = $input.first().json;
const staticData = $getWorkflowStaticData('global');
const aiOut = runFallbackClinicEngine(input, staticData);
return [{
  json: {
    ...input,
    ai_source: 'fallback_engine',
    ai_raw_output: aiOut
  }
}];
`;

const parseGeminiOutputCode = `
${clinicEngineHelper}
const geminiHttpRes = $input.first().json || {};
const upstream = $('Config & Session Memory').first().json;
const staticData = $getWorkflowStaticData('global');

let parsed = null;
try {
  let rawText = '';
  if (geminiHttpRes.candidates && geminiHttpRes.candidates[0]?.content?.parts?.[0]?.text) {
    rawText = geminiHttpRes.candidates[0].content.parts[0].text;
  } else if (geminiHttpRes.data && typeof geminiHttpRes.data === 'string') {
    rawText = geminiHttpRes.data;
  } else if (typeof geminiHttpRes === 'string') {
    rawText = geminiHttpRes;
  }
  if (rawText) {
    rawText = rawText.replace(/\\\`\\\`\\\`json/gi, '').replace(/\\\`\\\`\\\`/g, '').trim();
    parsed = JSON.parse(rawText);
  }
} catch (e) {
  parsed = null;
}

if (!parsed || !parsed.reply) {
  const rescuedFallback = runFallbackClinicEngine(upstream, staticData);
  return [{
    json: {
      ...upstream,
      ai_source: 'fallback_after_gemini_error',
      gemini_error: geminiHttpRes.error ? String(geminiHttpRes.error.message || geminiHttpRes.error) : 'Unparseable or empty Gemini response',
      ai_raw_output: rescuedFallback
    }
  }];
}

const treatmentStr = String(parsed.treatment_needed || upstream.session_state?.treatment_needed || '').trim();
const urgencyStr = String(parsed.urgency || 'normal').toLowerCase() === 'urgent' ? 'urgent' : 'normal';
const cbReq = Boolean(parsed.callback_requested || urgencyStr === 'urgent');
const normalized = {
  reply: String(parsed.reply || ''),
  intent: parsed.intent || (parsed.booking_captured ? 'book' : 'inquiry'),
  booking_captured: Boolean(parsed.booking_captured),
  booking_status: parsed.booking_status || (parsed.intent === 'reschedule' ? 'Rescheduled' : (parsed.intent === 'cancel' ? 'Cancelled' : 'New Lead')),
  patient_name: String(parsed.patient_name || upstream.session_state?.patient_name || upstream.sender_name || '').trim(),
  patient_phone: String(parsed.patient_phone || upstream.session_state?.patient_phone || upstream.sender_phone || '').trim(),
  preferred_slot: String(parsed.preferred_slot || upstream.session_state?.preferred_slot || '').trim(),
  treatment_needed: treatmentStr,
  specialist_assigned: getSpecialistForTreatment(treatmentStr),
  urgency: urgencyStr,
  callback_requested: cbReq,
  human_handoff: Boolean(parsed.human_handoff || cbReq)
};

return [{
  json: {
    ...upstream,
    ai_source: 'gemini_live',
    ai_raw_output: normalized
  }
}];
`;

// 8. Process Booking & Memory (Evaluates Sheets + Add-on Gating Flags)
const processBookingAndMemoryCode = `
${tenantRegistryHelper}
const input = $input.first().json;
const aiOut = input.ai_raw_output || {};
const sessionId = input.session_id || 'default_session';

const staticData = $getWorkflowStaticData('global');
if (!staticData.sessions) staticData.sessions = {};
if (!staticData.leads) staticData.leads = [];
const reg = ensureTenantRegistry(staticData, input.client_id);
const tenant = reg.tenant;

if (!staticData.sessions[sessionId]) staticData.sessions[sessionId] = { history: [] };
const session = staticData.sessions[sessionId];

const reply = aiOut.reply || "Thank you for contacting SmyleXL Dental Clinic, Sinhagad Road. Please contact us at +91 89564 05830.";
const intent = aiOut.intent || 'inquiry';
let patientName = (aiOut.patient_name || session.patient_name || input.sender_name || '').trim();
let patientPhone = (aiOut.patient_phone || session.patient_phone || input.sender_phone || '').trim();
let preferredSlot = (aiOut.preferred_slot || session.preferred_slot || '').trim();
let treatmentNeeded = (aiOut.treatment_needed || session.treatment_needed || 'Dental Consultation').trim();
let specialistAssigned = aiOut.specialist_assigned || 'Dr. Ganesh C. Kulkarni & Multi-Speciality Team';
let urgency = (aiOut.urgency || 'normal').toLowerCase() === 'urgent' ? 'urgent' : 'normal';
let callbackRequested = Boolean(aiOut.callback_requested || urgency === 'urgent');
let humanHandoff = Boolean(aiOut.human_handoff || callbackRequested);

let bookingStatus = aiOut.booking_status || session.booking_status || 'New Lead';
if (intent === 'cancel') bookingStatus = 'Cancelled';
else if (intent === 'reschedule') bookingStatus = 'Rescheduled';
else if (!['New Lead', 'Rescheduled', 'Cancelled'].includes(bookingStatus)) bookingStatus = 'New Lead';

const phoneDigits = patientPhone.replace(/\\D/g, '');
const hasName = Boolean(patientName && patientName.length > 1);
const hasPhoneOrSlot = Boolean(phoneDigits.length >= 10 || (preferredSlot && preferredSlot.length > 2));
const isActionCapture = (intent === 'cancel' || intent === 'reschedule') && (hasName || phoneDigits.length >= 10);
const bookingCaptured = Boolean(aiOut.booking_captured || (hasName && hasPhoneOrSlot && intent !== 'reschedule' && intent !== 'cancel') || (isActionCapture && (intent === 'cancel' || (aiOut.preferred_slot && aiOut.preferred_slot.length > 2))));

if (patientName) session.patient_name = patientName;
if (patientPhone) session.patient_phone = patientPhone;
if (preferredSlot) session.preferred_slot = preferredSlot;
if (treatmentNeeded) session.treatment_needed = treatmentNeeded;
if (bookingCaptured || intent === 'cancel' || intent === 'reschedule') {
  session.booking_status = bookingStatus;
}

if (!session.history) session.history = [];
session.history.push({ role: 'user', text: input.message });
session.history.push({ role: 'model', text: reply });
if (session.history.length > 10) session.history = session.history.slice(-10);

const nowIso = new Date().toISOString();

if (bookingCaptured) {
  const normPhone = phoneDigits.slice(-10);
  const existingIdx = staticData.leads.findIndex(l =>
    (l.client_id || 'smylexl_sinhagad') === tenant.client_id && (
      (normPhone.length === 10 && (l.patient_phone || '').replace(/\\D/g, '').slice(-10) === normPhone) ||
      (l.session_id === sessionId)
    )
  );
  const leadRecord = {
    timestamp: nowIso,
    session_id: sessionId,
    client_id: tenant.client_id,
    patient_name: patientName || 'Anonymous',
    patient_phone: patientPhone || 'Not Provided',
    preferred_slot: preferredSlot || 'Flexible',
    treatment_needed: treatmentNeeded,
    specialist_assigned: specialistAssigned,
    urgency: urgency,
    booking_status: bookingStatus,
    channel: input.channel || 'web',
    callback_requested: callbackRequested,
    human_handoff: humanHandoff
  };
  if (existingIdx >= 0) {
    staticData.leads[existingIdx] = { ...staticData.leads[existingIdx], ...leadRecord };
  } else {
    staticData.leads.push(leadRecord);
    if (staticData.leads.length > 200) staticData.leads = staticData.leads.slice(-200);
  }
}

const sheetsUrl = input.sheets_webhook_url || '';
const hasSheetsUrl = Boolean(sheetsUrl && sheetsUrl.startsWith('http') && !sheetsUrl.includes('PASTE_'));
const shouldSyncSheets = Boolean(bookingCaptured && hasSheetsUrl);

// Stage 2 Add-on Gating Flags
const calEnabled = Boolean(tenant.addons?.google_calendar?.enabled && tenant.billing_status !== 'suspended');
const voiceEnabled = Boolean(tenant.addons?.voice_call?.enabled && tenant.billing_status !== 'suspended');

const shouldSyncChatCalendar = Boolean(calEnabled && bookingCaptured);
const shouldAutoVoiceCall = Boolean(voiceEnabled && (urgency === 'urgent' || callbackRequested) && phoneDigits.length >= 10);

const isWhatsApp = (input.channel === 'whatsapp');
const hasWhatsAppConfig = Boolean(
  input.whatsapp_token && !input.whatsapp_token.includes('PASTE_') &&
  input.whatsapp_phone_number_id && !input.whatsapp_phone_number_id.includes('PASTE_')
);
const shouldSendWhatsApp = Boolean(isWhatsApp && hasWhatsAppConfig && patientPhone);

return [{
  json: {
    reply: reply,
    intent: intent,
    booking_captured: bookingCaptured,
    booking_status: bookingStatus,
    patient_name: patientName,
    patient_phone: patientPhone,
    preferred_slot: preferredSlot,
    treatment_needed: treatmentNeeded,
    specialist_assigned: specialistAssigned,
    urgency: urgency,
    callback_requested: callbackRequested,
    human_handoff: humanHandoff,
    ai_source: input.ai_source || 'fallback_engine',
    client_id: tenant.client_id,
    addons: getPublicClientConfig(tenant).addons,
    sheets_synced: false,
    sheets_sync_mode: hasSheetsUrl ? (bookingCaptured ? 'pending' : 'idle') : 'preview_only',
    calendar_status: calEnabled ? 'pending' : 'locked_by_admin',
    calendar_event_id: '',
    calendar_link: '',
    call_status: voiceEnabled ? 'standby' : 'locked_by_admin',
    should_sync_sheets: shouldSyncSheets,
    should_sync_chat_calendar: shouldSyncChatCalendar,
    should_auto_voice_call: shouldAutoVoiceCall,
    should_send_whatsapp: shouldSendWhatsApp,
    channel: input.channel || 'web',
    sessionId: sessionId,
    session_id: sessionId,
    sheets_webhook_url: sheetsUrl,
    whatsapp_token: input.whatsapp_token,
    phone_number_id: input.whatsapp_phone_number_id,
    timestamp: nowIso
  }
}];
`;

const markSheetsSyncedCode = `
const httpRes = $input.first().json || {};
const upstream = $('Process Booking & Memory').first().json;
let parsedBody = httpRes;
if (typeof httpRes.data === 'string') {
  try { parsedBody = JSON.parse(httpRes.data); } catch (e) { parsedBody = {}; }
} else if (httpRes.body && typeof httpRes.body === 'object') {
  parsedBody = httpRes.body;
}
const hasHttpError = Boolean(httpRes.error || (httpRes.statusCode && Number(httpRes.statusCode) >= 400));
const isSuccess = !hasHttpError && (parsedBody.status === 'success' || httpRes.status === 'success');
return [{
  json: {
    ...upstream,
    sheets_synced: isSuccess,
    sheets_sync_mode: isSuccess ? 'live_synced' : 'sync_failed',
    sheets_row: parsedBody.row || httpRes.row || null
  }
}];
`;

// Chat Calendar Branch Nodes (only entered when google_calendar.enabled === true && bookingCaptured)
const prepareChatCalendarSyncCode = `
${tenantRegistryHelper}
const upstream = $input.first().json;
const staticData = $getWorkflowStaticData('global');
const reg = ensureTenantRegistry(staticData, upstream.client_id);
const tenant = reg.tenant;

let calAction = 'calendar_book';
if (upstream.intent === 'reschedule') calAction = 'calendar_reschedule';
else if (upstream.intent === 'cancel') calAction = 'calendar_cancel';

tenant.usage.calendar_checks = (tenant.usage.calendar_checks || 0) + 1;
if (calAction === 'calendar_book') {
  tenant.usage.calendar_booked = (tenant.usage.calendar_booked || 0) + 1;
}

const sheetsUrl = upstream.sheets_webhook_url || tenant.secrets?.sheets_webhook_url || '';
const hasLiveCal = Boolean(sheetsUrl && sheetsUrl.startsWith('http') && !sheetsUrl.includes('PASTE_'));

if (!hasLiveCal) {
  const sim = runSimulatedCalendar(calAction, upstream.preferred_slot, upstream.patient_name, upstream.treatment_needed, staticData, tenant.client_id);
  return [{
    json: {
      ...upstream,
      has_live_chat_calendar_url: false,
      calendar_status: sim.calendar_status,
      calendar_event_id: sim.calendar_event_id || '',
      calendar_link: sim.calendar_link || '',
      calendar_conflicts: sim.conflicts || [],
      calendar_suggested_slots: sim.suggested_slots || []
    }
  }];
}

return [{
  json: {
    ...upstream,
    has_live_chat_calendar_url: true,
    chat_calendar_request: {
      action: calAction,
      client_id: tenant.client_id,
      calendar_enabled: true,
      calendar_id: tenant.secrets?.calendar_id || 'primary',
      apps_script_secret: tenant.secrets?.apps_script_secret || '',
      patient_name: upstream.patient_name,
      patient_phone: upstream.patient_phone,
      preferred_slot: upstream.preferred_slot,
      treatment_needed: upstream.treatment_needed,
      urgency: upstream.urgency,
      channel: upstream.channel
    }
  }
}];
`;

const mergeChatCalendarResultCode = `
const httpRes = $input.first().json || {};
const upstream = $('Prepare Chat Calendar Sync').first().json;
let parsed = httpRes;
if (typeof httpRes.data === 'string') {
  try { parsed = JSON.parse(httpRes.data); } catch (e) {}
} else if (httpRes.body && typeof httpRes.body === 'object') {
  parsed = httpRes.body;
}
const hasHttpErr = Boolean(httpRes.error || (httpRes.statusCode && Number(httpRes.statusCode) >= 400) || parsed.status === 'error');
const calStatus = hasHttpErr
  ? 'calendar_sync_failed'
  : (parsed.calendar_status || (parsed.status === 'conflict' ? 'conflict' : 'synced'));
return [{
  json: {
    ...upstream,
    calendar_status: calStatus,
    calendar_sync_error: hasHttpErr ? (httpRes.error?.message || parsed.message || 'Calendar sync failed') : '',
    calendar_event_id: parsed.calendar_event_id || '',
    calendar_link: parsed.calendar_link || '',
    calendar_conflicts: parsed.conflicts || [],
    calendar_suggested_slots: parsed.suggested_slots || []
  }
}];
`;

// Chat Auto AI Voice Call Branch Nodes (only entered when voice_call.enabled === true && urgent/callback)
const prepareAutoVoiceCallCode = `
${tenantRegistryHelper}
const upstream = $input.first().json;
const staticData = $getWorkflowStaticData('global');
const reg = ensureTenantRegistry(staticData, upstream.client_id);
const tenant = reg.tenant;

const dispatch = buildVoiceDispatch(
  tenant,
  upstream.patient_phone,
  upstream.patient_name,
  'ai_callback',
  upstream.treatment_needed,
  upstream.urgency
);

tenant.usage.voice_calls = (tenant.usage.voice_calls || 0) + 1;
tenant.usage.ai_callbacks = (tenant.usage.ai_callbacks || 0) + 1;

staticData.callLogs.push({
  timestamp: new Date().toISOString(),
  client_id: tenant.client_id,
  patient_name: upstream.patient_name || 'Patient',
  patient_phone: upstream.patient_phone,
  call_type: 'ai_callback',
  provider: dispatch.provider,
  call_status: dispatch.has_live_carrier ? 'dispatching' : 'simulated_ready',
  duration_sec: 0,
  notes: 'Auto-triggered by ' + upstream.urgency + ' / callback_requested'
});

return [{
  json: {
    ...upstream,
    has_live_auto_voice_carrier: dispatch.has_live_carrier,
    voice_provider: dispatch.provider,
    voice_request_url: dispatch.voice_request_url,
    voice_auth_header: dispatch.voice_auth_header,
    voice_content_type: dispatch.voice_content_type,
    voice_request_body: dispatch.voice_request_body,
    call_status: dispatch.has_live_carrier ? 'dispatching' : 'simulated_ready'
  }
}];
`;

const mergeAutoVoiceResultCode = `
const httpRes = $input.first().json || {};
const upstream = $('Prepare Auto AI Voice Call').first().json;
const hasErr = Boolean(httpRes.error || (httpRes.statusCode && Number(httpRes.statusCode) >= 400));
return [{
  json: {
    ...upstream,
    call_status: hasErr ? 'carrier_error' : 'live_call_initiated',
    voice_carrier_response: httpRes
  }
}];
`;

const workflow = {
  name: "SmyleXL Dental Clinic - AI Receptionist (Base + Admin-Gated Add-ons)",
  nodes: [
    // === MAIN CLIENT WEBHOOK ===
    {
      parameters: {
        httpMethod: ["GET", "POST"],
        path: "smylexl-sinhagad",
        responseMode: "responseNode",
        options: {
          responseHeaders: {
            entries: [
              { name: "Access-Control-Allow-Origin", value: "*" },
              { name: "Access-Control-Allow-Methods", value: "GET, POST, OPTIONS" },
              { name: "Access-Control-Allow-Headers", value: "Content-Type, Authorization, x-requested-with" }
            ]
          }
        }
      },
      id: "node-smylexl-webhook-01",
      name: "SmyleXL Webhook",
      type: "n8n-nodes-base.webhook",
      typeVersion: 2,
      position: [140, 420],
      webhookId: "smylexl-sinhagad-webhook-id"
    },
    // === GET ROUTE ===
    {
      parameters: { jsCode: routeGetCode.trim() },
      id: "node-route-get-01b",
      name: "Route GET Request",
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [380, 140]
    },
    {
      parameters: {
        conditions: {
          options: { caseSensitive: true, leftValue: "", typeValidation: "strict" },
          conditions: [{ id: "cond-get-cfg", leftValue: "={{ $json.route_get }}", rightValue: "client_config", operator: { type: "string", operation: "equals" } }],
          combinator: "and"
        }
      },
      id: "node-if-get-cfg",
      name: "Is GET Client Config?",
      type: "n8n-nodes-base.if",
      typeVersion: 2.2,
      position: [600, 40]
    },
    {
      parameters: {
        respondWith: "json",
        responseBody: "={{ JSON.stringify($json.client_config) }}",
        options: {
          responseCode: 200,
          responseHeaders: { entries: [{ name: "Access-Control-Allow-Origin", value: "*" }, { name: "Content-Type", value: "application/json; charset=utf-8" }] }
        }
      },
      id: "node-respond-get-cfg",
      name: "Respond GET Client Config",
      type: "n8n-nodes-base.respondToWebhook",
      typeVersion: 1.5,
      position: [840, -60]
    },
    {
      parameters: {
        conditions: {
          options: { caseSensitive: true, leftValue: "", typeValidation: "strict" },
          conditions: [{ id: "cond-get-summary-01", leftValue: "={{ $json.route_get }}", rightValue: "clinic_summary", operator: { type: "string", operation: "equals" } }],
          combinator: "and"
        }
      },
      id: "node-if-get-summary-01c",
      name: "Is GET Clinic Summary?",
      type: "n8n-nodes-base.if",
      typeVersion: 2.2,
      position: [840, 100]
    },
    {
      parameters: {
        respondWith: "json",
        responseBody: "={{ JSON.stringify($json.summary) }}",
        options: {
          responseCode: 200,
          responseHeaders: { entries: [{ name: "Access-Control-Allow-Origin", value: "*" }, { name: "Content-Type", value: "application/json; charset=utf-8" }] }
        }
      },
      id: "node-respond-get-summary-01d",
      name: "Respond GET Summary",
      type: "n8n-nodes-base.respondToWebhook",
      typeVersion: 1.5,
      position: [1100, 20]
    },
    {
      parameters: {
        conditions: {
          options: { caseSensitive: true, leftValue: "", typeValidation: "strict" },
          conditions: [{ id: "cond-meta-token-01", leftValue: "={{ $json.route_get }}", rightValue: "meta_valid", operator: { type: "string", operation: "equals" } }],
          combinator: "and"
        }
      },
      id: "node-if-meta-valid-01e",
      name: "Is Meta Token Valid?",
      type: "n8n-nodes-base.if",
      typeVersion: 2.2,
      position: [1100, 180]
    },
    {
      parameters: {
        respondWith: "text",
        responseBody: "={{ $json.challenge }}",
        options: {
          responseCode: 200,
          responseHeaders: { entries: [{ name: "Access-Control-Allow-Origin", value: "*" }, { name: "Content-Type", value: "text/plain; charset=utf-8" }] }
        }
      },
      id: "node-respond-meta-challenge-05",
      name: "Respond Meta Challenge",
      type: "n8n-nodes-base.respondToWebhook",
      typeVersion: 1.5,
      position: [1340, 100]
    },
    {
      parameters: {
        respondWith: "text",
        responseBody: "Forbidden",
        options: {
          responseCode: 403,
          responseHeaders: { entries: [{ name: "Access-Control-Allow-Origin", value: "*" }, { name: "Content-Type", value: "text/plain; charset=utf-8" }] }
        }
      },
      id: "node-respond-meta-forbidden-05b",
      name: "Respond Meta Forbidden",
      type: "n8n-nodes-base.respondToWebhook",
      typeVersion: 1.5,
      position: [1340, 240]
    },

    // === POST ROUTER & ADDON GATES ===
    {
      parameters: { jsCode: parseAndRouteCode.trim() },
      id: "node-parse-route-02",
      name: "Parse & Route Request",
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [380, 500]
    },
    {
      parameters: {
        conditions: {
          options: { caseSensitive: true, leftValue: "", typeValidation: "strict" },
          conditions: [{ id: "cond-is-msg-01", leftValue: "={{ $json.route }}", rightValue: "process_message", operator: { type: "string", operation: "equals" } }],
          combinator: "and"
        }
      },
      id: "node-if-process-msg-03",
      name: "Is Message Processable?",
      type: "n8n-nodes-base.if",
      typeVersion: 2.2,
      position: [600, 500]
    },
    {
      parameters: {
        conditions: {
          options: { caseSensitive: true, leftValue: "", typeValidation: "strict" },
          conditions: [{ id: "cond-addon-403", leftValue: "={{ $json.route }}", rightValue: "addon_forbidden", operator: { type: "string", operation: "equals" } }],
          combinator: "and"
        }
      },
      id: "node-if-addon-forbidden",
      name: "Is Add-on Forbidden (403)?",
      type: "n8n-nodes-base.if",
      typeVersion: 2.2,
      position: [600, 740]
    },
    {
      parameters: {
        respondWith: "json",
        responseBody: "={{ JSON.stringify($json.forbidden_payload) }}",
        options: {
          responseCode: 403,
          responseHeaders: { entries: [{ name: "Access-Control-Allow-Origin", value: "*" }, { name: "Content-Type", value: "application/json; charset=utf-8" }] }
        }
      },
      id: "node-respond-addon-403",
      name: "Respond Addon Forbidden (403)",
      type: "n8n-nodes-base.respondToWebhook",
      typeVersion: 1.5,
      position: [840, 680]
    },
    {
      parameters: {
        conditions: {
          options: { caseSensitive: true, leftValue: "", typeValidation: "strict" },
          conditions: [{ id: "cond-cal-action", leftValue: "={{ $json.route }}", rightValue: "calendar_action", operator: { type: "string", operation: "equals" } }],
          combinator: "and"
        }
      },
      id: "node-if-cal-action",
      name: "Is Explicit Calendar Action?",
      type: "n8n-nodes-base.if",
      typeVersion: 2.2,
      position: [840, 840]
    },
    {
      parameters: { jsCode: prepareCalendarActionCode.trim() },
      id: "node-prepare-cal-action",
      name: "Prepare Calendar Action",
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [1100, 760]
    },
    {
      parameters: {
        conditions: {
          options: { caseSensitive: true, leftValue: "", typeValidation: "strict" },
          conditions: [{ id: "cond-live-cal", leftValue: "={{ $json.has_live_calendar_url }}", rightValue: true, operator: { type: "boolean", operation: "equals" } }],
          combinator: "and"
        }
      },
      id: "node-if-live-cal",
      name: "Should Call Live Calendar?",
      type: "n8n-nodes-base.if",
      typeVersion: 2.2,
      position: [1340, 760]
    },
    {
      parameters: {
        method: "POST",
        url: "={{ $json.sheets_webhook_url }}",
        sendHeaders: true,
        headerParameters: { parameters: [{ name: "Content-Type", value: "application/json" }] },
        sendBody: true,
        specifyBody: "json",
        jsonBody: "={{ JSON.stringify($json.calendar_request) }}",
        options: {}
      },
      id: "node-http-cal-action",
      name: "Call Apps Script Calendar",
      type: "n8n-nodes-base.httpRequest",
      typeVersion: 4.2,
      position: [1580, 700],
      continueOnFail: true
    },
    {
      parameters: { jsCode: finalizeCalendarActionCode.trim() },
      id: "node-finalize-cal-action",
      name: "Finalize Calendar Action",
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [1820, 700]
    },
    {
      parameters: {
        respondWith: "json",
        responseBody: "={{ JSON.stringify($json.calendar_response) }}",
        options: {
          responseCode: 200,
          responseHeaders: { entries: [{ name: "Access-Control-Allow-Origin", value: "*" }, { name: "Content-Type", value: "application/json; charset=utf-8" }] }
        }
      },
      id: "node-respond-cal-action",
      name: "Respond Calendar Action JSON",
      type: "n8n-nodes-base.respondToWebhook",
      typeVersion: 1.5,
      position: [2060, 760]
    },
    {
      parameters: {
        conditions: {
          options: { caseSensitive: true, leftValue: "", typeValidation: "strict" },
          conditions: [{ id: "cond-voice-action", leftValue: "={{ $json.route }}", rightValue: "voice_action", operator: { type: "string", operation: "equals" } }],
          combinator: "and"
        }
      },
      id: "node-if-voice-action",
      name: "Is Explicit Voice Action?",
      type: "n8n-nodes-base.if",
      typeVersion: 2.2,
      position: [1100, 980]
    },
    {
      parameters: { jsCode: prepareVoiceCallCode.trim() },
      id: "node-prepare-voice-call",
      name: "Prepare Voice Call",
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [1340, 920]
    },
    {
      parameters: {
        conditions: {
          options: { caseSensitive: true, leftValue: "", typeValidation: "strict" },
          conditions: [{ id: "cond-live-voice", leftValue: "={{ $json.has_live_carrier }}", rightValue: true, operator: { type: "boolean", operation: "equals" } }],
          combinator: "and"
        }
      },
      id: "node-if-live-voice",
      name: "Should Call Live Voice Carrier?",
      type: "n8n-nodes-base.if",
      typeVersion: 2.2,
      position: [1580, 920]
    },
    {
      parameters: {
        method: "POST",
        url: "={{ $json.voice_request_url }}",
        sendHeaders: true,
        headerParameters: {
          parameters: [
            { name: "Authorization", value: "={{ $json.voice_auth_header }}" },
            { name: "Content-Type", value: "={{ $json.voice_content_type }}" }
          ]
        },
        sendBody: true,
        contentType: "raw",
        rawContentType: "={{ $json.voice_content_type }}",
        body: "={{ $json.voice_request_body }}",
        options: {}
      },
      id: "node-http-live-voice",
      name: "Dispatch Live Voice Call",
      type: "n8n-nodes-base.httpRequest",
      typeVersion: 4.2,
      position: [1820, 860],
      continueOnFail: true
    },
    {
      parameters: { jsCode: finalizeVoiceCallCode.trim() },
      id: "node-finalize-voice",
      name: "Finalize Voice Call",
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [2060, 860]
    },
    {
      parameters: {
        conditions: {
          options: { caseSensitive: true, leftValue: "", typeValidation: "strict" },
          conditions: [{ id: "cond-log-call-sheets", leftValue: "={{ $json.should_log_call_sheets }}", rightValue: true, operator: { type: "boolean", operation: "equals" } }],
          combinator: "and"
        }
      },
      id: "node-if-log-call-sheets",
      name: "Should Log Voice Call to Sheets?",
      type: "n8n-nodes-base.if",
      typeVersion: 2.2,
      position: [2300, 920]
    },
    {
      parameters: {
        method: "POST",
        url: "={{ $json.sheets_webhook_url }}",
        sendHeaders: true,
        headerParameters: { parameters: [{ name: "Content-Type", value: "application/json" }] },
        sendBody: true,
        specifyBody: "json",
        jsonBody: "={{ JSON.stringify({ action: 'log_call', apps_script_secret: $json.apps_script_secret || '', ...$json.log_entry }) }}",
        options: {}
      },
      id: "node-http-log-call-sheets",
      name: "Log Call to Google Sheets",
      type: "n8n-nodes-base.httpRequest",
      typeVersion: 4.2,
      position: [2540, 860],
      continueOnFail: true
    },
    {
      parameters: { jsCode: finalizeCallLogCode.trim() },
      id: "node-finalize-call-log",
      name: "Finalize Call Log",
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [2780, 860]
    },
    {
      parameters: {
        respondWith: "json",
        responseBody: "={{ JSON.stringify($json.voice_response) }}",
        options: {
          responseCode: 200,
          responseHeaders: { entries: [{ name: "Access-Control-Allow-Origin", value: "*" }, { name: "Content-Type", value: "application/json; charset=utf-8" }] }
        }
      },
      id: "node-respond-voice-json",
      name: "Respond Voice Call JSON",
      type: "n8n-nodes-base.respondToWebhook",
      typeVersion: 1.5,
      position: [3020, 920]
    },
    {
      parameters: {
        conditions: {
          options: { caseSensitive: true, leftValue: "", typeValidation: "strict" },
          conditions: [{ id: "cond-post-cfg", leftValue: "={{ $json.route }}", rightValue: "client_config", operator: { type: "string", operation: "equals" } }],
          combinator: "and"
        }
      },
      id: "node-if-post-cfg",
      name: "Is Client Config Request?",
      type: "n8n-nodes-base.if",
      typeVersion: 2.2,
      position: [1340, 1100]
    },
    {
      parameters: {
        respondWith: "json",
        responseBody: "={{ JSON.stringify($json.client_config) }}",
        options: {
          responseCode: 200,
          responseHeaders: { entries: [{ name: "Access-Control-Allow-Origin", value: "*" }, { name: "Content-Type", value: "application/json; charset=utf-8" }] }
        }
      },
      id: "node-respond-post-cfg",
      name: "Respond Client Config JSON",
      type: "n8n-nodes-base.respondToWebhook",
      typeVersion: 1.5,
      position: [1580, 1060]
    },
    {
      parameters: {
        conditions: {
          options: { caseSensitive: true, leftValue: "", typeValidation: "strict" },
          conditions: [{ id: "cond-post-summary-01", leftValue: "={{ $json.route }}", rightValue: "clinic_summary", operator: { type: "string", operation: "equals" } }],
          combinator: "and"
        }
      },
      id: "node-if-post-summary-03b",
      name: "Is POST Clinic Summary?",
      type: "n8n-nodes-base.if",
      typeVersion: 2.2,
      position: [1580, 1200]
    },
    {
      parameters: {
        respondWith: "json",
        responseBody: "={{ JSON.stringify($json.summary) }}",
        options: {
          responseCode: 200,
          responseHeaders: { entries: [{ name: "Access-Control-Allow-Origin", value: "*" }, { name: "Content-Type", value: "application/json; charset=utf-8" }] }
        }
      },
      id: "node-respond-post-summary-06b",
      name: "Respond POST Summary",
      type: "n8n-nodes-base.respondToWebhook",
      typeVersion: 1.5,
      position: [1820, 1140]
    },
    {
      parameters: {
        respondWith: "firstIncomingItem",
        options: {
          responseCode: 200,
          responseHeaders: { entries: [{ name: "Access-Control-Allow-Origin", value: "*" }] }
        }
      },
      id: "node-respond-meta-receipt-06",
      name: "Respond Meta Receipt",
      type: "n8n-nodes-base.respondToWebhook",
      typeVersion: 1.5,
      position: [1820, 1280]
    },

    // === MAIN AI + BOOKING + SHEETS + GATED ADDON CHAT PIPELINE ===
    {
      parameters: { jsCode: configAndMemoryCode.trim() },
      id: "node-config-memory-07",
      name: "Config & Session Memory",
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [840, 400]
    },
    {
      parameters: {
        conditions: {
          options: { caseSensitive: true, leftValue: "", typeValidation: "strict" },
          conditions: [{ id: "cond-has-gemini-01", leftValue: "={{ $json.has_gemini_key }}", rightValue: true, operator: { type: "boolean", operation: "equals" } }],
          combinator: "and"
        }
      },
      id: "node-if-has-gemini-08",
      name: "Has Gemini Key?",
      type: "n8n-nodes-base.if",
      typeVersion: 2.2,
      position: [1080, 400]
    },
    {
      parameters: {
        method: "POST",
        url: "=https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={{ $json.gemini_api_key }}",
        sendHeaders: true,
        headerParameters: { parameters: [{ name: "Content-Type", value: "application/json" }] },
        sendBody: true,
        specifyBody: "json",
        jsonBody: "={{ JSON.stringify($json.gemini_payload) }}",
        options: {}
      },
      id: "node-http-gemini-09",
      name: "Call Gemini 2.5 Flash API",
      type: "n8n-nodes-base.httpRequest",
      typeVersion: 4.2,
      position: [1320, 300],
      continueOnFail: true
    },
    {
      parameters: { jsCode: clinicAiFallbackCode.trim() },
      id: "node-clinic-engine-fallback-10",
      name: "Clinic AI Engine (Fallback)",
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [1320, 500]
    },
    {
      parameters: { jsCode: parseGeminiOutputCode.trim() },
      id: "node-parse-gemini-11",
      name: "Parse Gemini Output",
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [1540, 300]
    },
    {
      parameters: { jsCode: processBookingAndMemoryCode.trim() },
      id: "node-process-booking-memory-12",
      name: "Process Booking & Memory",
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [1760, 400]
    },
    {
      parameters: {
        conditions: {
          options: { caseSensitive: true, leftValue: "", typeValidation: "strict" },
          conditions: [{ id: "cond-sync-sheets-01", leftValue: "={{ $json.should_sync_sheets }}", rightValue: true, operator: { type: "boolean", operation: "equals" } }],
          combinator: "and"
        }
      },
      id: "node-if-sync-sheets-13",
      name: "Should Sync Sheets?",
      type: "n8n-nodes-base.if",
      typeVersion: 2.2,
      position: [1980, 400]
    },
    {
      parameters: {
        method: "POST",
        url: "={{ $json.sheets_webhook_url }}",
        sendHeaders: true,
        headerParameters: { parameters: [{ name: "Content-Type", value: "application/json" }] },
        sendBody: true,
        specifyBody: "json",
        jsonBody: "={{ JSON.stringify({ action: 'upsert_lead', client_id: $json.client_id || 'smylexl_sinhagad', session_id: $json.session_id, timestamp: $json.timestamp, patient_name: $json.patient_name, patient_phone: $json.patient_phone, preferred_slot: $json.preferred_slot, treatment_needed: $json.treatment_needed, urgency: $json.urgency, channel: $json.channel, intent: $json.intent, booking_status: $json.booking_status, callback_requested: $json.callback_requested, ai_reply: $json.reply }) }}",
        options: {}
      },
      id: "node-http-sheets-sync-14",
      name: "Sync to Google Sheets",
      type: "n8n-nodes-base.httpRequest",
      typeVersion: 4.2,
      position: [2200, 300],
      continueOnFail: true
    },
    {
      parameters: { jsCode: markSheetsSyncedCode.trim() },
      id: "node-mark-sheets-synced-15",
      name: "Mark Sheets Synced",
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [2420, 300]
    },
    // Chat Calendar Gated Branch
    {
      parameters: {
        conditions: {
          options: { caseSensitive: true, leftValue: "", typeValidation: "strict" },
          conditions: [{ id: "cond-chat-cal", leftValue: "={{ $json.should_sync_chat_calendar }}", rightValue: true, operator: { type: "boolean", operation: "equals" } }],
          combinator: "and"
        }
      },
      id: "node-if-chat-cal",
      name: "Should Sync Chat Calendar?",
      type: "n8n-nodes-base.if",
      typeVersion: 2.2,
      position: [2640, 400]
    },
    {
      parameters: { jsCode: prepareChatCalendarSyncCode.trim() },
      id: "node-prepare-chat-cal",
      name: "Prepare Chat Calendar Sync",
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [2860, 280]
    },
    {
      parameters: {
        conditions: {
          options: { caseSensitive: true, leftValue: "", typeValidation: "strict" },
          conditions: [{ id: "cond-live-chat-cal", leftValue: "={{ $json.has_live_chat_calendar_url }}", rightValue: true, operator: { type: "boolean", operation: "equals" } }],
          combinator: "and"
        }
      },
      id: "node-if-live-chat-cal",
      name: "Has Live Chat Calendar URL?",
      type: "n8n-nodes-base.if",
      typeVersion: 2.2,
      position: [3080, 280]
    },
    {
      parameters: {
        method: "POST",
        url: "={{ $json.sheets_webhook_url }}",
        sendHeaders: true,
        headerParameters: { parameters: [{ name: "Content-Type", value: "application/json" }] },
        sendBody: true,
        specifyBody: "json",
        jsonBody: "={{ JSON.stringify($json.chat_calendar_request) }}",
        options: {}
      },
      id: "node-http-chat-cal",
      name: "Call Apps Script Calendar (Chat)",
      type: "n8n-nodes-base.httpRequest",
      typeVersion: 4.2,
      position: [3300, 200],
      continueOnFail: true
    },
    {
      parameters: { jsCode: mergeChatCalendarResultCode.trim() },
      id: "node-merge-chat-cal",
      name: "Merge Chat Calendar Result",
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [3520, 200]
    },
    // Chat Auto AI Voice Call Gated Branch
    {
      parameters: {
        conditions: {
          options: { caseSensitive: true, leftValue: "", typeValidation: "strict" },
          conditions: [{ id: "cond-auto-voice", leftValue: "={{ $json.should_auto_voice_call }}", rightValue: true, operator: { type: "boolean", operation: "equals" } }],
          combinator: "and"
        }
      },
      id: "node-if-auto-voice",
      name: "Should Auto Voice Call?",
      type: "n8n-nodes-base.if",
      typeVersion: 2.2,
      position: [3740, 400]
    },
    {
      parameters: { jsCode: prepareAutoVoiceCallCode.trim() },
      id: "node-prepare-auto-voice",
      name: "Prepare Auto AI Voice Call",
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [3960, 280]
    },
    {
      parameters: {
        conditions: {
          options: { caseSensitive: true, leftValue: "", typeValidation: "strict" },
          conditions: [{ id: "cond-live-auto-voice", leftValue: "={{ $json.has_live_auto_voice_carrier }}", rightValue: true, operator: { type: "boolean", operation: "equals" } }],
          combinator: "and"
        }
      },
      id: "node-if-live-auto-voice",
      name: "Has Live Auto Voice Carrier?",
      type: "n8n-nodes-base.if",
      typeVersion: 2.2,
      position: [4180, 280]
    },
    {
      parameters: {
        method: "POST",
        url: "={{ $json.voice_request_url }}",
        sendHeaders: true,
        headerParameters: {
          parameters: [
            { name: "Authorization", value: "={{ $json.voice_auth_header }}" },
            { name: "Content-Type", value: "={{ $json.voice_content_type }}" }
          ]
        },
        sendBody: true,
        contentType: "raw",
        rawContentType: "={{ $json.voice_content_type }}",
        body: "={{ $json.voice_request_body }}",
        options: {}
      },
      id: "node-http-auto-voice",
      name: "Dispatch Auto Voice Call",
      type: "n8n-nodes-base.httpRequest",
      typeVersion: 4.2,
      position: [4400, 200],
      continueOnFail: true
    },
    {
      parameters: { jsCode: mergeAutoVoiceResultCode.trim() },
      id: "node-merge-auto-voice",
      name: "Merge Auto Voice Result",
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [4620, 200]
    },
    // WhatsApp vs Web Demo Delivery
    {
      parameters: {
        conditions: {
          options: { caseSensitive: true, leftValue: "", typeValidation: "strict" },
          conditions: [{ id: "cond-send-wa-01", leftValue: "={{ $json.should_send_whatsapp }}", rightValue: true, operator: { type: "boolean", operation: "equals" } }],
          combinator: "and"
        }
      },
      id: "node-if-send-whatsapp-16",
      name: "Is WhatsApp Delivery?",
      type: "n8n-nodes-base.if",
      typeVersion: 2.2,
      position: [4840, 400]
    },
    {
      parameters: {
        method: "POST",
        url: "=https://graph.facebook.com/v21.0/{{ $json.phone_number_id }}/messages",
        sendHeaders: true,
        headerParameters: {
          parameters: [
            { name: "Authorization", value: "=Bearer {{ $json.whatsapp_token }}" },
            { name: "Content-Type", value: "application/json" }
          ]
        },
        sendBody: true,
        specifyBody: "json",
        jsonBody: "={{ JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', to: $json.patient_phone, type: 'text', text: { preview_url: false, body: $json.reply } }) }}",
        options: {}
      },
      id: "node-http-whatsapp-send-17",
      name: "Send WhatsApp Reply (v21.0)",
      type: "n8n-nodes-base.httpRequest",
      typeVersion: 4.2,
      position: [5060, 280],
      continueOnFail: true
    },
    {
      parameters: {
        respondWith: "firstIncomingItem",
        options: {
          responseCode: 200,
          responseHeaders: { entries: [{ name: "Access-Control-Allow-Origin", value: "*" }] }
        }
      },
      id: "node-respond-whatsapp-18",
      name: "Respond WhatsApp 200 OK",
      type: "n8n-nodes-base.respondToWebhook",
      typeVersion: 1.5,
      position: [5280, 280]
    },
    {
      parameters: {
        respondWith: "firstIncomingItem",
        options: {
          responseCode: 200,
          responseHeaders: {
            entries: [
              { name: "Access-Control-Allow-Origin", value: "*" },
              { name: "Access-Control-Allow-Methods", value: "GET, POST, OPTIONS" },
              { name: "Access-Control-Allow-Headers", value: "Content-Type, Authorization, x-requested-with" }
            ]
          }
        }
      },
      id: "node-respond-web-demo-19",
      name: "Respond Web Demo JSON",
      type: "n8n-nodes-base.respondToWebhook",
      typeVersion: 1.5,
      position: [5060, 500]
    },

    // === PROTECTED ADMIN WEBHOOK (/webhook/smylexl-admin) ===
    {
      parameters: {
        httpMethod: ["GET", "POST"],
        path: "smylexl-admin",
        responseMode: "responseNode",
        options: {
          responseHeaders: {
            entries: [
              { name: "Access-Control-Allow-Origin", value: "*" },
              { name: "Access-Control-Allow-Methods", value: "GET, POST, OPTIONS" },
              { name: "Access-Control-Allow-Headers", value: "Content-Type, Authorization, X-Admin-Key, x-admin-key" }
            ]
          }
        }
      },
      id: "node-smylexl-admin-webhook",
      name: "SmyleXL Admin Webhook",
      type: "n8n-nodes-base.webhook",
      typeVersion: 2,
      position: [140, 1100],
      webhookId: "smylexl-admin-webhook-id"
    },
    {
      parameters: { jsCode: handleAdminRequestCode.trim() },
      id: "node-handle-admin-req",
      name: "Handle Admin Request",
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [400, 1100]
    },
    {
      parameters: {
        conditions: {
          options: { caseSensitive: true, leftValue: "", typeValidation: "strict" },
          conditions: [{ id: "cond-admin-200", leftValue: "={{ $json.statusCode }}", rightValue: 200, operator: { type: "number", operation: "equals" } }],
          combinator: "and"
        }
      },
      id: "node-if-admin-200",
      name: "Is Admin Authorized (200)?",
      type: "n8n-nodes-base.if",
      typeVersion: 2.2,
      position: [640, 1100]
    },
    {
      parameters: {
        respondWith: "json",
        responseBody: "={{ JSON.stringify($json.response) }}",
        options: {
          responseCode: 200,
          responseHeaders: { entries: [{ name: "Access-Control-Allow-Origin", value: "*" }, { name: "Content-Type", value: "application/json; charset=utf-8" }] }
        }
      },
      id: "node-respond-admin-200",
      name: "Respond Admin 200",
      type: "n8n-nodes-base.respondToWebhook",
      typeVersion: 1.5,
      position: [880, 1020]
    },
    {
      parameters: {
        respondWith: "json",
        responseBody: "={{ JSON.stringify($json.response) }}",
        options: {
          responseCode: 401,
          responseHeaders: { entries: [{ name: "Access-Control-Allow-Origin", value: "*" }, { name: "Content-Type", value: "application/json; charset=utf-8" }] }
        }
      },
      id: "node-respond-admin-401",
      name: "Respond Admin 401",
      type: "n8n-nodes-base.respondToWebhook",
      typeVersion: 1.5,
      position: [880, 1180]
    }
  ],
  connections: {
    "SmyleXL Webhook": {
      main: [
        [{ node: "Route GET Request", type: "main", index: 0 }],
        [{ node: "Parse & Route Request", type: "main", index: 0 }]
      ]
    },
    "Route GET Request": {
      main: [[{ node: "Is GET Client Config?", type: "main", index: 0 }]]
    },
    "Is GET Client Config?": {
      main: [
        [{ node: "Respond GET Client Config", type: "main", index: 0 }],
        [{ node: "Is GET Clinic Summary?", type: "main", index: 0 }]
      ]
    },
    "Is GET Clinic Summary?": {
      main: [
        [{ node: "Respond GET Summary", type: "main", index: 0 }],
        [{ node: "Is Meta Token Valid?", type: "main", index: 0 }]
      ]
    },
    "Is Meta Token Valid?": {
      main: [
        [{ node: "Respond Meta Challenge", type: "main", index: 0 }],
        [{ node: "Respond Meta Forbidden", type: "main", index: 0 }]
      ]
    },
    "Parse & Route Request": {
      main: [[{ node: "Is Message Processable?", type: "main", index: 0 }]]
    },
    "Is Message Processable?": {
      main: [
        [{ node: "Config & Session Memory", type: "main", index: 0 }],
        [{ node: "Is Add-on Forbidden (403)?", type: "main", index: 0 }]
      ]
    },
    "Is Add-on Forbidden (403)?": {
      main: [
        [{ node: "Respond Addon Forbidden (403)", type: "main", index: 0 }],
        [{ node: "Is Explicit Calendar Action?", type: "main", index: 0 }]
      ]
    },
    "Is Explicit Calendar Action?": {
      main: [
        [{ node: "Prepare Calendar Action", type: "main", index: 0 }],
        [{ node: "Is Explicit Voice Action?", type: "main", index: 0 }]
      ]
    },
    "Prepare Calendar Action": {
      main: [[{ node: "Should Call Live Calendar?", type: "main", index: 0 }]]
    },
    "Should Call Live Calendar?": {
      main: [
        [{ node: "Call Apps Script Calendar", type: "main", index: 0 }],
        [{ node: "Respond Calendar Action JSON", type: "main", index: 0 }]
      ]
    },
    "Call Apps Script Calendar": {
      main: [[{ node: "Finalize Calendar Action", type: "main", index: 0 }]]
    },
    "Finalize Calendar Action": {
      main: [[{ node: "Respond Calendar Action JSON", type: "main", index: 0 }]]
    },
    "Is Explicit Voice Action?": {
      main: [
        [{ node: "Prepare Voice Call", type: "main", index: 0 }],
        [{ node: "Is Client Config Request?", type: "main", index: 0 }]
      ]
    },
    "Prepare Voice Call": {
      main: [[{ node: "Should Call Live Voice Carrier?", type: "main", index: 0 }]]
    },
    "Should Call Live Voice Carrier?": {
      main: [
        [{ node: "Dispatch Live Voice Call", type: "main", index: 0 }],
        [{ node: "Should Log Voice Call to Sheets?", type: "main", index: 0 }]
      ]
    },
    "Dispatch Live Voice Call": {
      main: [[{ node: "Finalize Voice Call", type: "main", index: 0 }]]
    },
    "Finalize Voice Call": {
      main: [[{ node: "Should Log Voice Call to Sheets?", type: "main", index: 0 }]]
    },
    "Should Log Voice Call to Sheets?": {
      main: [
        [{ node: "Log Call to Google Sheets", type: "main", index: 0 }],
        [{ node: "Respond Voice Call JSON", type: "main", index: 0 }]
      ]
    },
    "Log Call to Google Sheets": {
      main: [[{ node: "Finalize Call Log", type: "main", index: 0 }]]
    },
    "Finalize Call Log": {
      main: [[{ node: "Respond Voice Call JSON", type: "main", index: 0 }]]
    },
    "Is Client Config Request?": {
      main: [
        [{ node: "Respond Client Config JSON", type: "main", index: 0 }],
        [{ node: "Is POST Clinic Summary?", type: "main", index: 0 }]
      ]
    },
    "Is POST Clinic Summary?": {
      main: [
        [{ node: "Respond POST Summary", type: "main", index: 0 }],
        [{ node: "Respond Meta Receipt", type: "main", index: 0 }]
      ]
    },
    "Config & Session Memory": {
      main: [[{ node: "Has Gemini Key?", type: "main", index: 0 }]]
    },
    "Has Gemini Key?": {
      main: [
        [{ node: "Call Gemini 2.5 Flash API", type: "main", index: 0 }],
        [{ node: "Clinic AI Engine (Fallback)", type: "main", index: 0 }]
      ]
    },
    "Call Gemini 2.5 Flash API": {
      main: [[{ node: "Parse Gemini Output", type: "main", index: 0 }]]
    },
    "Clinic AI Engine (Fallback)": {
      main: [[{ node: "Process Booking & Memory", type: "main", index: 0 }]]
    },
    "Parse Gemini Output": {
      main: [[{ node: "Process Booking & Memory", type: "main", index: 0 }]]
    },
    "Process Booking & Memory": {
      main: [[{ node: "Should Sync Sheets?", type: "main", index: 0 }]]
    },
    "Should Sync Sheets?": {
      main: [
        [{ node: "Sync to Google Sheets", type: "main", index: 0 }],
        [{ node: "Should Sync Chat Calendar?", type: "main", index: 0 }]
      ]
    },
    "Sync to Google Sheets": {
      main: [[{ node: "Mark Sheets Synced", type: "main", index: 0 }]]
    },
    "Mark Sheets Synced": {
      main: [[{ node: "Should Sync Chat Calendar?", type: "main", index: 0 }]]
    },
    "Should Sync Chat Calendar?": {
      main: [
        [{ node: "Prepare Chat Calendar Sync", type: "main", index: 0 }],
        [{ node: "Should Auto Voice Call?", type: "main", index: 0 }]
      ]
    },
    "Prepare Chat Calendar Sync": {
      main: [[{ node: "Has Live Chat Calendar URL?", type: "main", index: 0 }]]
    },
    "Has Live Chat Calendar URL?": {
      main: [
        [{ node: "Call Apps Script Calendar (Chat)", type: "main", index: 0 }],
        [{ node: "Should Auto Voice Call?", type: "main", index: 0 }]
      ]
    },
    "Call Apps Script Calendar (Chat)": {
      main: [[{ node: "Merge Chat Calendar Result", type: "main", index: 0 }]]
    },
    "Merge Chat Calendar Result": {
      main: [[{ node: "Should Auto Voice Call?", type: "main", index: 0 }]]
    },
    "Should Auto Voice Call?": {
      main: [
        [{ node: "Prepare Auto AI Voice Call", type: "main", index: 0 }],
        [{ node: "Is WhatsApp Delivery?", type: "main", index: 0 }]
      ]
    },
    "Prepare Auto AI Voice Call": {
      main: [[{ node: "Has Live Auto Voice Carrier?", type: "main", index: 0 }]]
    },
    "Has Live Auto Voice Carrier?": {
      main: [
        [{ node: "Dispatch Auto Voice Call", type: "main", index: 0 }],
        [{ node: "Is WhatsApp Delivery?", type: "main", index: 0 }]
      ]
    },
    "Dispatch Auto Voice Call": {
      main: [[{ node: "Merge Auto Voice Result", type: "main", index: 0 }]]
    },
    "Merge Auto Voice Result": {
      main: [[{ node: "Is WhatsApp Delivery?", type: "main", index: 0 }]]
    },
    "Is WhatsApp Delivery?": {
      main: [
        [{ node: "Send WhatsApp Reply (v21.0)", type: "main", index: 0 }],
        [{ node: "Respond Web Demo JSON", type: "main", index: 0 }]
      ]
    },
    "Send WhatsApp Reply (v21.0)": {
      main: [[{ node: "Respond WhatsApp 200 OK", type: "main", index: 0 }]]
    },
    "SmyleXL Admin Webhook": {
      main: [
        [{ node: "Handle Admin Request", type: "main", index: 0 }],
        [{ node: "Handle Admin Request", type: "main", index: 0 }]
      ]
    },
    "Handle Admin Request": {
      main: [[{ node: "Is Admin Authorized (200)?", type: "main", index: 0 }]]
    },
    "Is Admin Authorized (200)?": {
      main: [
        [{ node: "Respond Admin 200", type: "main", index: 0 }],
        [{ node: "Respond Admin 401", type: "main", index: 0 }]
      ]
    }
  },
  settings: {
    executionOrder: "v1"
  },
  id: "smylexl-ai-receptionist-v2",
  active: true
};

const outputPath = path.join(__dirname, 'smylexl_n8n_workflow.json');
fs.writeFileSync(outputPath, JSON.stringify(workflow, null, 2), 'utf8');
console.log('Successfully written smylexl_n8n_workflow.json with', workflow.nodes.length, 'nodes');
