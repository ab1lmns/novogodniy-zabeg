@echo off
chcp 65001 >nul
title Novogodniy Zabeg
cd /d "%~dp0"
if exist "node\node.exe" goto bundled
where node >nul 2>nul
if not errorlevel 1 goto system
echo Extract the whole ZIP archive first, then run this file again.
pause
exit /b 1
:bundled
"node\node.exe" server.cjs --tunnel
pause
exit /b
:system
node server.cjs --tunnel
pause
