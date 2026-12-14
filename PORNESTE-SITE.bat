@echo off
rem ==================================================================
rem  Kastelul Vesel - porneste site-ul local (dublu-click)
rem  Instaleaza dependentele daca lipsesc, genereaza datele, porneste
rem  serverul local cu regenerare automata si deschide browserul.
rem  Se opreste prin inchiderea ferestrei.
rem ==================================================================
chcp 65001 >nul
title Kastelul Vesel - site local (inchide fereastra pentru oprire)
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  ❌ Node.js nu este instalat pe acest calculator.
  echo     Descarcă-l de la https://nodejs.org ^(varianta LTS^), instalează-l,
  echo     apoi dă din nou dublu-click pe PORNESTE-SITE.bat.
  echo.
  pause
  exit /b 1
)

if not exist "node_modules\sharp\" goto instaleaza
if not exist "node_modules\yaml\" goto instaleaza
goto porneste

:instaleaza
echo.
echo  📦 Instalez programele necesare (doar prima dată, durează puțin)...
echo.
call npm install
if errorlevel 1 (
  echo.
  echo  ❌ Instalarea a eșuat. Verifică conexiunea la internet și încearcă din nou.
  echo.
  pause
  exit /b 1
)

:porneste
echo.
echo  🏰 Pornesc site-ul Kastelul Vesel...
echo.
node scripts\server.mjs --deschide
echo.
echo  Serverul s-a oprit.
pause
