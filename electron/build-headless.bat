@echo off
setlocal enabledelayedexpansion

REM ============================================================
REM  CN Agent HEADLESS — Build, Package & Upload automatico
REM  Pacchetto minimale: portable Node.js + NSSM + *.cjs
REM  Footprint atteso: ~50-60 MB, RAM ~40-50 MB
REM  Esegui come Amministratore nella cartella electron\
REM ============================================================

REM --- Bootstrap PATH ---
if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
if exist "%AppData%\npm\npm.cmd" set "PATH=%AppData%\npm;%PATH%"
if exist "%ProgramFiles(x86)%\NSIS\makensis.exe" set "PATH=%ProgramFiles(x86)%\NSIS;%PATH%"
if exist "%ProgramFiles%\NSIS\makensis.exe" set "PATH=%ProgramFiles%\NSIS;%PATH%"

REM --- Configurazione ---
set SUPABASE_URL=https://rfkvdqxtgozshtmypwis.supabase.co
set SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJma3ZkcXh0Z296c2h0bXlwd2lzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc2MjIxNzUsImV4cCI6MjA4MzE5ODE3NX0.dWU3uqpVbaVwXq-iwgXliy1ahfJsKeEtX_o-3TIylNM
set BUCKET=agent-releases
set CHANNEL=stable
set NODE_VERSION=20.18.1

REM --- Versione ---
for /f "tokens=2 delims='" %%a in ('findstr APP_VERSION version.cjs') do set VERSION=%%a
if "%VERSION%"=="" (
    echo [ERRORE] Impossibile leggere version.cjs
    pause & exit /b 1
)

echo.
echo ====================================================
echo  CN Agent HEADLESS Build Pipeline v%VERSION%
echo ====================================================
echo.

REM --- Step 1: npm install produzione ---
echo [1/7] npm install (solo runtime deps)...
call npm.cmd install --omit=dev --no-audit --no-fund
if errorlevel 1 (
    echo [ERRORE] npm install fallito!
    pause & exit /b 1
)

REM --- Step 2: Prepara staging headless ---
echo [2/7] Preparazione staging headless...
set STAGE=release\CN-Agent-Headless-win32-x64
if exist "%STAGE%" rmdir /s /q "%STAGE%"
mkdir "%STAGE%"
mkdir "%STAGE%\app"
mkdir "%STAGE%\runtime"
mkdir "%STAGE%\logs"
mkdir "%STAGE%\web-admin-static"

REM Copia file .cjs e assets
xcopy /y *.cjs "%STAGE%\app\" >nul
xcopy /y /e /i snmp-parsers "%STAGE%\app\snmp-parsers" >nul
xcopy /y /e /i assets "%STAGE%\app\assets" >nul 2>nul
xcopy /y /e /i web-admin-static "%STAGE%\web-admin-static" >nul
xcopy /y /e /i node_modules "%STAGE%\app\node_modules" >nul
copy /y package.json "%STAGE%\app\package.json" >nul

REM --- Pulizia node_modules: rimuovi test/docs/typescript per ridurre footprint ---
echo       Pulizia node_modules (test/docs/markdown)...
for /d /r "%STAGE%\app\node_modules" %%D in (test tests __tests__ docs example examples .github) do (
    if exist "%%D" rmdir /s /q "%%D" 2>nul
)
del /s /q "%STAGE%\app\node_modules\*.md" 2>nul >nul
del /s /q "%STAGE%\app\node_modules\*.markdown" 2>nul >nul
del /s /q "%STAGE%\app\node_modules\*.ts" 2>nul >nul
del /s /q "%STAGE%\app\node_modules\*.map" 2>nul >nul
del /s /q "%STAGE%\app\node_modules\.eslintrc*" 2>nul >nul
del /s /q "%STAGE%\app\node_modules\.prettierrc*" 2>nul >nul
copy /y LICENSE.txt "%STAGE%\LICENSE.txt" >nul 2>nul
copy /y installer-assets\cn-solution.ico "%STAGE%\cn-solution.ico" >nul 2>nul
copy /y installer-assets\repair-service.bat "%STAGE%\repair-service.bat" >nul 2>nul

echo       OK - File copiati

REM --- Step 3: Download portable Node.js ---
echo [3/7] Download Node.js %NODE_VERSION% portable...
set NODE_ZIP=node-v%NODE_VERSION%-win-x64.zip
set NODE_URL=https://nodejs.org/dist/v%NODE_VERSION%/%NODE_ZIP%

if not exist "cache\%NODE_ZIP%" (
    if not exist "cache" mkdir cache
    curl -L -o "cache\%NODE_ZIP%" "%NODE_URL%"
    if errorlevel 1 (
        echo [ERRORE] Download Node.js fallito!
        pause & exit /b 1
    )
)

powershell -command "Expand-Archive -Path 'cache\%NODE_ZIP%' -DestinationPath 'cache\node-tmp' -Force"
REM IMPORTANTE: usare \* sulla sorgente per copiare il CONTENUTO (node.exe, npm, ecc.)
REM nella cartella runtime\, non la sotto-cartella node-vX.Y.Z-win-x64\
xcopy /y /e /i "cache\node-tmp\node-v%NODE_VERSION%-win-x64\*" "%STAGE%\runtime\" >nul
rmdir /s /q "cache\node-tmp"
if not exist "%STAGE%\runtime\node.exe" (
    echo [ERRORE] node.exe non in %STAGE%\runtime - layout zip Node.js inatteso
    pause ^& exit /b 1
)
echo       OK - Node.js bundle: %STAGE%\runtime\node.exe

REM --- Step 4: Download NSSM ---
echo [4/7] Download NSSM (service manager)...
REM Verifica integrità dello zip; se < 100 KB lo riscarica (ultimo download fallito/redirect)
set NSSM_OK=0
if exist "cache\nssm.zip" (
    for %%F in ("cache\nssm.zip") do if %%~zF GTR 102400 set NSSM_OK=1
)
if "%NSSM_OK%"=="0" (
    echo       Download NSSM da nssm.cc...
    del /f /q "cache\nssm.zip" 2>nul
    rmdir /s /q "cache\nssm-extracted" 2>nul
    curl -fL --retry 3 --retry-delay 2 -o "cache\nssm.zip" "https://nssm.cc/release/nssm-2.24.zip"
    if errorlevel 1 (
        echo       Mirror primario fallito, provo GitHub mirror...
        curl -fL --retry 3 -o "cache\nssm.zip" "https://github.com/kirillkovalenko/nssm/releases/download/v2.24-101-g897c7ad/nssm-2.24-101-g897c7ad.zip"
    )
    for %%F in ("cache\nssm.zip") do if %%~zF LSS 102400 (
        echo [ERRORE] Download NSSM fallito - file %%~zF byte
        pause & exit /b 1
    )
)
if exist "cache\nssm-extracted" rmdir /s /q "cache\nssm-extracted"
powershell -command "Expand-Archive -Path 'cache\nssm.zip' -DestinationPath 'cache\nssm-extracted' -Force"
if errorlevel 1 (
    echo [ERRORE] Estrazione NSSM zip fallita - zip corrotto
    del /f /q "cache\nssm.zip"
    pause & exit /b 1
)
REM Cerca nssm.exe (preferenza per win64) tramite PowerShell — for /r non gestisce sub-path nel pattern
set NSSM_FOUND=
for /f "usebackq delims=" %%F in (`powershell -NoProfile -Command "Get-ChildItem -Path 'cache\nssm-extracted' -Recurse -Filter nssm.exe | Sort-Object { if ($_.FullName -match 'win64') { 0 } else { 1 } } | Select-Object -First 1 -ExpandProperty FullName"`) do (
    set "NSSM_FOUND=%%F"
)
if not defined NSSM_FOUND (
    echo [ERRORE] nssm.exe non trovato nello zip estratto
    dir /s /b "cache\nssm-extracted" 2>nul
    pause & exit /b 1
)
echo       Trovato: %NSSM_FOUND%
copy /y "%NSSM_FOUND%" "%STAGE%\nssm.exe" >nul
REM Verifica che nssm.exe sia effettivamente presente prima di NSIS
if not exist "%STAGE%\nssm.exe" (
    echo [ERRORE] nssm.exe non copiato in %STAGE%
    pause ^& exit /b 1
)
for %%F in ("%STAGE%\nssm.exe") do (
    if %%~zF LSS 50000 (
        echo [ERRORE] nssm.exe troppo piccolo: %%~zF byte
        pause ^& exit /b 1
    )
    echo       NSSM verificato: %%~zF byte in %STAGE%\nssm.exe
)
echo       OK - NSSM bundled

REM --- Step 5: Launcher wrapper (cn-agent.bat + cn-agent.exe via batch-to-exe non necessario) ---
echo [5/7] Creo launcher wrapper...
(
    echo @echo off
    echo setlocal
    echo set ROOT=%%~dp0
    echo "%%ROOT%%runtime\node.exe" "%%ROOT%%app\service-runner.cjs" %%*
) > "%STAGE%\cn-agent.bat"

(
    echo @echo off
    echo setlocal
    echo set ROOT=%%~dp0
    echo start "" "http://127.0.0.1:17001"
) > "%STAGE%\open-dashboard.bat"

echo       OK - Launchers pronti

REM --- Step 6: Compila installer NSIS headless ---
echo [6/7] Compilazione installer NSIS v%VERSION%...
where makensis >nul 2>&1
if errorlevel 1 (
    echo [ERRORE] makensis non trovato! https://nsis.sourceforge.io/Download
    pause & exit /b 1
)
makensis /DPRODUCT_VERSION=%VERSION% headless.nsi
if errorlevel 1 (
    echo [ERRORE] Compilazione NSIS fallita!
    pause & exit /b 1
)

set EXE_FILE=CN-Agent-Headless-Setup-%VERSION%.exe
if not exist "%EXE_FILE%" (
    echo [ERRORE] %EXE_FILE% non creato!
    pause & exit /b 1
)
echo       OK - %EXE_FILE% creato

REM --- Step 7: Checksum + Upload + DB ---
echo [7/7] Checksum SHA-256 + upload...
for /f "tokens=1" %%h in ('certutil -hashfile "%EXE_FILE%" SHA256 ^| findstr /v "hash SHA"') do (
    set CHECKSUM=%%h
    goto :got_hash
)
:got_hash
for %%F in ("%EXE_FILE%") do set FILE_SIZE=%%~zF
set /a FILE_SIZE_MB=%FILE_SIZE% / 1048576
echo       Dimensione: %FILE_SIZE_MB% MB
echo       SHA-256: %CHECKSUM%

REM Upload versionato
curl -s -X POST "%SUPABASE_URL%/storage/v1/object/%BUCKET%/%EXE_FILE%" ^
  -H "Authorization: Bearer %SUPABASE_ANON_KEY%" ^
  -H "apikey: %SUPABASE_ANON_KEY%" ^
  -H "Content-Type: application/octet-stream" ^
  -H "x-upsert: true" ^
  --data-binary "@%EXE_FILE%" > nul

REM Upload latest
curl -s -X POST "%SUPABASE_URL%/storage/v1/object/%BUCKET%/CN-Agent-Headless-Setup-latest.exe" ^
  -H "Authorization: Bearer %SUPABASE_ANON_KEY%" ^
  -H "apikey: %SUPABASE_ANON_KEY%" ^
  -H "Content-Type: application/octet-stream" ^
  -H "x-upsert: true" ^
  --data-binary "@%EXE_FILE%" > nul

echo       OK - Upload completato

REM --- Registra versione headless nel DB ---
set DOWNLOAD_URL=%SUPABASE_URL%/storage/v1/object/public/%BUCKET%/%EXE_FILE%

curl -s -X PATCH "%SUPABASE_URL%/rest/v1/agent_versions?channel=eq.%CHANNEL%&is_latest=eq.true" ^
  -H "Authorization: Bearer %SUPABASE_ANON_KEY%" ^
  -H "apikey: %SUPABASE_ANON_KEY%" ^
  -H "Content-Type: application/json" ^
  -H "Prefer: return=minimal" ^
  -d "{\"is_latest\": false}" > nul

curl -s -X POST "%SUPABASE_URL%/rest/v1/agent_versions" ^
  -H "Authorization: Bearer %SUPABASE_ANON_KEY%" ^
  -H "apikey: %SUPABASE_ANON_KEY%" ^
  -H "Content-Type: application/json" ^
  -H "Prefer: return=minimal" ^
  -d "{\"version\": \"%VERSION%\", \"channel\": \"%CHANNEL%\", \"is_latest\": true, \"download_url\": \"%DOWNLOAD_URL%\", \"checksum_sha256\": \"%CHECKSUM%\", \"file_size_bytes\": %FILE_SIZE%, \"release_notes\": \"v%VERSION% - Auto-start servizio fix + pre-attivazione CLI installer (/CODE=XXXXXXXX) + readiness check dashboard. L'installer attende che /api/health risponda prima di aprire il browser; il service-runner consuma activation.json automaticamente al primo boot.\"}" > nul

echo       OK - Database aggiornato

echo.
echo ====================================================
echo  HEADLESS BUILD COMPLETATA!
echo ====================================================
echo.
echo  Versione:  %VERSION% (headless)
echo  File:      %EXE_FILE%
echo  Checksum:  %CHECKSUM%
echo  Dimensione: %FILE_SIZE_MB% MB
echo  Download:  %DOWNLOAD_URL%
echo.
echo  Gli agent Electron esistenti si migreranno
echo  automaticamente entro 6 ore tramite auto-update.
echo.
pause
