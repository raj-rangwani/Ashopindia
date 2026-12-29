@echo off
cd /d "%~dp0"
:run
node connector.mjs
timeout /t 10 >nul
goto run
