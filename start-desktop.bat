@echo off
rem StreamSim desktop app: installs Electron on first run, then launches the wrapper.
cd /d %~dp0desktop
where node >nul 2>nul || (echo Node.js is required for the desktop wrapper. Run start.bat once first, or install Node from nodejs.org & pause & exit /b 1)
if not exist node_modules (
  echo First run: installing the desktop wrapper ^(Electron^)...
  call npm install
)
call npx electron .
