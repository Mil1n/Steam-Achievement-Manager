@echo off
if exist "%~dp0SAM.GamingStudio.exe" (
  start "" "%~dp0SAM.GamingStudio.exe"
  exit /b
)
where py >nul 2>nul
if errorlevel 1 (
  echo Use the packaged Windows release, or install Python 3.12 and run steam_studio.py.
  pause
  exit /b 1
)
py -3 "%~dp0steam_studio.py"
