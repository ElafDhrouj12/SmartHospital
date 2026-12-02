@echo off
setlocal EnableExtensions
title Start SmartHospital
if not exist "%~dp0SmartHospital.Backend\src\SmartHospital.API\SmartHospital.API.csproj" (
  echo ERROR: SmartHospital.Backend was not found next to this script.
  pause
  exit /b 1
)
if not exist "%~dp0SmartHospital.Frontend\package.json" (
  echo ERROR: SmartHospital.Frontend was not found next to this script.
  pause
  exit /b 1
)
echo Checking SmartHospital server ports...
powershell.exe -NoProfile -Command "if(Get-NetTCPConnection -LocalPort 5128 -State Listen -ErrorAction SilentlyContinue){exit 0}else{exit 1}" >nul 2>&1
if errorlevel 1 (
  echo Starting ASP.NET Core API...
  start "SmartHospital API" "%~dp0Run-SmartHospital-Backend.cmd"
) else (
  echo API port 5128 is already in use; not starting another instance.
)
powershell.exe -NoProfile -Command "if(Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue){exit 0}else{exit 1}" >nul 2>&1
if errorlevel 1 (
  echo Starting React website...
  start "SmartHospital React" "%~dp0Run-SmartHospital-Frontend.cmd"
) else (
  echo React port 5173 is already in use; not starting another instance.
)
echo.
echo After the server windows show Ready/Now listening, open:
echo http://127.0.0.1:5173/
echo.
echo Keep both server windows open while working.
pause
