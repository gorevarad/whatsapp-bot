const test = require('node:test');
const assert = require('node:assert/strict');
const { createWorkflowEngine, evalN8nExpr } = require('./workflow_runner');

test('evalN8nExpr evaluates template and single expressions', () => {
  assert.equal(evalN8nExpr('={{ $json.route }}', { route: 'process_message' }), 'process_message');
  assert.equal(evalN8nExpr('=Bearer {{ $json.token }}', { token: 'abc123' }), 'Bearer abc123');
  assert.equal(evalN8nExpr('plain string', {}), 'plain string');
});

test('workflow engine enforces Sunday closure and Marathi RCT lead capture', async () => {
  const engine = createWorkflowEngine(undefined, { allowLiveHttp: false });

  const sundayRes = await engine.handleWebhook('smylexl-sinhagad', {
    method: 'POST',
    body: {
      message: 'Where are you located on Sinhagad Road and can I get an appointment this Sunday?',
      sessionId: 'unit_sunday_1'
    }
  });
  assert.equal(sundayRes.status, 200);
  const sundayData = JSON.parse(sundayRes.body);
  assert.match(sundayData.reply, /closed on sundays/i);

  const marathiRes = await engine.handleWebhook('smylexl-sinhagad', {
    method: 'POST',
    body: {
      message: 'माझ्या दाढेत खूप दुखत आहे, रूट कॅनल (RCT) करायचं आहे. माझं नाव अमोल शिंदे, उद्या संध्याकाळी ६ वाजता चालेल का?',
      sessionId: 'unit_marathi_1'
    }
  });
  assert.equal(marathiRes.status, 200);
  const marathiData = JSON.parse(marathiRes.body);
  assert.equal(marathiData.booking_captured, true);
  assert.equal(marathiData.urgency, 'urgent');
  assert.equal(marathiData.treatment_needed, 'Root Canal (RCT)');
  assert.ok(marathiData.patient_name.includes('अमोल शिंदे'));
});

test('workflow engine handles reschedule, cancel, summary, and admin auth', async () => {
  const engine = createWorkflowEngine(undefined, { allowLiveHttp: false });
  const sessionId = 'unit_lifecycle_1';

  const bookRes = await engine.handleWebhook('smylexl-sinhagad', {
    method: 'POST',
    body: {
      message: 'Mera naam Priya Sharma hai, phone 9822012345. Mujhe wisdom tooth extraction ke liye Friday 11am ka appointment chahiye.',
      sessionId
    }
  });
  const bookData = JSON.parse(bookRes.body);
  assert.equal(bookData.booking_captured, true);
  assert.equal(bookData.booking_status, 'New Lead');

  const reschRes = await engine.handleWebhook('smylexl-sinhagad', {
    method: 'POST',
    body: {
      message: 'Hi, my name is Priya Sharma, phone 9822012345. I need to reschedule my appointment to Saturday 4pm.',
      sessionId
    }
  });
  const reschData = JSON.parse(reschRes.body);
  assert.equal(reschData.booking_status, 'Rescheduled');
  assert.match(reschData.preferred_slot, /saturday 4pm/i);

  const cancelRes = await engine.handleWebhook('smylexl-sinhagad', {
    method: 'POST',
    body: {
      message: 'Hi, my name is Priya Sharma, phone 9822012345. Please cancel my appointment.',
      sessionId
    }
  });
  const cancelData = JSON.parse(cancelRes.body);
  assert.equal(cancelData.booking_status, 'Cancelled');

  const summaryRes = await engine.handleWebhook('smylexl-sinhagad', {
    method: 'POST',
    body: { action: 'clinic_summary' }
  });
  const summaryData = JSON.parse(summaryRes.body);
  assert.equal(summaryData.status, 'success');
  assert.equal(summaryData.cancelled, 1);

  const unauthAdmin = await engine.handleWebhook('smylexl-admin', {
    method: 'POST',
    body: { action: 'list_tenants' }
  });
  assert.equal(unauthAdmin.status, 401);

  const authAdmin = await engine.handleWebhook('smylexl-admin', {
    method: 'POST',
    headers: { 'x-admin-key': 'smylexl_admin_secret_2026' },
    body: { action: 'list_tenants' }
  });
  assert.equal(authAdmin.status, 200);
  const adminData = JSON.parse(authAdmin.body);
  assert.equal(adminData.status, 'success');
  assert.ok(adminData.tenants.length >= 1);
});
