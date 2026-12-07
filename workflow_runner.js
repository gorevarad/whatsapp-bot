const fs = require('fs');
const path = require('path');

/**
 * Evaluates an n8n expression string (starting with '=') against a $json context.
 */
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

/**
 * Executes an HTTP Request node safely, returning JSON or a structured error object
 * so downstream n8n continueOnFail nodes behave identically to n8n runtime.
 */
async function executeHttpNode(node, item) {
  const params = node.parameters || {};
  const url = String(evalN8nExpr(params.url || '', item) || '').trim();
  if (!url || !/^https?:\/\//i.test(url)) {
    return { error: { message: 'Invalid or unconfigured HTTP URL' } };
  }

  const method = String(params.method || 'GET').toUpperCase();
  const headers = {};
  const headerList = params.headerParameters?.parameters || [];
  for (const h of headerList) {
    if (h.name) {
      headers[h.name] = String(evalN8nExpr(h.value || '', item));
    }
  }

  let body;
  if (params.sendBody) {
    if (params.specifyBody === 'json' && params.jsonBody !== undefined) {
      const evaluated = evalN8nExpr(params.jsonBody, item);
      body = typeof evaluated === 'string' ? evaluated : JSON.stringify(evaluated);
    } else if (params.body !== undefined) {
      const evaluated = evalN8nExpr(params.body, item);
      body = typeof evaluated === 'string' ? evaluated : JSON.stringify(evaluated);
    }
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    const response = await fetch(url, {
      method,
      headers,
      body: method === 'GET' || method === 'HEAD' ? undefined : body,
      signal: controller.signal
    });
    clearTimeout(timeout);

    const text = await response.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { data: text };
    }

    if (!response.ok) {
      return {
        statusCode: response.status,
        error: { message: `HTTP ${response.status}`, body: parsed }
      };
    }
    return parsed;
  } catch (err) {
    return { error: { message: err.message || 'HTTP request failed' } };
  }
}

/**
 * Creates a runnable workflow engine from smylexl_n8n_workflow.json.
 * Supports both the primary clinic webhook (/webhook/smylexl-sinhagad) and
 * the protected admin webhook (/webhook/smylexl-admin) with persistent in-memory staticData.
 */
function createWorkflowEngine(workflowPath = path.join(__dirname, 'smylexl_n8n_workflow.json'), options = {}) {
  const wf = JSON.parse(fs.readFileSync(workflowPath, 'utf8'));
  const nodeMap = new Map(wf.nodes.map((n) => [n.name, n]));
  const staticData = { sessions: {}, leads: [] };
  const allowLiveHttp = Boolean(options.allowLiveHttp);

  function findWebhookNode(webhookPath) {
    const cleanPath = String(webhookPath || '').replace(/^\/+/, '');
    return wf.nodes.find(
      (n) => n.type === 'n8n-nodes-base.webhook' && n.parameters?.path === cleanPath
    );
  }

  async function executeGraph(startNodeName, initialItem) {
    const executedOutputs = {};
    const queue = [{ nodeName: startNodeName, item: initialItem }];
    let httpResponse = null;
    let steps = 0;
    const MAX_STEPS = 100;

    while (queue.length > 0 && steps < MAX_STEPS) {
      steps++;
      const { nodeName, item } = queue.shift();
      const node = nodeMap.get(nodeName);
      if (!node) throw new Error(`Missing workflow node: ${nodeName}`);

      let outBranch = 0;
      let nextItem = item;

      if (node.type === 'n8n-nodes-base.code') {
        const $input = { first: () => ({ json: item }) };
        const $ = (name) => ({ first: () => ({ json: executedOutputs[name] || {} }) });
        const $getWorkflowStaticData = () => staticData;
        const fn = new Function('$input', '$', '$getWorkflowStaticData', node.parameters.jsCode);
        const res = fn($input, $, $getWorkflowStaticData);
        nextItem = res?.[0]?.json ?? {};

        // Allow optional server-side env injection on Config & Session Memory without modifying workflow JSON
        if (node.name === 'Config & Session Memory') {
          if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.length > 10) {
            nextItem.gemini_api_key = process.env.GEMINI_API_KEY;
            nextItem.has_gemini_key = true;
          }
          if (
            process.env.SHEETS_WEBHOOK_URL &&
            process.env.SHEETS_WEBHOOK_URL.startsWith('http')
          ) {
            nextItem.sheets_webhook_url = process.env.SHEETS_WEBHOOK_URL;
          }
        }
      } else if (node.type === 'n8n-nodes-base.if') {
        const cond = node.parameters.conditions.conditions[0];
        const left = evalN8nExpr(cond.leftValue, item);
        const right = cond.rightValue;
        const op = cond.operator?.operation || 'equals';
        let matched = false;
        if (op === 'notEquals') {
          matched = left !== right;
        } else if (op === 'true') {
          matched = Boolean(left) === true;
        } else if (op === 'false') {
          matched = Boolean(left) === false;
        } else {
          matched = left === right;
        }
        outBranch = matched ? 0 : 1;
      } else if (node.type === 'n8n-nodes-base.respondToWebhook') {
        const code = node.parameters.options?.responseCode || 200;
        const rw = node.parameters.respondWith;
        let bodyText = '';
        let contentType = 'application/json; charset=utf-8';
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
        nextItem = allowLiveHttp
          ? await executeHttpNode(node, item)
          : { error: { message: 'Offline simulator HTTP node' } };
      }

      executedOutputs[nodeName] = nextItem;
      const conns = wf.connections[nodeName]?.main?.[outBranch] || [];
      for (const c of conns) {
        queue.push({ nodeName: c.node, item: nextItem });
      }
    }

    return httpResponse || { status: 200, body: '{}', contentType: 'application/json; charset=utf-8' };
  }

  async function handleWebhook(arg1, arg2 = {}) {
    const isObjArg = typeof arg1 === 'object' && arg1 !== null;
    const webhookPath = isObjArg ? arg1.webhookPath : arg1;
    const opts = isObjArg ? arg1 : arg2;
    const { method = 'POST', headers = {}, query = {}, body = {} } = opts;

    const webhookNode = findWebhookNode(webhookPath);
    if (!webhookNode) {
      return {
        status: 404,
        body: JSON.stringify({ status: 'error', error: `Unknown webhook path: ${webhookPath}` }),
        contentType: 'application/json; charset=utf-8'
      };
    }

    const startBranch = String(method).toUpperCase() === 'GET' ? 0 : 1;
    const branchTargets = wf.connections[webhookNode.name]?.main?.[startBranch] || [];
    if (branchTargets.length === 0) {
      return {
        status: 405,
        body: JSON.stringify({ status: 'error', error: `Method ${method} not supported on ${webhookPath}` }),
        contentType: 'application/json; charset=utf-8'
      };
    }

    return executeGraph(branchTargets[0].node, { headers, query, body });
  }

  return {
    handleWebhook,
    staticData,
    workflowName: wf.name,
    nodeCount: wf.nodes.length
  };
}

module.exports = {
  createWorkflowEngine,
  evalN8nExpr
};
