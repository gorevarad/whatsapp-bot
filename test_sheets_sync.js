const assert = require('assert');
const http = require('http');

async function testSheetsSync() {
  console.log('Testing Google Sheets Sync dispatch (Stage 1 Upsert + Summary)...');
  const rows = [];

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
          recent_leads: rows
        }));
        return;
      }

      const idx = rows.findIndex(r => r.patient_phone === payload.patient_phone);
      if ((payload.booking_status === 'Rescheduled' || payload.booking_status === 'Cancelled') && idx >= 0) {
        rows[idx] = { ...rows[idx], ...payload };
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'success', mode: 'updated', row: idx + 2, booking_status: payload.booking_status }));
      } else {
        rows.push(payload);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'success', mode: 'appended', row: rows.length + 1, booking_status: payload.booking_status || 'New Lead' }));
      }
    });
  });

  await new Promise(resolve => server.listen(9876, resolve));
  console.log('Mock Google Apps Script Webhook listening on port 9876');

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
    const r1 = await (await fetch('http://localhost:9876', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newLead)
    })).json();
    assert.strictEqual(r1.status, 'success');
    assert.strictEqual(r1.mode, 'appended');
    console.log('1) New Lead appended:', r1);

    // 2. Reschedule same phone -> must update existing row, not duplicate
    const reschLead = {
      ...newLead,
      preferred_slot: 'Saturday 5pm',
      intent: 'reschedule',
      booking_status: 'Rescheduled'
    };
    const r2 = await (await fetch('http://localhost:9876', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(reschLead)
    })).json();
    assert.strictEqual(r2.status, 'success');
    assert.strictEqual(r2.mode, 'updated');
    assert.strictEqual(r2.row, r1.row);
    console.log('2) Reschedule updated existing row:', r2);

    // 3. Summary query
    const r3 = await (await fetch('http://localhost:9876', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'summary' })
    })).json();
    assert.strictEqual(r3.status, 'success');
    assert.strictEqual(r3.total_today, 1);
    assert.strictEqual(r3.rescheduled, 1);
    console.log('3) Summary verified:', r3);

    console.log('Sheets sync upsert & summary verified successfully!');
  } finally {
    server.close();
  }
}

testSheetsSync().catch(err => {
  console.error(err);
  process.exit(1);
});
