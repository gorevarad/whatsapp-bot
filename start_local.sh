#!/usr/bin/env bash
set -e

echo "======================================================================"
echo "  SmyleXL Dental Clinic — Local AI Receptionist & Docker Launcher"
echo "======================================================================"

echo "[1/4] Installing dependencies..."
npm install

echo "[2/4] Generating smylexl_n8n_workflow.json (61 built-in n8n nodes)..."
npm run build:workflow

echo "[3/4] Running offline unit, workflow, and Google Apps Script tests..."
npm test

if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
  echo "[4/4] Docker daemon detected! Provisioning local Docker n8n on port 5678..."
  npm run docker:up || echo "Docker setup encountered a warning; continuing with built-in server on :3000."
else
  echo "[4/4] Docker daemon not running (optional). Starting built-in workflow server on port 3000..."
  echo "      (Tip: Start Docker Desktop anytime and run 'npm run docker:up' to also run on port 5678)"
fi

echo ""
echo "Starting SmyleXL App Server on http://localhost:3000 ..."
echo "  -> Clinic Receptionist UI : http://localhost:3000/demo_ui.html"
echo "  -> Agency Admin Console   : http://localhost:3000/admin.html (Key: smylexl_admin_secret_2026)"
echo ""
npm start
