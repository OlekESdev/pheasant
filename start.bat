@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title Słuchaj Bażancie

if not exist "node_modules\electron\dist\electron.exe" (
  echo.
  echo  [!] Program nie jest jeszcze zainstalowany.
  echo      Najpierw kliknij dwukrotnie install.bat
  echo.
  pause
  exit /b 1
)

echo  Przygotowuję Słuchaj Bażancie...
call npm run build --silent >build.log 2>&1
if errorlevel 1 (
  echo.
  echo  [!] Nie udało się zbudować programu. Szczegóły są w pliku build.log
  echo      Zrób zrzut ekranu tego okna i wyślij go Claude.
  echo.
  type build.log
  pause
  exit /b 1
)

start "" "node_modules\electron\dist\electron.exe" .
exit /b 0
