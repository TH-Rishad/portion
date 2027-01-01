@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Please install Node.js 22.13 or newer from https://nodejs.org/ and try again.
 pause
 exit /b 1
)
set PORT=4173
echo Open http://localhost:4173 and keep this window running.
node scripts/serve.mjs
pause
