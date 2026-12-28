@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  echo Run Setup Windows.cmd first.
  pause
  exit /b 1
)
if not exist "node_modules\electron" goto browser
where npm >nul 2>nul
if errorlevel 1 goto browser
call npm start
exit /b %errorlevel%
:browser
.venv\Scripts\python.exe -m stride
pause

