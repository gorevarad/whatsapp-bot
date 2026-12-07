const express = require('express');
const path = require('path');
const { createWorkflowEngine } = require('./workflow_runner');

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

function createApp(options = {}) {
  const app = express();
  const engine = createWorkflowEngine(
    options.workflowPath || path.join(__dirname, 'smylexl_n8n_workflow.json'),
    { allowLiveHttp: options.allowLiveHttp !== false }
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  // CORS support for webhook routes
  app.use('/webhook', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Admin-Key, x-admin-key, x-requested-with');
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    next();
  });

  // Health check
  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: engine.workflowName,
      nodes: engine.nodeCount
    });
  });

  // Mount n8n-compatible webhooks (/webhook/smylexl-sinhagad and /webhook/smylexl-admin)
  app.all('/webhook/:webhookPath', async (req, res) => {
    try {
      const out = await engine.handleWebhook(req.params.webhookPath, {
        method: req.method,
        headers: req.headers,
        query: req.query,
        body: req.body
      });
      res.status(out.status).type(out.contentType).send(out.body);
    } catch (err) {
      console.error('[Webhook Error]', err);
      res.status(500).json({ status: 'error', error: err.message || 'Workflow execution failed' });
    }
  });

  // Serve the existing interactive demo UI at root
  app.get('/', (_req, res) => {
    res.sendFile(path.join(__dirname, 'demo_ui.html'));
  });

  app.get('/demo_ui.html', (_req, res) => {
    res.sendFile(path.join(__dirname, 'demo_ui.html'));
  });

  // Serve the Agency Admin Console
  app.get('/admin', (_req, res) => {
    res.sendFile(path.join(__dirname, 'admin.html'));
  });

  app.get('/admin.html', (_req, res) => {
    res.sendFile(path.join(__dirname, 'admin.html'));
  });

  return { app, engine };
}

if (require.main === module) {
  const { app } = createApp();
  app.listen(PORT, HOST, () => {
    console.log(`SmyleXL Dental Clinic AI Receptionist running on http://${HOST}:${PORT}`);
  });
}

module.exports = { createApp };
