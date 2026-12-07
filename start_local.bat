@echo off
echo ======================================================================
echo   SmyleXL Dental Clinic - Local AI Receptionist ^& Docker Launcher
echo ======================================================================

echo [1/4] Installing dependencies...
call npm install

echo [2/4] Generating smylexl_n8n_workflow.json (61 built-in n8n nodes)...
call npm run build:workflow

echo [3/4] Running offline unit, workflow, and Google Apps Script tests...
call npm test

docker info >nul 2>&1
if %ERRORLEVEL% EQU 0 (
  echo [4/4] Docker Desktop detected! Provisioning local Docker n8n on port 5678...
  call npm run docker:up
) else (
  echo [4/4] Docker Desktop not running ^(optional^). Using built-in workflow server on port 3000...
  echo       ^(Tip: Start Docker Desktop anytime and run "npm run docker:up" to also run on port 5678^)
)

echo.
echo Starting SmyleXL App Server on http://localhost:3000 ...
echo   -^> Clinic Receptionist UI : http://localhost:3000/demo_ui.html
echo   -^> Agency Admin Console   : http://localhost:3000/admin.html ^(Key: smylexl_admin_secret_2026^)
echo.
call npm start
