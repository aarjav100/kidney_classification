@echo off
:: RenalScan backend launcher
:: Run this script from any directory to start the analysis API server.

echo ============================================================
echo  RenalScan – Kidney CT Analysis Backend
echo ============================================================

cd /d "%~dp0"

echo.
echo [1/2] Installing / verifying Python dependencies…
python -m pip install -r requirements.txt

echo.
echo [2/2] Starting API server on http://localhost:8000
python server.py

