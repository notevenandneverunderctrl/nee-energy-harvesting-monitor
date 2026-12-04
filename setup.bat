@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -File "%~dp0scripts\setup.ps1"
if errorlevel 1 (echo Setup failed. See the message above. & pause & exit /b 1)
echo Setup complete. Double-click start.bat to open the monitor.
pause
