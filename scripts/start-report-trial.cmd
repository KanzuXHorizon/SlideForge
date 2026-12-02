@echo off
setlocal
cd /d "%~dp0.."
if not exist apps\server\dist\index.js goto build
if exist apps\studio\dist\index.html goto launch
:build
call pnpm.cmd build
if errorlevel 1 exit /b 1
:launch
node scripts\report-trial.mjs %*
