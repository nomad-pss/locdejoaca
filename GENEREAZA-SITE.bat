@echo off
rem ==================================================================
rem  Kastelul Vesel - regenereaza o singura data datele site-ului
rem  (gen/continut.json si pozele optimizate din gen/img/)
rem ==================================================================
chcp 65001 >nul
title Kastelul Vesel - generare date
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  ❌ Node.js nu este instalat. Descarcă-l de la https://nodejs.org ^(varianta LTS^).
  echo.
  pause
  exit /b 1
)

if not exist "node_modules\sharp\" call npm install
if not exist "node_modules\yaml\" call npm install

echo.
echo  ⚙  Generez datele site-ului...
echo.
node scripts\genereaza.mjs
if errorlevel 1 (
  echo.
  echo  ❌ Generarea a eșuat – vezi mesajul de mai sus.
) else (
  echo.
  echo  ✅ Gata! Datele sunt la zi.
)
echo.
pause
