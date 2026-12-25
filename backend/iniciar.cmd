@echo off
cd /d "%~dp0"
set "ARCM_LOCAL=1"
set "PORT=3000"
set "PATH=%~dp0..\NodeJS;%PATH%"
node dist\check.js
if errorlevel 1 goto fin
echo ARCM - http://127.0.0.1:3000/api/health
echo Para detener presiona Ctrl+C.
node dist\main.js
:fin
pause
