#!/usr/bin/env node
/**
 * SmyleXL AI Receptionist — Local Docker n8n Provisioner & Verifier
 *
 * Usage:
 *   node scripts/setup_local_n8n.js
 *
 * What it does:
 *   1. Rebuilds smylexl_n8n_workflow.json from build_workflow.js
 *   2. Checks if Docker is installed and the Docker daemon is running
 *   3. Runs `docker compose up -d` to launch n8n on http://localhost:5678
 *   4. Waits for n8n healthz endpoint (`http://localhost:5678/healthz`)
 *   5. Imports `/workflows/smylexl_n8n_workflow.json` into n8n
 *   6. Activates workflow `smylexl-ai-receptionist-v2` and restarts container so webhooks register
 *   7. Runs all 20 automated end-to-end tests against http://localhost:5678/webhook/smylexl-sinhagad
 */

const { execSync, spawnSync } = require('child_process');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const N8N_HEALTH_URL = 'http://localhost:5678/healthz';
const N8N_WEBHOOK_URL = 'http://localhost:5678/webhook/smylexl-sinhagad';
const WORKFLOW_ID = 'smylexl-ai-receptionist-v2';

function log(msg) {
  console.log(`\x1b[36m[SmyleXL Docker Setup]\x1b[0m ${msg}`);
}

function warn(msg) {
  console.warn(`\x1b[33m[SmyleXL Docker Setup]\x1b[0m ${msg}`);
}

function err(msg) {
  console.error(`\x1b[31m[SmyleXL Docker Setup]\x1b[0m ${msg}`);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForHealth(timeoutMs = 90000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(N8N_HEALTH_URL);
      if (res.ok) {
        return true;
      }
    } catch (_e) {
      // keep polling
    }
    await sleep(1500);
  }
  return false;
}

function detectComposeCommand() {
  const tryV2 = spawnSync('docker', ['compose', 'version'], { stdio: 'ignore' });
  if (tryV2.status === 0) return 'docker compose';
  const tryV1 = spawnSync('docker-compose', ['version'], { stdio: 'ignore' });
  if (tryV1.status === 0) return 'docker-compose';
  return null;
}

async function main() {
  log('Step 1/6: Building smylexl_n8n_workflow.json...');
  execSync('node build_workflow.js', { cwd: ROOT_DIR, stdio: 'inherit' });

  log('Step 2/6: Checking Docker installation & daemon...');
  const dockerCheck = spawnSync('docker', ['info'], { stdio: 'ignore' });
  if (dockerCheck.status !== 0) {
    err('Docker does not appear to be running on this machine.');
    warn('Please start Docker Desktop (or `sudo systemctl start docker`) and re-run:');
    warn('  npm run docker:up');
    warn('Meanwhile, you can test all 61 workflow nodes right now using the built-in server:');
    warn('  npm start   (runs on http://localhost:3000)');
    process.exit(1);
  }

  const composeCmd = detectComposeCommand();
  if (!composeCmd) {
    err('Could not find `docker compose` or `docker-compose`. Please install Docker Compose.');
    process.exit(1);
  }

  log(`Step 3/6: Starting n8n container via \`${composeCmd} up -d\`...`);
  execSync(`${composeCmd} up -d`, { cwd: ROOT_DIR, stdio: 'inherit' });

  log('Step 4/6: Waiting for n8n to become healthy at http://localhost:5678/healthz ...');
  const healthy = await waitForHealth(90000);
  if (!healthy) {
    err('Timed out waiting for n8n at http://localhost:5678/healthz');
    process.exit(1);
  }
  log('n8n is online!');

  log('Step 5/6: Importing and activating SmyleXL workflow inside container...');
  execSync(
    'docker exec -u node smylexl-n8n n8n import:workflow --input=/workflows/smylexl_n8n_workflow.json',
    { cwd: ROOT_DIR, stdio: 'inherit' }
  );
  execSync(
    `docker exec -u node smylexl-n8n n8n update:workflow --id=${WORKFLOW_ID} --active=true`,
    { cwd: ROOT_DIR, stdio: 'inherit' }
  );

  log('Restarting smylexl-n8n container so active production webhooks register on /webhook/smylexl-sinhagad...');
  execSync('docker restart smylexl-n8n', { cwd: ROOT_DIR, stdio: 'inherit' });

  const healthyAfterRestart = await waitForHealth(90000);
  if (!healthyAfterRestart) {
    err('n8n did not come back online after restart.');
    process.exit(1);
  }
  await sleep(2500);

  log('Step 6/6: Running 20 end-to-end tests against live Docker n8n webhook...');
  execSync('node test_workflow.js', {
    cwd: ROOT_DIR,
    stdio: 'inherit',
    env: {
      ...process.env,
      N8N_WEBHOOK_URL
    }
  });

  console.log('\n\x1b[32m======================================================================\x1b[0m');
  console.log('\x1b[32m  SmyleXL Docker n8n is LIVE & VERIFIED!\x1b[0m');
  console.log('\x1b[32m======================================================================\x1b[0m');
  console.log('  - n8n Editor UI       : http://localhost:5678');
  console.log('  - Receptionist Webhook: http://localhost:5678/webhook/smylexl-sinhagad');
  console.log('  - Agency Admin Webhook: http://localhost:5678/webhook/smylexl-admin');
  console.log('  - Local Web App & UI  : http://localhost:3000 (run `npm start`)');
  console.log('\x1b[32m======================================================================\x1b[0m\n');
}

main().catch((e) => {
  err(e.message || String(e));
  process.exit(1);
});
