@echo off
setlocal
cd /d "%~dp0"

rem Reuse a running Band Chord instance when one is already available.
curl.exe -fsS http://127.0.0.1:3000/ 2>nul | findstr /i /c:"Band Chord" >nul
if not errorlevel 1 goto ready

if not exist "node_modules\ws" (
  echo Installing the app's server dependency...
  call npm install
  if errorlevel 1 (
    echo Install failed. Check that Node.js and npm are installed.
    pause
    exit /b 1
  )
)

start "Band Chord server" /D "%~dp0" cmd /k "npm start"
for /l %%i in (1,1,20) do (
  curl.exe -fsS http://127.0.0.1:3000/ 2>nul | findstr /i /c:"Band Chord" >nul
  if not errorlevel 1 goto ready
  ping 127.0.0.1 -n 2 >nul
)

echo Band Chord did not start on port 3000.
echo Check the server window for an error. Another app may already be using this port.
pause
exit /b 1

:ready
start "" http://localhost:3000
