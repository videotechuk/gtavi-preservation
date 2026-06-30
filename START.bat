@echo off
title GTA VI Website Preservation Project
cd /d "%~dp0"

set NODE="C:\Users\video\AppData\Local\Microsoft\WinGet\Packages\OpenJS.NodeJS.LTS_Microsoft.Winget.Source_8wekyb3d8bbwe\node-v24.16.0-win-x64\node.exe"
if not exist %NODE% set NODE=node

echo Starting the GTA VI preservation archive...
start "GTAVI Preservation Servers" %NODE% launcher.js
timeout /t 2 >nul
start "" "http://localhost:8080"
echo.
echo  Landing page opening at http://localhost:8080
echo  Close the "GTAVI Preservation Servers" window to stop everything.
echo.
