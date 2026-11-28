@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title Pheasant

rem Uruchomienie ze skrótu (start.vbs) jest bez czarnego okna: parametr "cicho".
set "CICHO=%~1"

if not exist "node_modules\electron\dist\electron.exe" goto :brak

rem Skrót z ikoną na pulpicie i w tym folderze - tworzony raz.
if not exist ".skrot-pheasant" call :skrot

rem Samo electron.exe (np. stara przypięta ikonka) też ma otwierać program, a nie puste okno Electron.
node scripts\launcher.cjs >nul 2>nul

echo  Przygotowuję Pheasant...
call npm run build --silent >build.log 2>&1
if errorlevel 1 goto :blad

start "" "node_modules\electron\dist\electron.exe" .
exit /b 0

:brak
if "%CICHO%"=="cicho" (
  start "Pheasant" cmd /c "echo. & echo  Program nie jest jeszcze zainstalowany. Najpierw kliknij dwukrotnie install.bat & echo. & pause"
  exit /b 1
)
echo.
echo  [!] Program nie jest jeszcze zainstalowany.
echo      Najpierw kliknij dwukrotnie install.bat
echo.
pause
exit /b 1

:blad
if "%CICHO%"=="cicho" (
  start "" notepad "build.log"
  exit /b 1
)
echo.
echo  [!] Nie udało się zbudować programu. Szczegóły są w pliku build.log
echo      Zrób zrzut ekranu tego okna i wyślij go Claude.
echo.
type build.log
pause
exit /b 1

:skrot
powershell -NoProfile -Command "$n='Pheasant'; $w=New-Object -ComObject WScript.Shell; foreach($d in @([Environment]::GetFolderPath('Desktop'), (Get-Location).Path)){ $s=$w.CreateShortcut((Join-Path $d ($n+'.lnk'))); $s.TargetPath=(Join-Path $env:WINDIR 'System32\wscript.exe'); $s.Arguments='\"'+(Join-Path (Get-Location).Path 'start.vbs')+'\"'; $s.WorkingDirectory=(Get-Location).Path; $s.IconLocation=(Join-Path (Get-Location).Path 'assets\icon.ico'); $s.Description=$n; $s.Save() }" >nul 2>nul
if not errorlevel 1 echo utworzono>".skrot-pheasant"
exit /b 0
