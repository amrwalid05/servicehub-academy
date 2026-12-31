@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>&1
if errorlevel 1 goto neednode
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>24||(a===24&&b>=8)?0:1)"
if errorlevel 1 goto neednode
if not exist "node_modules\express\package.json" (
  call npm ci --omit=dev --ignore-scripts
  if errorlevel 1 goto failure
)
echo Launching Orbit Academy. Keep this window open. Press Ctrl+C to stop.
node server/index.js --open
if errorlevel 1 goto failure
exit /b 0
:neednode
echo This project needs Node.js 24.8 or newer. Install Node.js from https://nodejs.org/
:failure
pause
exit /b 1
