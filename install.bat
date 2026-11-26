@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title Słuchaj Bażancie - instalacja

rem Ustawienia npm na czas instalacji: blokada skryptów instalacyjnych bibliotek.
set npm_config_ignore_scripts=true
set npm_config_fund=false

echo.
echo  ==============================================
echo    Słuchaj Bażancie - instalacja
echo  ==============================================
echo.

rem --- 1. Node.js ---
where node >nul 2>nul
if errorlevel 1 (
  echo  [!] Nie znaleziono Node.js.
  echo      Zainstaluj wersję LTS ze strony https://nodejs.org
  echo      ^(zielony przycisk "LTS"^), uruchom komputer ponownie
  echo      i kliknij dwukrotnie install.bat jeszcze raz.
  goto :fail_nomsg
)
node -e "const [a,b]=process.versions.node.split('.').map(Number); process.exit(a>22||(a===22&&b>=12)?0:1)"
if errorlevel 1 (
  echo  [!] Masz za starą wersję Node.js. Zainstaluj aktualną wersję LTS z https://nodejs.org
  goto :fail_nomsg
)
for /f "delims=" %%v in ('node -v') do echo  [1/6] Node.js %%v - OK

rem --- 2. Biblioteki (dokładne wersje z package-lock.json, bez skryptów instalacyjnych) ---
echo  [2/6] Instaluję biblioteki... ^(to może potrwać kilka minut^)
call npm ci --no-fund --ignore-scripts
if errorlevel 1 goto :fail

rem --- 3. Electron (jedyny dozwolony krok instalacyjny, pobiera oficjalne wydanie) ---
echo  [3/6] Pobieram Electron ^(oficjalne wydanie, sprawdzana suma kontrolna^)...
call npm run electron:install
if errorlevel 1 goto :fail

rem --- 4. Budowanie ---
echo  [4/6] Buduję program...
call npm run build
if errorlevel 1 goto :fail
node scripts\launcher.cjs

rem --- 5. Testy ---
echo  [5/6] Uruchamiam testy...
call npm test
if errorlevel 1 goto :fail

rem --- 6. Raporty ---
echo  [6/6] Tworzę raporty bezpieczeństwa i licencji...
set REPORTS_OK=1
call npm run report:security
if errorlevel 1 set REPORTS_OK=0
call npm run report:licenses
if errorlevel 1 set REPORTS_OK=0

echo.
echo  ==============================================
if "%REPORTS_OK%"=="1" (
  echo    Gotowe! Raporty są czyste.
) else (
  echo    Program zainstalowany, ale raport wymaga uwagi.
  echo    Wyślij Claude zrzut ekranu tego okna.
)
echo    Teraz kliknij dwukrotnie start.bat
echo  ==============================================
echo.
pause
exit /b 0

:fail
echo.
echo  [!] Coś poszło nie tak w kroku powyżej.
echo      Zrób zrzut ekranu tego okna i wyślij go Claude.
:fail_nomsg
echo.
pause
exit /b 1
