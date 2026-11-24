@echo off
title BizFactory Launcher
cd /d "%~dp0"
cls

echo ============================================
echo        BIZFACTORY - DEMARRAGE RAPIDE
echo ============================================
echo.

:: Check if node_modules exists
if not exist "node_modules" (
    echo [1/3] Installation des dependances...
    call npm install
) else (
    echo [1/3] Dependances OK
)

:: Start backend
echo [2/3] Demarrage du backend (port 3001)...
start /B "BizFactory Backend" cmd /c "npx tsx server\src\index.ts"

:: Wait a moment
timeout /t 3 /nobreak >nul

:: Start frontend + open browser
echo [3/3] Demarrage du frontend (port 5173)...
start http://localhost:5173
echo.
echo ============================================
echo   BizFactory est pret !
echo   Frontend : http://localhost:5173
echo   Backend  : http://localhost:3001
echo ============================================
echo.
echo   Appuie sur Ctrl+C pour arreter les serveurs
echo.

npx vite --host

:: Cleanup on exit
echo Arret des serveurs...
taskkill /F /IM node.exe 2>nul
pause
