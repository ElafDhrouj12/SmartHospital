@echo off
title SmartHospital - React Frontend
cd /d "%~dp0SmartHospital.Frontend"
if errorlevel 1 (
  echo ERROR: Could not open SmartHospital.Frontend.
  pause
  exit /b 1
)
echo Starting SmartHospital React website at http://127.0.0.1:5173/
echo Keep this window open while using the hospital website.
echo.
call npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort
echo.
echo The SmartHospital React server has stopped.
pause
