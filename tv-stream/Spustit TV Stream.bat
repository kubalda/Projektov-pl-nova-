@echo off
chcp 65001 >nul
title TV Stream
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Chybi Node.js. Stahni ho z https://nodejs.org a spust znovu.
  start https://nodejs.org
  pause
  exit /b 1
)
node server.js
pause
