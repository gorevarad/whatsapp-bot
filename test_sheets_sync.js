const assert = require('assert');
const http = require('http');

async function testSheetsSync() {
  console.log('Testing Google Apps Script Webhook (Stage 1 CRM Upsert + Stage 2 Calendar & Call_Logs)...');
  const rows = [];
  const callLogs = [];
  const calendarEvents = [];

  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      const payload = JSON.parse(body);

      if (payload.action === 'summary') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          status: 'success',
          total_today: rows.length,
          new_leads: rows.filter(r => r.booking_status === 'New Lead').length,
          rescheduled: rows.filter(r => r.booking_status === 'Rescheduled').length,
          cancelled: rows.filter(r => r.booking_status === 'Cancelled').length,
          urgent_count: rows.filter(r => r.urgency === 'urgent').length,
          recent_leads: rows
        }));
        return;
      }

      if (payload.action === 'log_call') {
        callLogs.push({
          ...payload,
          failure_reason: payload.failure_reason || ''
        });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          status: 'success',
          sheet: 'Call_Logs',
          row: callLogs.length + 1,
          call_id: payload.call_id,
          failure_reason: payload.failure_reason || ''
        }));
        return;
      }

      if (payload.action === 'calendar_book') {
        if ((payload.preferred_slot || '').toLowerCase().includes('sunday')) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            status: 'closed_sunday',
            available: false,
            suggested_slots: ['Monday 11:00 AM', 'Monday 5:00 PM']
          }));
          return;
        }
        const conflict = calendarEvents.find(ev => ev.preferred_slot === payload.preferred_slot && ev.status !== 'cancelled');
        if (conflict) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            status: 'conflict',
            available: false,
            suggested_slots: ['Monday 12:00 PM', 'Monday 5:00 PM']
          }));
          return;
        }
        const eventId = 'GCAL_' + (calendarEvents.length + 1);
        calendarEvents.push({ event_id: eventId, ...payload, status: 'booked' });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          status: 'booked',
          available: true,
          event_id: eventId
        }));
        return;
      }

      // Default: upsert_lead (match by normalized 10-digit phone to prevent duplicates)
      const normPhone = String(payload.patient_phone || '').replace(/\D/g, '').slice(-10);
      const idx = rows.findIndex(r => String(r.patient_phone || '').replace(/\D/g, '').slice(-10) === normPhone && normPhone.length === 10);
      if (idx >= 0) {
        rows[idx] = { ...rows[idx], ...payload };
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'success', mode: 'updated', row: idx + 2, booking_status: payload.booking_status || 'New Lead' }));
      } else {
        rows.push(payload);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'success', mode: 'appended', row: rows.length + 1, booking_status: payload.booking_status || 'New Lead' }));
      }
    });
  });

  await new Promise(resolve => server.listen(0, resolve));
  const port = server.address().port;
  const baseUrl = `http://localhost:${port}`;
  console.log(`Mock Google Apps Script Webhook listening on ${baseUrl}`);

  try {
    // 1. New Lead with Marathi & Quotes
    const newLead = {
      action: 'upsert_lead',
      session_id: 'sess_1',
      timestamp: new Date().toISOString(),
      patient_name: 'अमोल "बंडू" शिंदे',
      patient_phone: '9822012345',
      preferred_slot: 'उद्या संध्याकाळी ६ वाजता',
      treatment_needed: 'Root Canal (RCT)',
      urgency: 'urgent',
      channel: 'web',
      intent: 'book',
      booking_status: 'New Lead',
      callback_requested: true,
      ai_reply: 'धन्यवाद अमोल शिंदे!\nडॉ. गणेश कुलकर्णी यांच्याकडे तुमची अपॉइंटमेंट नोंदवून घेतली आहे.'
    };
    const r1 = await (await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newLead)
    })).json();
    assert.strictEqual(r1.status, 'success');
    assert.strictEqual(r1.mode, 'appended');
    console.log('1) New Lead appended:', r1);

    // 2. Duplicate prevention: repeat booking for same phone updates existing row
    const dupLead = { ...newLead, preferred_slot: 'Friday 6pm' };
    const rDup = await (await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dupLead)
    })).json();
    assert.strictEqual(rDup.mode, 'updated');
    assert.strictEqual(rDup.row, r1.row);
    console.log('2) Duplicate phone upsert prevented extra row:', rDup);

    // 3. Reschedule same phone -> updates existing row
    const reschLead = {
      ...newLead,
      preferred_slot: 'Saturday 5pm',
      intent: 'reschedule',
      booking_status: 'Rescheduled'
    };
    const r2 = await (await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(reschLead)
    })).json();
    assert.strictEqual(r2.status, 'success');
    assert.strictEqual(r2.mode, 'updated');
    assert.strictEqual(r2.row, r1.row);
    console.log('3) Reschedule updated existing row:', r2);

    // 4. Summary query
    const r3 = await (await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'summary' })
    })).json();
    assert.strictEqual(r3.status, 'success');
    assert.strictEqual(r3.total_today, 1);
    assert.strictEqual(r3.rescheduled, 1);
    console.log('4) Summary verified:', r3);

    // 5. Calendar booking & conflict detection
    const cal1 = await (await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'calendar_book',
        preferred_slot: 'Monday 11:00 AM',
        patient_name: 'Amol Shinde',
        patient_phone: '9822012345'
      })
    })).json();
    assert.strictEqual(cal1.status, 'booked');

    const calConflict = await (await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'calendar_book',
        preferred_slot: 'Monday 11:00 AM',
        patient_name: 'Second Patient',
        patient_phone: '9811112222'
      })
    })).json();
    assert.strictEqual(calConflict.status, 'conflict');
    console.log('5) Calendar booking & conflict prevention verified:', { booked: cal1.event_id, conflict: calConflict.status });

    // 6. Call_Logs recording with failure_reason support
    const callLogRes = await (await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'log_call',
        call_id: 'SIM_CALL_999',
        client_id: 'smylexl_sinhagad',
        patient_name: 'Amol Shinde',
        patient_phone: '+91 9822012345',
        call_type: 'urgent_callback',
        provider: 'simulator',
        mode: 'local_simulator',
        status: 'completed',
        duration_sec: 45,
        failure_reason: '',
        notes: 'Simulated AI callback'
      })
    })).json();
    assert.strictEqual(callLogRes.status, 'success');
    assert.strictEqual(callLogRes.sheet, 'Call_Logs');
    console.log('6) Call_Logs recording verified:', callLogRes);

    console.log('All Google Apps Script CRM, Calendar & Call_Logs tests passed!');
  } finally {
    server.close();
  }
}

testSheetsSync().catch(err => {
  console.error(err);
  process.exit(1);
});
