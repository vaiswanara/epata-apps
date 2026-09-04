@echo off
title e-PATA Study Reader & Admin Server
color 0B

echo =======================================================
echo          e-PATA STUDY READER - LOCAL SERVER
echo =======================================================
echo.
echo Starting e-PATA WebApp on http://localhost:8099/ ...
echo.

cd /d "%~dp0"

if not exist "dist" (
    echo Building app bundle...
    call npm run build
)

start "" "http://localhost:8099/"

echo.
echo Server running at: http://localhost:8099/
echo Admin Password:    Srik@94290
echo.
echo Keep this window open while reading. Press Ctrl+C to stop.
echo =======================================================
echo.

php -S localhost:8099 -t dist router.php

pause
