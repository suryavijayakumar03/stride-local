@echo off
setlocal
cd /d "%~dp0"
if exist ".venv\Scripts\python.exe" goto install
py -3.12 -m venv .venv
if errorlevel 1 (
  echo Install Python 3.12 from python.org, including the Python launcher, then try again.
  pause
  exit /b 1
)
:install
.venv\Scripts\python.exe -m pip install -r requirements.lock
if errorlevel 1 goto failure
where npm >nul 2>nul
if errorlevel 1 (
  echo Python setup complete. Install Node.js LTS for the desktop window.
  echo Start Windows.cmd will open the browser version for now.
  pause
  exit /b 0
)
call npm ci
if errorlevel 1 goto failure
echo Setup complete. Double-click Start Windows.cmd.
pause
exit /b 0
:failure
echo Setup did not finish. Check your internet connection and see docs\SETUP.md.
pause
exit /b 1

