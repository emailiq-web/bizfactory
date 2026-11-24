@echo off
title BizFactory App
cd /d "%~dp0"

:menu
cls
echo.
echo   ██████╗ ██╗███████╗███████╗ █████╗  ██████╗████████╗ ██████╗ ██████╗ ██╗   ██╗
echo   ██╔══██╗██║╚══███╔╝██╔════╝██╔══██╗██╔════╝╚══██╔══╝██╔═══██╗██╔══██╗╚██╗ ██╔╝
echo   ██████╔╝██║  ███╔╝ █████╗  ███████║██║        ██║   ██║   ██║██████╔╝ ╚████╔╝
echo   ██╔══██╗██║ ███╔╝  ██╔══╝  ██╔══██║██║        ██║   ██║   ██║██╔══██╗  ╚██╔╝
echo   ██████╔╝██║███████╗██║     ██║  ██║╚██████╗   ██║   ╚██████╔╝██║  ██║   ██║
echo   ╚═════╝ ╚═╝╚══════╝╚═╝     ╚═╝  ╚═╝ ╚═════╝   ╚═╝    ╚═════╝ ╚═╝  ╚═╝   ╚═╝
echo.
echo   AI E-Commerce Empire Builder
echo   ============================================
echo.
echo   1) Installation complete + demarrage
echo   2) Demarrer backend (port 3001)
echo   3) Demarrer frontend (port 5173)
echo   4) Demarrer les DEUX (recommande)
echo   5) Arreter tous les services
echo   6) Menu PowerShell avance
echo.
echo   Q) Quitter
echo.

set /p choix="Choix: "

if "%choix%"=="1" (
    echo.
    echo Installation en cours...
    call npm install
    if exist server\ (
        cd server
        call npm install
        cd ..
    )
    echo Demarrage...
    start http://localhost:5173
    start /B npx tsx server\src\index.ts 2>nul
    call npm run dev
    goto menu
)
if "%choix%"=="2" (
    echo Demarrage backend...
    start /B npx tsx server\src\index.ts 2>nul
    timeout /t 2 >nul
    goto menu
)
if "%choix%"=="3" (
    echo Demarrage frontend...
    start http://localhost:5173
    call npm run dev
    goto menu
)
if "%choix%"=="4" (
    echo Demarrage backend + frontend...
    start /B npx tsx server\src\index.ts 2>nul
    timeout /t 2 >nul
    start http://localhost:5173
    call npm run dev
    goto menu
)
if "%choix%"=="5" (
    echo Arret des services...
    taskkill /F /IM node.exe 2>nul
    timeout /t 2 >nul
    goto menu
)
if "%choix%"=="6" (
    powershell -ExecutionPolicy Bypass -File installer.ps1
    goto menu
)
if /i "%choix%"=="Q" exit /b

goto menu
