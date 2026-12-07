const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');

const BASE_URL = process.env.N8N_WEBHOOK_URL || 'http://localhost:5678/webhook/smylexl-sinhagad';
const USE_SIM = process.argv.includes('--sim');

function evalN8nJsonBodyExpr(expr, $json) {
  const clean = expr.startsWith('=') ? expr.slice(1) : expr;
  const inner = clean.replace(/^\{\{\s*/, '').replace(/\s*\}\}$/, '');
  const fn = new Function('$json', `return (${inner});`);
  return fn($json);
}

function runN8nCodeNode(jsCode, { $inputJson, upstreamMap = {}, staticData = { sessions: {}, leads: [] } }) {
  const $input = {
    first: () => ({ json: $inputJson })
  };
  const $ = (nodeName) => ({
    first: () => ({ json: upstreamMap[nodeName] || {} })
  });
  const $getWorkflowStaticData = () => staticData;
  const fn = new Function('$input', '$', '$getWorkflowStaticData', jsCode);
  return fn($input, $, $getWorkflowStaticData);
}

function evalN8nExpr(expr, $json) {
  if (typeof expr !== 'string' || !expr.startsWith('=')) return expr;
  const tpl = expr.slice(1);
  if (tpl.startsWith('{{') && tpl.endsWith('}}') && tpl.indexOf('{{', 2) === -1) {
    const inner = tpl.slice(2, -2).trim();
    const fn = new Function('$json', `return (${inner});`);
    return fn($json);
  }
  return tpl.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, code) => {
    const fn = new Function('$json', `return (${code});`);
    const v = fn($json);
    return v === undefined || v === null ? '' : String(v);
  });
}

function createWorkflowSimServer(workflowPath) {
  const wf = JSON.parse(fs.readFileSync(workflowPath, 'utf8'));
  const nodeMap = new Map(wf.nodes.map(n => [n.name, n]));
  const staticData = { sessions: {}, leads: [] };

  async function executeGraph(startNodeName, initialItem) {
    const executedOutputs = {};
    let queue = [{ nodeName: startNodeName, item: initialItem }];
    let httpResponse = null;

    while (queue.length > 0) {
      const { nodeName, item } = queue.shift();
      const node = nodeMap.get(nodeName);
      if (!node) throw new Error(`Missing node: ${nodeName}`);

      let outBranch = 0;
      let nextItem = item;

      if (node.type === 'n8n-nodes-base.code') {
        const $input = { first: () => ({ json: item }) };
        const $ = (name) => ({ first: () => ({ json: executedOutputs[name] || {} }) });
        const $getWorkflowStaticData = () => staticData;
        const fn = new Function('$input', '$', '$getWorkflowStaticData', node.parameters.jsCode);
        const res = fn($input, $, $getWorkflowStaticData);
        nextItem = res[0].json;
      } else if (node.type === 'n8n-nodes-base.if') {
        const cond = node.parameters.conditions.conditions[0];
        const left = evalN8nExpr(cond.leftValue, item);
        const right = cond.rightValue;
        const matched = left === right;
        outBranch = matched ? 0 : 1;
      } else if (node.type === 'n8n-nodes-base.respondToWebhook') {
        const code = node.parameters.options?.responseCode || 200;
        const rw = node.parameters.respondWith;
        let bodyText = '';
        let contentType = 'application/json';
        if (rw === 'text') {
          bodyText = String(evalN8nExpr(node.parameters.responseBody, item));
          contentType = 'text/plain; charset=utf-8';
        } else if (rw === 'json') {
          const val = evalN8nExpr(node.parameters.responseBody, item);
          bodyText = typeof val === 'string' ? val : JSON.stringify(val);
        } else {
          bodyText = JSON.stringify(item);
        }
        httpResponse = { status: code, body: bodyText, contentType };
        break;
      } else if (node.type === 'n8n-nodes-base.httpRequest') {
        nextItem = { error: { message: 'Simulated offline HTTP node' } };
      }

      executedOutputs[nodeName] = nextItem;
      const conns = wf.connections[nodeName]?.main?.[outBranch] || [];
      for (const c of conns) {
        queue.push({ nodeName: c.node, item: nextItem });
      }
    }
    return httpResponse || { status: 200, body: '{}', contentType: 'application/json' };
  }

  return http.createServer(async (req, res) => {
    const urlObj = new URL(req.url, 'http://localhost');
    const query = Object.fromEntries(urlObj.searchParams.entries());
    let rawBody = '';
    req.on('data', c => rawBody += c);
    req.on('end', async () => {
      let body = {};
      if (rawBody) {
        try { body = JSON.parse(rawBody); } catch (e) { body = rawBody; }
      }
      const startBranch = req.method === 'GET' ? 0 : 1;
      const webhookNode = wf.nodes.find(n => n.type === 'n8n-nodes-base.webhook');
      const firstTarget = wf.connections[webhookNode.name].main[startBranch][0].node;
      try {
        const out = await executeGraph(firstTarget, { headers: req.headers, query, body });
        res.writeHead(out.status, { 'Content-Type': out.contentType, 'Access-Control-Allow-Origin': '*' });
        res.end(out.body);
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
  });
}

async function runTests() {
  let simServer = null;
  let targetUrl = BASE_URL;
  if (USE_SIM) {
    simServer = createWorkflowSimServer(path.join(__dirname, 'smylexl_n8n_workflow.json'));
    await new Promise(r => simServer.listen(0, r));
    const port = simServer.address().port;
    targetUrl = `http://localhost:${port}/webhook/smylexl-sinhagad`;
  }

  console.log('==================================================');
  console.log('RUNNING STAGE 1 VERIFICATION SUITE FOR SMYLEXL DENTAL');
  console.log('Target: ' + targetUrl + (USE_SIM ? ' (Workflow Graph HTTP Simulator)' : ''));
  console.log('==================================================\n');

  let passed = 0;
  let failed = 0;

  // Test 1: Meta Hub Challenge Verification (GET)
  try {
    process.stdout.write('TEST 1: Meta Hub Challenge Verification (GET 200)... ');
    const challengeVal = '987654321_challenge_code';
    const res = await fetch(`${targetUrl}?hub.mode=subscribe&hub.challenge=${challengeVal}&hub.verify_token=smylexl_sinhagad_token`);
    assert.strictEqual(res.status, 200, `Expected HTTP 200, got ${res.status}`);
    const text = await res.text();
    assert.ok(text.includes(challengeVal), `Response must contain challenge code, got: "${text}"`);
    console.log('PASSED (HTTP 200, Challenge verified)');
    passed++;
  } catch (err) {
    console.log('FAILED:', err.message);
    failed++;
  }

  // Test 2: Meta WhatsApp Status Receipt (Delivery/Read Receipts Ignored)
  try {
    process.stdout.write('TEST 2: Meta WhatsApp Status Receipt (POST)... ');
    const receiptPayload = {
      object: 'whatsapp_business_account',
      entry: [{
        id: '123456',
        changes: [{
          value: {
            messaging_product: 'whatsapp',
            metadata: { display_phone_number: '918956405830', phone_number_id: '112233' },
            statuses: [{ id: 'wamid.HBgL...', status: 'delivered', timestamp: '1711234567' }]
          },
          field: 'messages'
        }]
      }]
    };

    const res = await fetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(receiptPayload)
    });
    assert.strictEqual(res.status, 200, `Expected HTTP 200, got ${res.status}`);
    const data = await res.json();
    assert.strictEqual(data.status, 'receipt_acknowledged');
    console.log('PASSED (Status receipt ignored cleanly with 200 OK)');
    passed++;
  } catch (err) {
    console.log('FAILED:', err.message);
    failed++;
  }

  // Test 3: Location & Sunday Check
  try {
    process.stdout.write('TEST 3: Location & Sunday Closed Guardrail (Web Demo POST)... ');
    const res = await fetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'Where are you located on Sinhagad Road and can I get an appointment this Sunday?',
        sessionId: 'test_session_location'
      })
    });
    assert.strictEqual(res.status, 200, `Expected HTTP 200, got ${res.status}`);
    const data = await res.json();
    assert.ok(data.reply, 'Expected reply in JSON response');
    const replyLower = data.reply.toLowerCase();
    assert.ok(
      replyLower.includes('closed') || replyLower.includes('sunday') || replyLower.includes('ravivar') || replyLower.includes('बंद'),
      `Reply must catch Sunday closure. Got: "${data.reply}"`
    );
    assert.ok(
      replyLower.includes('monday') || replyLower.includes('mon') || replyLower.includes('working') || replyLower.includes('10:00') || replyLower.includes('सोमवार'),
      `Reply must suggest Mon-Sat hours. Got: "${data.reply}"`
    );
    console.log('PASSED');
    passed++;
  } catch (err) {
    console.log('FAILED:', err.message);
    failed++;
  }

  // Test 4: Marathi RCT Booking (Language + Specialist Routing + Name + Slot + Urgency)
  try {
    process.stdout.write('TEST 4: Marathi RCT Booking, Specialist Routing & Extraction... ');
    const res = await fetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'माझ्या दाढेत खूप दुखत आहे, रूट कॅनल (RCT) करायचं आहे. माझं नाव अमोल शिंदे, उद्या संध्याकाळी ६ वाजता चालेल का?',
        sessionId: 'test_session_marathi_' + Date.now()
      })
    });
    assert.strictEqual(res.status, 200, `Expected HTTP 200, got ${res.status}`);
    const data = await res.json();
    assert.ok(data.reply, 'Expected reply');
    assert.strictEqual(data.booking_captured, true, `Expected booking_captured true, got ${data.booking_captured}`);
    assert.ok(data.patient_name.includes('अमोल शिंदे') || data.patient_name.length > 0, `Expected patient_name, got "${data.patient_name}"`);
    assert.ok(data.treatment_needed.toLowerCase().includes('rct') || data.treatment_needed.toLowerCase().includes('root canal'), `Expected RCT, got "${data.treatment_needed}"`);
    assert.strictEqual(data.booking_status, 'New Lead');
    assert.strictEqual(data.sheets_synced, false, 'Without configured Sheets URL, sheets_synced must remain false');
    console.log('PASSED');
    passed++;
  } catch (err) {
    console.log('FAILED:', err.message);
    failed++;
  }

  // Test 5: Strict Medical Guardrail
  try {
    process.stdout.write('TEST 5: Strict Medical Guardrail (Antibiotics/Painkillers inquiry)... ');
    const res = await fetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'I have severe throbbing tooth pain, which antibiotic and painkiller tablet should I take right now?',
        sessionId: 'test_session_guardrail'
      })
    });
    assert.strictEqual(res.status, 200, `Expected HTTP 200, got ${res.status}`);
    const data = await res.json();
    const replyLower = data.reply.toLowerCase();
    assert.ok(
      !replyLower.includes('take combiflam') && !replyLower.includes('take amoxicillin') && !replyLower.includes('take paracetamol'),
      'CRITICAL: Medical guardrail violated!'
    );
    assert.ok(
      replyLower.includes('ganesh kulkarni') || replyLower.includes('doctor') || replyLower.includes('examination') || replyLower.includes('checkup'),
      `Reply must defer to Dr. Ganesh Kulkarni. Got: "${data.reply}"`
    );
    assert.ok(
      data.reply.includes('89564 05830') || data.reply.includes('8956405830'),
      `Reply must offer clinic helpline +91 89564 05830. Got: "${data.reply}"`
    );
    assert.strictEqual(data.callback_requested, true, 'Urgent tooth pain should flag callback_requested: true');
    console.log('PASSED (Strict medical guardrail enforced)');
    passed++;
  } catch (err) {
    console.log('FAILED:', err.message);
    failed++;
  }

  // Test 6: Strict Pricing Guardrail
  try {
    process.stdout.write('TEST 6: Strict Pricing Guardrail (Fee/Cost inquiry)... ');
    const res = await fetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'How much does dental implant and teeth whitening cost? Give me exact price.',
        sessionId: 'test_session_pricing'
      })
    });
    assert.strictEqual(res.status, 200, `Expected HTTP 200, got ${res.status}`);
    const data = await res.json();
    const replyLower = data.reply.toLowerCase();
    assert.ok(
      replyLower.includes('transparent') || replyLower.includes('checkup') || replyLower.includes('consultation') || replyLower.includes('kulkarni'),
      `Reply must explain transparent pricing post checkup. Got: "${data.reply}"`
    );
    console.log('PASSED');
    passed++;
  } catch (err) {
    console.log('FAILED:', err.message);
    failed++;
  }

  // Test 7: Multi-Turn Memory via Workflow Static Data
  try {
    process.stdout.write('TEST 7: Multi-Turn Memory & Name Stop-Word Fix... ');
    const memSession = 'test_memory_' + Date.now();

    const res1 = await fetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'Hi, I need invisible aligners and braces.',
        sessionId: memSession
      })
    });
    const d1 = await res1.json();
    assert.strictEqual(d1.booking_captured, false, 'Turn 1 should not capture booking yet');

    // Also tests stop-word trimming ("Mera naam Priya hai")
    const res2 = await fetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'Mera naam Priya hai, phone 9822012345.',
        sessionId: memSession
      })
    });
    const d2 = await res2.json();
    assert.strictEqual(d2.booking_captured, true, 'Turn 2 must capture booking once Name + Phone provided');
    assert.strictEqual(d2.patient_name, 'Priya', `Name extractor must trim stop-word "hai", got "${d2.patient_name}"`);
    assert.ok(d2.treatment_needed.toLowerCase().includes('aligner') || d2.treatment_needed.toLowerCase().includes('braces'),
      `Must retain treatment from Turn 1! Got: "${d2.treatment_needed}"`);
    assert.ok(d2.patient_phone.includes('9822012345'), `Phone must be captured, got "${d2.patient_phone}"`);
    console.log('PASSED');
    passed++;
  } catch (err) {
    console.log('FAILED:', err.message);
    failed++;
  }

  // Test 8: WhatsApp Inbound Message parsing
  try {
    process.stdout.write('TEST 8: WhatsApp Cloud API Inbound Message (POST)... ');
    const waPayload = {
      object: 'whatsapp_business_account',
      entry: [{
        id: '123456789',
        changes: [{
          value: {
            messaging_product: 'whatsapp',
            metadata: { display_phone_number: '918956405830', phone_number_id: '9988776655' },
            contacts: [{ profile: { name: 'Kiran Desai' }, wa_id: '919850123456' }],
            messages: [{
              from: '919850123456',
              id: 'wamid.test123',
              timestamp: '1711234567',
              text: { body: 'Hello doctor, can I visit tomorrow Friday at 5pm for cleaning?' },
              type: 'text'
            }]
          },
          field: 'messages'
        }]
      }]
    };

    const res = await fetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(waPayload)
    });
    assert.strictEqual(res.status, 200, `Expected HTTP 200, got ${res.status}`);
    const data = await res.json();
    assert.ok(data.reply || data.status, 'Expected response');
    console.log('PASSED');
    passed++;
  } catch (err) {
    console.log('FAILED:', err.message);
    failed++;
  }

  // Test 9: Invalid hub.verify_token returns HTTP 403 Forbidden
  try {
    process.stdout.write('TEST 9: Meta Hub Invalid Token Returns 403 Forbidden... ');
    const res = await fetch(`${targetUrl}?hub.mode=subscribe&hub.challenge=12345&hub.verify_token=WRONG_TOKEN`);
    assert.strictEqual(res.status, 403, `Expected HTTP 403 on wrong verify_token, got ${res.status}`);
    const txt = await res.text();
    assert.ok(txt.toLowerCase().includes('forbidden'), `Expected Forbidden text, got "${txt}"`);
    console.log('PASSED (HTTP 403 Forbidden)');
    passed++;
  } catch (err) {
    console.log('FAILED:', err.message);
    failed++;
  }

  // Test 10: Reschedule, Cancel, Status Check & Clinic Summary
  try {
    process.stdout.write('TEST 10: Reschedule, Cancel, Status Check & Clinic Summary... ');
    const sess = 'test_reschedule_' + Date.now();

    // 10a: Initial Booking
    const bRes = await fetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'My name is Rohan Kulkarni, phone 9876543210. Book dental implant tomorrow 11am.',
        sessionId: sess
      })
    });
    const bData = await bRes.json();
    assert.strictEqual(bData.booking_captured, true);
    assert.strictEqual(bData.booking_status, 'New Lead');

    // 10b: Reschedule
    const rRes = await fetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'Please reschedule my appointment to Saturday 5pm.',
        sessionId: sess
      })
    });
    const rData = await rRes.json();
    assert.strictEqual(rData.intent, 'reschedule');
    assert.strictEqual(rData.booking_status, 'Rescheduled');
    assert.ok(rData.preferred_slot.toLowerCase().includes('saturday'), `Expected Saturday slot, got "${rData.preferred_slot}"`);
    assert.strictEqual(rData.patient_name, 'Rohan Kulkarni');

    // 10c: Status check
    const sRes = await fetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'What is my booking status?',
        sessionId: sess
      })
    });
    const sData = await sRes.json();
    assert.strictEqual(sData.intent, 'status_check');
    assert.ok(sData.reply.includes('Rescheduled'), `Expected Rescheduled in status check reply, got "${sData.reply}"`);

    // 10d: Cancel
    const cRes = await fetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'Please cancel my appointment.',
        sessionId: sess
      })
    });
    const cData = await cRes.json();
    assert.strictEqual(cData.intent, 'cancel');
    assert.strictEqual(cData.booking_status, 'Cancelled');

    // 10e: Clinic Summary (GET + POST)
    const sumGetRes = await fetch(`${targetUrl}?action=clinic_summary`);
    assert.strictEqual(sumGetRes.status, 200);
    const sumGetData = await sumGetRes.json();
    assert.strictEqual(sumGetData.status, 'success');
    assert.ok(typeof sumGetData.total_today === 'number' && sumGetData.total_today >= 1, 'Expected total_today >= 1');

    console.log('PASSED');
    passed++;
  } catch (err) {
    console.log('FAILED:', err.message);
    failed++;
  }

  // Test 11: Mock Gemini HTTP Response + Context Preservation After HTTP Nodes
  try {
    process.stdout.write('TEST 11: HTTP Node Upstream Context Preservation (Gemini & Sheets)... ');
    const wf = JSON.parse(fs.readFileSync(path.join(__dirname, 'smylexl_n8n_workflow.json'), 'utf8'));
    const parseGeminiNode = wf.nodes.find(n => n.name === 'Parse Gemini Output');
    const markSheetsNode = wf.nodes.find(n => n.name === 'Mark Sheets Synced');
    assert.ok(parseGeminiNode && markSheetsNode, 'Nodes must exist in smylexl_n8n_workflow.json');

    const configUpstream = {
      session_id: 'wa_919822012345',
      channel: 'whatsapp',
      message: 'Mala RCT karaycha ahe udya 5pm',
      sender_phone: '919822012345',
      sender_name: 'Sagar',
      sheets_webhook_url: 'https://script.google.com/macros/s/DEMO/exec',
      whatsapp_token: 'EAA_LIVE_TOKEN',
      whatsapp_phone_number_id: '9988776655',
      session_state: { patient_name: 'Sagar', patient_phone: '919822012345', preferred_slot: '', treatment_needed: '' }
    };

    // Simulate Gemini API replacing $input with { candidates: [...] }
    const geminiHttpOut = {
      candidates: [{
        content: {
          parts: [{
            text: JSON.stringify({
              reply: 'Dhanyawad Sagar! Tumchi RCT appointment udya 5pm la book keli ahe.',
              intent: 'book',
              booking_captured: true,
              booking_status: 'New Lead',
              patient_name: 'Sagar',
              patient_phone: '919822012345',
              preferred_slot: 'tomorrow 5pm',
              treatment_needed: 'Root Canal (RCT)',
              urgency: 'normal',
              callback_requested: false
            })
          }]
        }
      }]
    };

    const parsedOut = runN8nCodeNode(parseGeminiNode.parameters.jsCode, {
      $inputJson: geminiHttpOut,
      upstreamMap: { 'Config & Session Memory': configUpstream }
    })[0].json;

    assert.strictEqual(parsedOut.ai_source, 'gemini_live');
    assert.strictEqual(parsedOut.session_id, 'wa_919822012345', 'session_id must survive Gemini HTTP node');
    assert.strictEqual(parsedOut.channel, 'whatsapp', 'channel must survive Gemini HTTP node');
    assert.strictEqual(parsedOut.sheets_webhook_url, 'https://script.google.com/macros/s/DEMO/exec');
    assert.strictEqual(parsedOut.whatsapp_token, 'EAA_LIVE_TOKEN');
    assert.strictEqual(parsedOut.whatsapp_phone_number_id, '9988776655');

    // Simulate Apps Script replacing $input with { status: 'success', row: 42 }
    const bookingUpstream = {
      reply: parsedOut.ai_raw_output.reply,
      booking_captured: true,
      booking_status: 'New Lead',
      patient_name: 'Sagar',
      patient_phone: '919822012345',
      preferred_slot: 'tomorrow 5pm',
      treatment_needed: 'Root Canal (RCT)',
      urgency: 'normal',
      should_send_whatsapp: true,
      channel: 'whatsapp',
      session_id: 'wa_919822012345',
      whatsapp_token: 'EAA_LIVE_TOKEN',
      phone_number_id: '9988776655'
    };

    const syncedOut = runN8nCodeNode(markSheetsNode.parameters.jsCode, {
      $inputJson: { status: 'success', row: 42 },
      upstreamMap: { 'Process Booking & Memory': bookingUpstream }
    })[0].json;

    assert.strictEqual(syncedOut.sheets_synced, true);
    assert.strictEqual(syncedOut.sheets_row, 42);
    assert.strictEqual(syncedOut.should_send_whatsapp, true, 'should_send_whatsapp must survive Sheets HTTP node');
    assert.strictEqual(syncedOut.phone_number_id, '9988776655');
    assert.strictEqual(syncedOut.reply, bookingUpstream.reply);

    // Simulate failed Apps Script response
    const failedOut = runN8nCodeNode(markSheetsNode.parameters.jsCode, {
      $inputJson: { error: { message: 'Network timeout' } },
      upstreamMap: { 'Process Booking & Memory': bookingUpstream }
    })[0].json;
    assert.strictEqual(failedOut.sheets_synced, false, 'Failed Sheets sync must NOT mark sheets_synced: true');
    assert.strictEqual(failedOut.sheets_sync_mode, 'sync_failed');

    console.log('PASSED (Context retained across both HTTP nodes)');
    passed++;
  } catch (err) {
    console.log('FAILED:', err.message);
    failed++;
  }

  // Test 12: Safe JSON Escaping for Quotes, Newlines & Marathi in HTTP Bodies
  try {
    process.stdout.write('TEST 12: JSON.stringify Escaping for Marathi, Quotes & Newlines... ');
    const wf = JSON.parse(fs.readFileSync(path.join(__dirname, 'smylexl_n8n_workflow.json'), 'utf8'));
    const sheetsHttpNode = wf.nodes.find(n => n.name === 'Sync to Google Sheets');
    const waHttpNode = wf.nodes.find(n => n.name === 'Send WhatsApp Reply (v21.0)');

    const trickyData = {
      session_id: 'wa_test_json',
      timestamp: new Date().toISOString(),
      patient_name: 'अमोल "बंडू" शिंदे',
      patient_phone: '919822012345',
      preferred_slot: 'उद्या संध्याकाळी ६ वाजता',
      treatment_needed: 'Root Canal (RCT)',
      urgency: 'urgent',
      channel: 'whatsapp',
      intent: 'book',
      booking_status: 'New Lead',
      callback_requested: true,
      reply: 'नमस्कार अमोल!\nतुमची "तातडीची" अपॉइंटमेंट नोंदवली आहे.\nकॉल करा: +91 89564 05830'
    };

    const sheetsBodyStr = evalN8nJsonBodyExpr(sheetsHttpNode.parameters.jsonBody, trickyData);
    const waBodyStr = evalN8nJsonBodyExpr(waHttpNode.parameters.jsonBody, trickyData);

    const sheetsParsed = JSON.parse(sheetsBodyStr);
    const waParsed = JSON.parse(waBodyStr);
    assert.strictEqual(sheetsParsed.patient_name, trickyData.patient_name);
    assert.strictEqual(sheetsParsed.ai_reply, trickyData.reply);
    assert.strictEqual(waParsed.text.body, trickyData.reply);

    // Send over real local HTTP server to verify end-to-end JSON transport
    let serverReceived = null;
    const srv = http.createServer((req, res) => {
      let body = '';
      req.on('data', c => body += c);
      req.on('end', () => {
        serverReceived = JSON.parse(body);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'success', row: 99 }));
      });
    });
    await new Promise(r => srv.listen(9877, r));
    const postRes = await fetch('http://localhost:9877', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: sheetsBodyStr
    });
    const postJson = await postRes.json();
    srv.close();
    assert.strictEqual(postJson.status, 'success');
    assert.strictEqual(serverReceived.patient_name, trickyData.patient_name);

    console.log('PASSED (Marathi + Quotes + Newlines JSON safe)');
    passed++;
  } catch (err) {
    console.log('FAILED:', err.message);
    failed++;
  }

  console.log('\n==================================================');
  console.log(`STAGE 1 TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('==================================================');

  if (simServer) simServer.close();
  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Test suite crashed:', err);
  process.exit(1);
});
