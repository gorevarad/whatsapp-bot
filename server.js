const express = require('express');
const path = require('path');
const { createWorkflowEngine } = require('./workflow_runner');

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const DOCKER_N8N_BASE = process.env.DOCKER_N8N_BASE || 'http://localhost:5678';

async function checkDockerN8nOnline() {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1200);
    const res = await fetch(`${DOCKER_N8N_BASE}/healthz`, { signal: controller.signal });
    clearTimeout(timer);
    return res.ok;
  } catch (_e) {
    return false;
  }
}

function createApp(options = {}) {
  const app = express();
  const engine = createWorkflowEngine(
    options.workflowPath || path.join(__dirname, 'smylexl_n8n_workflow.json'),
    { allowLiveHttp: options.allowLiveHttp !== false }
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  // CORS support for webhook & local status routes (including file:// local browser testing)
  app.use(['/webhook', '/webhook-n8n', '/api'], (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Admin-Key, x-admin-key, x-requested-with, x-fallback-builtin');
    res.setHeader('Access-Control-Expose-Headers', 'X-Executed-By');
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

  // Local environment & Docker n8n status check
  app.get('/api/local-status', async (_req, res) => {
    const dockerOnline = await checkDockerN8nOnline();
    res.json({
      status: 'ok',
      app_server: 'online',
      nodes: engine.nodeCount,
      docker_n8n_online: dockerOnline,
      docker_n8n_url: DOCKER_N8N_BASE,
      webhooks: {
        builtin_receptionist: '/webhook/smylexl-sinhagad',
        builtin_admin: '/webhook/smylexl-admin',
        docker_proxy_receptionist: '/webhook-n8n/smylexl-sinhagad',
        docker_proxy_admin: '/webhook-n8n/smylexl-admin',
        docker_direct_receptionist: `${DOCKER_N8N_BASE}/webhook/smylexl-sinhagad`,
        docker_direct_admin: `${DOCKER_N8N_BASE}/webhook/smylexl-admin`
      }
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
      res.setHeader('X-Executed-By', 'builtin-n8n-engine');
      res.status(out.status).type(out.contentType).send(out.body);
    } catch (err) {
      console.error('[Webhook Error]', err);
      res.status(500).json({ status: 'error', error: err.message || 'Workflow execution failed' });
    }
  });

  // Proxy to local Docker n8n (:5678) with automatic fallback if Docker container is offline
  app.all('/webhook-n8n/:webhookPath', async (req, res) => {
    const queryStr = new URLSearchParams(req.query || {}).toString();
    const targetUrl = `${DOCKER_N8N_BASE}/webhook/${encodeURIComponent(req.params.webhookPath)}${queryStr ? `?${queryStr}` : ''}`;
    try {
      const forwardHeaders = { 'Content-Type': 'application/json' };
      if (req.headers['x-admin-key']) {
        forwardHeaders['x-admin-key'] = req.headers['x-admin-key'];
      }
      if (req.headers.authorization) {
        forwardHeaders.Authorization = req.headers.authorization;
      }

      const fetchOpts = {
        method: req.method,
        headers: forwardHeaders
      };
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        fetchOpts.body = JSON.stringify(req.body || {});
      }

      const upstream = await fetch(targetUrl, fetchOpts);
      const text = await upstream.text();
      res.setHeader('X-Executed-By', 'docker-n8n-5678');
      res.status(upstream.status).type(upstream.headers.get('content-type') || 'application/json').send(text);
    } catch (proxyErr) {
      // If Docker n8n is not running yet, gracefully execute via built-in engine unless explicitly disabled
      if (req.headers['x-fallback-builtin'] === 'false') {
        return res.status(502).json({
          status: 'error',
          error: `Docker n8n is not reachable at ${DOCKER_N8N_BASE}. Run 'npm run docker:up' to start Docker n8n.`,
          details: proxyErr.message
        });
      }
      try {
        const out = await engine.handleWebhook(req.params.webhookPath, {
          method: req.method,
          headers: req.headers,
          query: req.query,
          body: req.body
        });
        res.setHeader('X-Executed-By', 'builtin-fallback-docker-offline');
        res.status(out.status).type(out.contentType).send(out.body);
      } catch (err) {
        res.status(500).json({ status: 'error', error: err.message || 'Workflow execution failed' });
      }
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
    console.log(`SmyleXL Dental Clinic AI Receptionist running on http://localhost:${PORT}`);
    console.log(`  - Clinic Receptionist UI : http://localhost:${PORT}/demo_ui.html`);
    console.log(`  - Agency Admin Console   : http://localhost:${PORT}/admin.html`);
    console.log(`  - Built-in Webhook       : http://localhost:${PORT}/webhook/smylexl-sinhagad`);
    console.log(`  - Docker n8n Proxy       : http://localhost:${PORT}/webhook-n8n/smylexl-sinhagad`);
  });
}

module.exports = { createApp };
