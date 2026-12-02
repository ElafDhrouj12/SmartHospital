@echo off
title SmartHospital - ASP.NET Core API
cd /d "%~dp0SmartHospital.Backend"
if errorlevel 1 (
  echo ERROR: Could not open SmartHospital.Backend.
  pause
  exit /b 1
)
echo Starting SmartHospital API at http://localhost:5128
echo Keep this window open while using the hospital website.
echo.
dotnet run --project "src\SmartHospital.API\SmartHospital.API.csproj" --launch-profile http
echo.
echo The SmartHospital API has stopped.
pause
