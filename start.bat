@echo off
setlocal
cd /d "%~dp0"
if exist "%~dp0.runtime\node\node.exe" (
  "%~dp0.runtime\node\node.exe" "%~dp0scripts\launch.cjs" %*
) else (
  node "%~dp0scripts\launch.cjs" %*
)
if errorlevel 1 (echo The monitor could not start. See docs\troubleshooting.md. & pause)
