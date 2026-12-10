@echo off
cd /d "%~dp0"
py -3 backend\server.py
if errorlevel 1 python backend\server.py
pause
