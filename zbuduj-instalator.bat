@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title Słuchaj Bażancie - budowanie instalatora

rem Buduje plik instalatora dla innych osób: release\Sluchaj-Bazancie-Setup-<wersja>.exe
rem Skrypty instalacyjne bibliotek są zablokowane jak w install.bat.
set npm_config_ignore_scripts=true
set npm_config_fund=false

echo.
echo  ==============================================
echo    Słuchaj Bażancie - budowanie instalatora
echo  ==============================================
echo.
echo  [1/2] Dociągam narzędzie do budowania instalatora...
call npm install --no-audit
if errorlevel 1 goto :fail

echo.
echo  [2/2] Buduję program i instalator (kilka minut)...
call npm run dist
if errorlevel 1 goto :fail

echo.
echo  Gotowe! Instalator jest w folderze "release".
start "" "%~dp0release"
echo.
pause
exit /b 0

:fail
echo.
echo  [!] Coś poszło nie tak. Zrób zrzut ekranu tego okna i wyślij go w czacie.
echo.
pause
exit /b 1
