@echo off
title Jenderal - Server Game
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js belum terpasang. Pasang dari https://nodejs.org lalu jalankan lagi.
  pause
  exit /b 1
)
node server.js --open
pause
