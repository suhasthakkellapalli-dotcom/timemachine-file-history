@echo off
cd /d "%~dp0"
echo Open http://127.0.0.1:4319 after startup. Press Ctrl+C to stop.
.\.venv\Scripts\python.exe app.py
if errorlevel 1 pause
