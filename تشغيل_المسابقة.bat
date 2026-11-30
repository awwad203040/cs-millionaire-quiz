@echo off
chcp 65001 >nul
title تحدي العباقرة — من سيربح المليون في الحاسب
cd /d "%~dp0"

if exist "release\win-unpacked\تحدي العباقرة في الحاسب.exe" (
    start "" "release\win-unpacked\تحدي العباقرة في الحاسب.exe"
    exit
)

if not exist "dist\index.html" (
    call npm.cmd run build
)

start "" "%~dp0node_modules\.bin\electron.cmd" .
exit
