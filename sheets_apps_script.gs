/**
 * SmyleXL Dental Clinic (Sinhagad Road, Pune)
 * AI Receptionist - Google Sheets Lead Logger, 2-Way Google Calendar & Call Logs (Stage 2)
 *
 * Cost: ₹0 / month (Runs completely on free Google Apps Script)
 * Clinic: SmyleXL Dental Clinic, Sinhagad Road, Pune
 * Lead Dentist: Dr. Ganesh C. Kulkarni & Team
 *
 * SETUP INSTRUCTIONS:
 * 1. Open Google Sheets (https://sheets.new) and name it "SmyleXL Dental Leads - Sinhagad Road".
 * 2. Extensions > Apps Script > paste this entire file > Save (Ctrl+S).
 * 3. Deploy > New deployment > Web app > Execute as: "Me", Who has access: "Anyone".
 * 4. Authorize Sheets + Google Calendar permissions when prompted.
 * 5. Copy the Web app URL (/exec) and paste it into n8n Config or admin.html!
 */

const HEADERS = [
  'Timestamp (IST)',
  'Patient Name',
  'Phone Number',
  'Preferred Slot',
  'Treatment Needed',
  'Urgency Level',
  'Channel',
  'AI Notes / Summary',
  'Status',
  'Calendar Event ID',
  'Calendar Link'
];

const CALL_LOG_HEADERS = [
  'Timestamp (IST)',
  'Client ID',
  'Patient Name',
  'Phone Number',
  'Call Type',
  'Provider',
  'Status',
  'Duration (s)',
  'Notes / Failure Reason'
];

function getOrCreateLeadsSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName('Leads');
  if (!sheet) {
    sheet = ss.getSheets()[0];
    sheet.setName('Leads');
  }

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    const headerRange = sheet.getRange(1, 1, 1, HEADERS.length);
    headerRange.setFontWeight('bold');
    headerRange.setBackground('#005c4b');
    headerRange.setFontColor('#ffffff');
    headerRange.setHorizontalAlignment('center');
    sheet.setFrozenRows(1);
  } else if (sheet.getLastColumn() < HEADERS.length) {
    // Upgrade existing Stage 1 sheet header columns safely
    for (let c = sheet.getLastColumn() + 1; c <= HEADERS.length; c++) {
      const cell = sheet.getRange(1, c);
      cell.setValue(HEADERS[c - 1]);
      cell.setFontWeight('bold');
      cell.setBackground('#005c4b');
      cell.setFontColor('#ffffff');
      cell.setHorizontalAlignment('center');
    }
  }
  return sheet;
}

function getOrCreateCallLogsSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName('Call_Logs');
  if (!sheet) {
    sheet = ss.insertSheet('Call_Logs');
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(CALL_LOG_HEADERS);
    const headerRange = sheet.getRange(1, 1, 1, CALL_LOG_HEADERS.length);
    headerRange.setFontWeight('bold');
    headerRange.setBackground('#1e293b');
    headerRange.setFontColor('#ffffff');
    headerRange.setHorizontalAlignment('center');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function normalizePhoneDigits(phoneVal) {
  const digits = String(phoneVal || '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

function styleUrgencyCell(cell, urgency) {
  if (String(urgency).toUpperCase().includes('URGENT')) {
    cell.setBackground('#fde8e8');
    cell.setFontColor('#9b1c1c');
    cell.setFontWeight('bold');
  } else {
    cell.setBackground('#def7ec');
    cell.setFontColor('#03543f');
    cell.setFontWeight('normal');
  }
}

function styleStatusCell(cell, status) {
  const s = String(status || 'New Lead');
  if (s === 'Rescheduled') {
    cell.setBackground('#fef3c7');
    cell.setFontColor('#92400e');
    cell.setFontWeight('bold');
  } else if (s === 'Cancelled') {
    cell.setBackground('#fee2e2');
    cell.setFontColor('#991b1b');
    cell.setFontWeight('bold');
  } else {
    cell.setBackground('#def7ec');
    cell.setFontColor('#03543f');
    cell.setFontWeight('bold');
  }
}

function findMatchingLeadRow(sheet, patientPhone, patientName) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return -1;
  const normPhone = normalizePhoneDigits(patientPhone);
  const normName = String(patientName || '').trim().toLowerCase();
  const values = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
  for (let i = values.length - 1; i >= 0; i--) {
    const rowPhone = normalizePhoneDigits(values[i][2]);
    const rowName = String(values[i][1] || '').trim().toLowerCase();
    const phoneMatch = normPhone.length === 10 && rowPhone === normPhone;
    const nameMatch = normName && normName !== 'anonymous / walk-in' && rowName === normName;
    if (phoneMatch || nameMatch) {
      return i + 2;
    }
  }
  return -1;
}

/**
 * Parses natural slot strings (e.g., "2026-12-08T16:00", "tomorrow 5pm", "Saturday 4pm", "Friday 11am")
 * into an IST Date object. Defaults to next working day 11:00 AM IST if unparseable.
 */
function parseSlotToDate(slotText, isoOverride) {
  if (isoOverride) {
    const dt = new Date(isoOverride);
    if (!isNaN(dt.getTime())) return dt;
  }

  const now = new Date();
  const text = String(slotText || '').toLowerCase();

  // Check ISO date YYYY-MM-DD
  const isoMatch = text.match(/(\d{4}-\d{2}-\d{2})(?:[t\s](\d{1,2}):(\d{2}))?/);
  if (isoMatch) {
    const parts = isoMatch[1].split('-').map(Number);
    const hr = isoMatch[2] ? Number(isoMatch[2]) : 11;
    const mn = isoMatch[3] ? Number(isoMatch[3]) : 0;
    return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], hr - 5, mn - 30, 0));
  }

  // Convert current time to IST components
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const istNow = new Date(now.getTime() + istOffsetMs);
  const target = new Date(istNow.getTime());

  if (text.includes('tomorrow') || text.includes('kal') || text.includes('उद्या')) {
    target.setUTCDate(target.getUTCDate() + 1);
  } else if (text.includes('परवा') || text.includes('parso')) {
    target.setUTCDate(target.getUTCDate() + 2);
  } else {
    const dayMap = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
    for (const key in dayMap) {
      if (text.indexOf(key) !== -1) {
        const desired = dayMap[key];
        const curr = target.getUTCDay();
        let diff = (desired - curr + 7) % 7;
        if (diff === 0) diff = 7;
        target.setUTCDate(target.getUTCDate() + diff);
        break;
      }
    }
  }

  // Extract hour/minute
  let hour = 11;
  let minute = 0;
  const timeMatch = text.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm|वाजता|baje)?/);
  if (timeMatch) {
    hour = parseInt(timeMatch[1], 10);
    minute = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
    const mer = timeMatch[3] || '';
    if (mer === 'pm' && hour < 12) hour += 12;
    else if (mer === 'am' && hour === 12) hour = 0;
    else if ((text.includes('संध्याकाळी') || text.includes('evening') || text.includes('shaam')) && hour < 12) hour += 12;
  } else if (text.includes('evening') || text.includes('संध्याकाळी') || text.includes('shaam')) {
    hour = 17;
  } else if (text.includes('afternoon') || text.includes('दुपारी')) {
    hour = 14;
  } else if (text.includes('morning') || text.includes('सकाळी') || text.includes('subah')) {
    hour = 10;
  }

  // Build UTC instant corresponding to IST target date/time
  return new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), target.getUTCDate(), hour - 5, minute - 30, 0));
}

function getClinicCalendar(calendarId) {
  if (calendarId && calendarId !== 'primary') {
    const cal = CalendarApp.getCalendarById(calendarId);
    if (cal) return cal;
  }
  return CalendarApp.getDefaultCalendar();
}

function checkCalendarAvailability(cal, slotStart) {
  const istTime = new Date(slotStart.getTime() + 5.5 * 60 * 60 * 1000);
  const dayOfWeek = istTime.getUTCDay(); // 0 = Sunday
  const hourIst = istTime.getUTCHours() + istTime.getUTCMinutes() / 60;

  if (dayOfWeek === 0) {
    return {
      status: 'success',
      available: false,
      reason: 'SmyleXL Dental Clinic is strictly closed on Sundays.',
      conflicts: [],
      suggested_slots: ['Monday 10:30 AM IST', 'Monday 4:00 PM IST', 'Tuesday 11:00 AM IST']
    };
  }
  if (hourIst < 10 || hourIst >= 21) {
    return {
      status: 'success',
      available: false,
      reason: 'Requested time is outside clinic hours (Mon-Sat 10:00 AM - 9:00 PM IST).',
      conflicts: [],
      suggested_slots: ['10:30 AM IST', '12:00 PM IST', '5:00 PM IST']
    };
  }

  const slotEnd = new Date(slotStart.getTime() + 30 * 60 * 1000);
  const events = cal.getEvents(slotStart, slotEnd);
  const conflicts = events.map(ev => ({
    id: ev.getId(),
    title: ev.getTitle(),
    start: ev.getStartTime().toISOString(),
    end: ev.getEndTime().toISOString()
  }));

  const suggested = [];
  if (conflicts.length > 0) {
    for (let step = 1; step <= 6 && suggested.length < 3; step++) {
      const candidateStart = new Date(slotStart.getTime() + step * 30 * 60 * 1000);
      const candidateEnd = new Date(candidateStart.getTime() + 30 * 60 * 1000);
      const candIst = new Date(candidateStart.getTime() + 5.5 * 60 * 60 * 1000);
      if (candIst.getUTCDay() !== 0 && candIst.getUTCHours() >= 10 && candIst.getUTCHours() < 21) {
        if (cal.getEvents(candidateStart, candidateEnd).length === 0) {
          suggested.push(Utilities.formatDate(candidateStart, 'Asia/Kolkata', 'EEE dd MMM, hh:mm a') + ' IST');
        }
      }
    }
  }

  return {
    status: 'success',
    available: conflicts.length === 0,
    slot_start: slotStart.toISOString(),
    slot_end: slotEnd.toISOString(),
    slot_ist: Utilities.formatDate(slotStart, 'Asia/Kolkata', 'EEE dd MMM yyyy, hh:mm a') + ' IST',
    conflicts: conflicts,
    suggested_slots: suggested
  };
}

function handleCalendarAction(action, payload, sheet) {
  if (payload.calendar_enabled !== true) {
    return {
      status: 'error',
      code: 'ADDON_DISABLED',
      message: 'Google Calendar add-on is not enabled for this request.'
    };
  }

  const cal = getClinicCalendar(payload.calendar_id || 'primary');
  const slotStart = parseSlotToDate(payload.preferred_slot || payload.slot, payload.slot_iso);

  if (action === 'calendar_check') {
    return checkCalendarAvailability(cal, slotStart);
  }

  const patientName = payload.patient_name || 'Patient';
  const patientPhone = payload.patient_phone || 'Not Provided';
  const treatment = payload.treatment_needed || 'Dental Consultation';
  const urgency = (payload.urgency || 'normal').toUpperCase();
  const channel = payload.channel || 'web';

  if (action === 'calendar_book') {
    const check = checkCalendarAvailability(cal, slotStart);
    if (!check.available) {
      return {
        status: 'conflict',
        available: false,
        reason: check.reason || 'Slot already booked on clinic calendar',
        conflicts: check.conflicts,
        suggested_slots: check.suggested_slots
      };
    }

    const slotEnd = new Date(slotStart.getTime() + 30 * 60 * 1000);
    const title = '[SmyleXL] ' + patientName + ' - ' + treatment;
    const desc = [
      'Clinic: SmyleXL Dental Clinic – Sinhagad Road, Pune',
      'Address: Shop 207, Mango Nest Commercial Complex, Pune 411068',
      'Patient: ' + patientName,
      'Phone: ' + patientPhone,
      'Treatment: ' + treatment,
      'Urgency: ' + urgency,
      'Channel: ' + channel
    ].join('\n');

    const ev = cal.createEvent(title, slotStart, slotEnd, {
      location: 'SmyleXL Dental Clinic, Shop 207, Mango Nest Complex, Sinhagad Road, Pune 411068',
      description: desc
    });

    const eventId = ev.getId();
    const calLink = 'https://calendar.google.com/calendar/u/0/r/day/' +
      Utilities.formatDate(slotStart, 'Asia/Kolkata', 'yyyy/MM/dd');

    // Write Event ID & Link back into Leads sheet if matching row exists
    const rowNum = findMatchingLeadRow(sheet, patientPhone, patientName);
    if (rowNum > 1) {
      sheet.getRange(rowNum, 10).setValue(eventId);
      sheet.getRange(rowNum, 11).setValue(calLink);
    }

    return {
      status: 'success',
      calendar_status: 'booked',
      available: true,
      calendar_event_id: eventId,
      calendar_link: calLink,
      slot_ist: Utilities.formatDate(slotStart, 'Asia/Kolkata', 'EEE dd MMM yyyy, hh:mm a') + ' IST'
    };
  }

  if (action === 'calendar_reschedule') {
    let eventId = payload.calendar_event_id || '';
    const rowNum = findMatchingLeadRow(sheet, patientPhone, patientName);
    if (!eventId && rowNum > 1) {
      eventId = String(sheet.getRange(rowNum, 10).getValue() || '');
    }

    const check = checkCalendarAvailability(cal, slotStart);
    if (!check.available) {
      return {
        status: 'conflict',
        available: false,
        reason: check.reason || 'New slot has a calendar conflict',
        conflicts: check.conflicts,
        suggested_slots: check.suggested_slots
      };
    }

    const slotEnd = new Date(slotStart.getTime() + 30 * 60 * 1000);
    let ev = eventId ? cal.getEventById(eventId) : null;
    if (ev) {
      ev.setTime(slotStart, slotEnd);
    } else {
      ev = cal.createEvent('[SmyleXL - Rescheduled] ' + patientName + ' - ' + treatment, slotStart, slotEnd, {
        location: 'SmyleXL Dental Clinic, Sinhagad Road, Pune'
      });
      eventId = ev.getId();
    }

    const calLink = 'https://calendar.google.com/calendar/u/0/r/day/' +
      Utilities.formatDate(slotStart, 'Asia/Kolkata', 'yyyy/MM/dd');
    if (rowNum > 1) {
      sheet.getRange(rowNum, 10).setValue(eventId);
      sheet.getRange(rowNum, 11).setValue(calLink);
    }

    return {
      status: 'success',
      calendar_status: 'rescheduled',
      calendar_event_id: eventId,
      calendar_link: calLink,
      slot_ist: Utilities.formatDate(slotStart, 'Asia/Kolkata', 'EEE dd MMM yyyy, hh:mm a') + ' IST'
    };
  }

  if (action === 'calendar_cancel') {
    let eventId = payload.calendar_event_id || '';
    const rowNum = findMatchingLeadRow(sheet, patientPhone, patientName);
    if (!eventId && rowNum > 1) {
      eventId = String(sheet.getRange(rowNum, 10).getValue() || '');
    }

    if (eventId) {
      const ev = cal.getEventById(eventId);
      if (ev) ev.deleteEvent();
    }
    if (rowNum > 1) {
      sheet.getRange(rowNum, 10).setValue('CANCELLED');
    }

    return {
      status: 'success',
      calendar_status: 'cancelled',
      calendar_event_id: eventId || ''
    };
  }

  return { status: 'error', message: 'Unknown calendar action: ' + action };
}

function buildDailySummary(sheet) {
  const todayIst = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd');
  const lastRow = sheet.getLastRow();
  let totalToday = 0;
  let newLeads = 0;
  let rescheduled = 0;
  let cancelled = 0;
  let urgentCount = 0;
  const recentLeads = [];

  if (lastRow > 1) {
    const values = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
    for (let i = 0; i < values.length; i++) {
      const row = values[i];
      const tsStr = String(row[0] || '');
      const urgencyStr = String(row[5] || '').toUpperCase();
      const statusStr = String(row[8] || 'New Lead');

      if (tsStr.indexOf(todayIst) === 0) {
        totalToday++;
        if (statusStr === 'Rescheduled') rescheduled++;
        else if (statusStr === 'Cancelled') cancelled++;
        else newLeads++;
        if (urgencyStr.includes('URGENT')) urgentCount++;
      }
    }

    const startIdx = Math.max(0, values.length - 10);
    for (let j = values.length - 1; j >= startIdx; j--) {
      const r = values[j];
      recentLeads.push({
        timestamp: r[0],
        patient_name: r[1],
        patient_phone: r[2],
        preferred_slot: r[3],
        treatment_needed: r[4],
        urgency: r[5],
        channel: r[6],
        booking_status: r[8] || 'New Lead',
        calendar_event_id: r[9] || ''
      });
    }
  }

  return {
    status: 'success',
    clinic: 'SmyleXL Dental Clinic – Sinhagad Road, Pune',
    date_ist: todayIst,
    total_today: totalToday,
    total_all_time: Math.max(0, lastRow - 1),
    new_leads: newLeads,
    rescheduled: rescheduled,
    cancelled: cancelled,
    urgent_count: urgentCount,
    recent_leads: recentLeads
  };
}

/**
 * Handles incoming POST requests from n8n HTTP Request node
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.tryLock(10000);

  try {
    let payload = {};
    if (e && e.postData && e.postData.contents) {
      try {
        payload = JSON.parse(e.postData.contents);
      } catch (err) {
        payload = e.parameter || {};
      }
    } else if (e && e.parameter) {
      payload = e.parameter;
    }

    const action = String(payload.action || 'upsert_lead').toLowerCase();
    const sheet = getOrCreateLeadsSheet();

    // Optional shared secret verification (if configured in Script Properties)
    const expectedSecret = PropertiesService.getScriptProperties().getProperty('APPS_SCRIPT_SECRET');
    if (expectedSecret && payload.apps_script_secret !== expectedSecret) {
      return ContentService
        .createTextOutput(JSON.stringify({ status: 'error', message: 'Unauthorized Apps Script secret' }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // 1. Daily Summary
    if (action === 'summary' || action === 'clinic_summary') {
      return ContentService
        .createTextOutput(JSON.stringify(buildDailySummary(sheet)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // 2. 2-Way Google Calendar Actions (Admin-Gated Add-on 1)
    if (action === 'calendar_check' || action === 'calendar_book' || action === 'calendar_reschedule' || action === 'calendar_cancel') {
      const calResult = handleCalendarAction(action, payload, sheet);
      return ContentService
        .createTextOutput(JSON.stringify(calResult))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // 3. Voice Call Logging into Call_Logs Tab (Admin-Gated Add-on 2)
    if (action === 'log_call') {
      const callSheet = getOrCreateCallLogsSheet();
      const istTime = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd HH:mm:ss') + ' IST';
      const noteOrFailure = [payload.notes || '', payload.failure_reason ? ('Failure: ' + payload.failure_reason) : '']
        .filter(Boolean)
        .join(' | ');
      callSheet.appendRow([
        istTime,
        payload.client_id || 'smylexl_sinhagad',
        payload.patient_name || 'Patient',
        payload.patient_phone || 'Not Provided',
        payload.call_type || 'outbound_click_to_call',
        payload.provider || 'simulator',
        payload.call_status || 'initiated',
        payload.duration_sec || 0,
        noteOrFailure
      ]);
      const callRow = callSheet.getLastRow();
      return ContentService
        .createTextOutput(JSON.stringify({
          status: 'success',
          sheet: 'Call_Logs',
          row: callRow,
          message: 'Voice call logged to Call_Logs tab'
        }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // 4. Lead Upsert / Update (Stage 1 Base Flow with Duplicate Prevention)
    const now = new Date();
    const istTime = Utilities.formatDate(now, 'Asia/Kolkata', 'yyyy-MM-dd HH:mm:ss') + ' IST';
    const patientName = payload.patient_name || payload.patientName || 'Anonymous / Walk-in';
    const patientPhone = payload.patient_phone || payload.patientPhone || payload.phone || 'Not Provided';
    const preferredSlot = payload.preferred_slot || payload.preferredSlot || payload.slot || 'Flexible / Callback needed';
    const treatmentNeeded = payload.treatment_needed || payload.treatmentNeeded || payload.treatment || 'Consultation / Checkup';
    const urgency = (payload.urgency || 'normal').toUpperCase();
    const channel = payload.channel || 'Web Demo';
    const aiNotes = payload.ai_reply || payload.reply || payload.notes || '';
    const intent = String(payload.intent || '').toLowerCase();

    let bookingStatus = payload.booking_status || 'New Lead';
    if (intent === 'reschedule') bookingStatus = 'Rescheduled';
    else if (intent === 'cancel') bookingStatus = 'Cancelled';

    // Always check for existing row by normalized 10-digit phone or name to prevent duplicate rows
    const matchedRowNum = findMatchingLeadRow(sheet, patientPhone, patientName);

    let targetRowNum = -1;
    let operationMode = 'appended';

    if (matchedRowNum > 1) {
      targetRowNum = matchedRowNum;
      operationMode = 'updated';
      sheet.getRange(targetRowNum, 1).setValue(istTime);
      if (patientName && patientName !== 'Anonymous / Walk-in') sheet.getRange(targetRowNum, 2).setValue(patientName);
      if (patientPhone && patientPhone !== 'Not Provided') sheet.getRange(targetRowNum, 3).setValue(patientPhone);
      if (preferredSlot && preferredSlot !== 'Flexible / Callback needed') sheet.getRange(targetRowNum, 4).setValue(preferredSlot);
      if (treatmentNeeded && treatmentNeeded !== 'Consultation / Checkup') sheet.getRange(targetRowNum, 5).setValue(treatmentNeeded);
      sheet.getRange(targetRowNum, 6).setValue(urgency);
      sheet.getRange(targetRowNum, 7).setValue(channel);
      sheet.getRange(targetRowNum, 8).setValue(aiNotes);
      sheet.getRange(targetRowNum, 9).setValue(bookingStatus);
      if (payload.calendar_event_id) sheet.getRange(targetRowNum, 10).setValue(payload.calendar_event_id);
      if (payload.calendar_link) sheet.getRange(targetRowNum, 11).setValue(payload.calendar_link);
    } else {
      const rowData = [
        istTime,
        patientName,
        patientPhone,
        preferredSlot,
        treatmentNeeded,
        urgency,
        channel,
        aiNotes,
        bookingStatus,
        payload.calendar_event_id || '',
        payload.calendar_link || ''
      ];
      sheet.appendRow(rowData);
      targetRowNum = sheet.getLastRow();
    }

    styleUrgencyCell(sheet.getRange(targetRowNum, 6), urgency);
    styleStatusCell(sheet.getRange(targetRowNum, 9), bookingStatus);

    if (targetRowNum < 100) {
      for (let i = 1; i <= HEADERS.length; i++) {
        sheet.autoResizeColumn(i);
      }
    }

    return ContentService
      .createTextOutput(JSON.stringify({
        status: 'success',
        mode: operationMode,
        message: operationMode === 'updated'
          ? 'Existing booking row updated (' + bookingStatus + ')'
          : 'Booking logged successfully to SmyleXL Dental Google Sheet',
        row: targetRowNum,
        patient_name: patientName,
        phone: patientPhone,
        slot: preferredSlot,
        urgency: urgency,
        booking_status: bookingStatus
      }))
      .setMimeType(ContentService.MimeType.JSON);

  } catch (error) {
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'error', message: error.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Handles GET requests (Verification / Health Check / Daily Summary)
 */
function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) ? String(e.parameter.action).toLowerCase() : '';
  if (action === 'summary' || action === 'clinic_summary') {
    const sheet = getOrCreateLeadsSheet();
    return ContentService
      .createTextOutput(JSON.stringify(buildDailySummary(sheet), null, 2))
      .setMimeType(ContentService.MimeType.JSON);
  }

  return ContentService
    .createTextOutput(JSON.stringify({
      status: 'active',
      service: 'SmyleXL Dental Clinic Lead, Calendar & Call Logger',
      clinic: 'SmyleXL Dental Clinic, Sinhagad Road, Pune',
      lead_dentist: 'Dr. Ganesh C. Kulkarni',
      hours: 'Mon-Sat 10:00 AM - 9:00 PM (Sunday Closed)',
      phone: '+91 89564 05830',
      supported_actions: ['upsert_lead', 'summary', 'calendar_check', 'calendar_book', 'calendar_reschedule', 'calendar_cancel', 'log_call']
    }, null, 2))
    .setMimeType(ContentService.MimeType.JSON);
}
