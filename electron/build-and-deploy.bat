@echo off
setlocal enabledelayedexpansion

REM ============================================================
REM  CN Agent — Build, Package & Upload automatico
REM  Esegui come Amministratore nella cartella electron\
REM ============================================================

REM --- Bootstrap PATH per Node.js / npm / npx / NSIS ---
if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
if exist "%ProgramFiles(x86)%\nodejs\node.exe" set "PATH=%ProgramFiles(x86)%\nodejs;%PATH%"
if exist "%AppData%\npm\npm.cmd" set "PATH=%AppData%\npm;%PATH%"
if exist "%ProgramFiles(x86)%\NSIS\makensis.exe" set "PATH=%ProgramFiles(x86)%\NSIS;%ProgramFiles(x86)%\NSIS\Bin;%PATH%"
if exist "%ProgramFiles%\NSIS\makensis.exe" set "PATH=%ProgramFiles%\NSIS;%ProgramFiles%\NSIS\Bin;%PATH%"

REM --- Configurazione ---
set SUPABASE_URL=https://rfkvdqxtgozshtmypwis.supabase.co
set SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJma3ZkcXh0Z296c2h0bXlwd2lzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc2MjIxNzUsImV4cCI6MjA4MzE5ODE3NX0.dWU3uqpVbaVwXq-iwgXliy1ahfJsKeEtX_o-3TIylNM
set BUCKET=agent-releases
set CHANNEL=stable

REM --- Leggi versione da version.cjs ---
for /f "tokens=2 delims='" %%a in ('findstr APP_VERSION version.cjs') do set VERSION=%%a
if "%VERSION%"=="" (
    echo [ERRORE] Impossibile leggere la versione da version.cjs
    pause & exit /b 1
)
echo.
echo ====================================================
echo  CN Agent Build Pipeline v%VERSION%
echo ====================================================
echo.

REM --- Step 1: Package con Electron Packager ---
echo [1/6] Packaging Electron app...
where node >nul 2>&1
if errorlevel 1 (
    echo [ERRORE] Node.js non trovato nel PATH. Installa Node.js LTS oppure riapri il terminale.
    pause & exit /b 1
)
where npm >nul 2>&1
if errorlevel 1 (
    echo [ERRORE] npm non trovato nel PATH. Verifica l'installazione di Node.js.
    pause & exit /b 1
)
call npm.cmd install
if errorlevel 1 (
    echo [ERRORE] npm install fallito!
    pause & exit /b 1
)
call npx.cmd @electron/packager . CN-Agent --platform=win32 --arch=x64 --out=release --overwrite --ignore=release --ignore=node_modules/.cache
if errorlevel 1 (
    echo [ERRORE] Electron Packager fallito!
    pause & exit /b 1
)
echo       OK - Package creato in release\CN-Agent-win32-x64\

REM --- Step 2: Compila installer NSIS con versione corretta ---
echo [2/6] Compilazione installer NSIS v%VERSION%...
where makensis >nul 2>&1
if errorlevel 1 (
    echo [ERRORE] makensis non trovato! Installa NSIS: https://nsis.sourceforge.io/Download
    echo          Dopo l'installazione, aggiungi NSIS al PATH di sistema.
    pause & exit /b 1
)
makensis /DPRODUCT_VERSION=%VERSION% installer.nsi
if errorlevel 1 (
    echo [ERRORE] Compilazione NSIS fallita!
    pause & exit /b 1
)
if errorlevel 1 (
    echo [ERRORE] Compilazione NSIS fallita!
    pause & exit /b 1
)

set EXE_FILE=CN-Agent-Setup-%VERSION%.exe
if not exist "%EXE_FILE%" (
    echo [ERRORE] File %EXE_FILE% non trovato dopo la compilazione!
    pause & exit /b 1
)
echo       OK - %EXE_FILE% creato

REM --- Step 4: Calcola SHA-256 checksum ---
echo [4/6] Calcolo checksum SHA-256...
for /f "tokens=1" %%h in ('certutil -hashfile "%EXE_FILE%" SHA256 ^| findstr /v "hash SHA"') do (
    set CHECKSUM=%%h
    goto :got_hash
)
:got_hash
echo       OK - SHA-256: %CHECKSUM%

REM --- Step 5: Calcola dimensione file ---
for %%F in ("%EXE_FILE%") do set FILE_SIZE=%%~zF
set /a FILE_SIZE_MB=%FILE_SIZE% / 1048576
echo       Dimensione: %FILE_SIZE_MB% MB (%FILE_SIZE% bytes)

REM --- Step 6: Upload su Supabase Storage ---
echo [5/6] Upload %EXE_FILE% su storage...

REM Upload con nome versionato
curl -s -X POST "%SUPABASE_URL%/storage/v1/object/%BUCKET%/%EXE_FILE%" ^
  -H "Authorization: Bearer %SUPABASE_ANON_KEY%" ^
  -H "apikey: %SUPABASE_ANON_KEY%" ^
  -H "Content-Type: application/octet-stream" ^
  -H "x-upsert: true" ^
  --data-binary "@%EXE_FILE%" > nul
if errorlevel 1 (
    echo [ERRORE] Upload fallito!
    pause & exit /b 1
)

REM Upload anche come "latest"
curl -s -X POST "%SUPABASE_URL%/storage/v1/object/%BUCKET%/CN-Agent-Setup-latest.exe" ^
  -H "Authorization: Bearer %SUPABASE_ANON_KEY%" ^
  -H "apikey: %SUPABASE_ANON_KEY%" ^
  -H "Content-Type: application/octet-stream" ^
  -H "x-upsert: true" ^
  --data-binary "@%EXE_FILE%" > nul

echo       OK - Upload completato

REM --- Step 6: Aggiorna tabella agent_versions ---
echo [6/6] Aggiorno database versioni...

set DOWNLOAD_URL=%SUPABASE_URL%/storage/v1/object/public/%BUCKET%/%EXE_FILE%

REM Imposta is_latest=false per le versioni precedenti dello stesso canale
curl -s -X PATCH "%SUPABASE_URL%/rest/v1/agent_versions?channel=eq.%CHANNEL%&is_latest=eq.true" ^
  -H "Authorization: Bearer %SUPABASE_ANON_KEY%" ^
  -H "apikey: %SUPABASE_ANON_KEY%" ^
  -H "Content-Type: application/json" ^
  -H "Prefer: return=minimal" ^
  -d "{\"is_latest\": false}" > nul

REM Inserisci nuova versione
curl -s -X POST "%SUPABASE_URL%/rest/v1/agent_versions" ^
  -H "Authorization: Bearer %SUPABASE_ANON_KEY%" ^
  -H "apikey: %SUPABASE_ANON_KEY%" ^
  -H "Content-Type: application/json" ^
  -H "Prefer: return=minimal" ^
  -d "{\"version\": \"%VERSION%\", \"channel\": \"%CHANNEL%\", \"is_latest\": true, \"download_url\": \"%DOWNLOAD_URL%\", \"checksum_sha256\": \"%CHECKSUM%\", \"file_size_bytes\": %FILE_SIZE%, \"release_notes\": \"v%VERSION% - Enterprise Epson OID (duplex, scan, copy, fax, cartridge lifecycle, device status hex), normalizzazione ink level speciali (110/105), parser .27/.28/.44 subtree\"}" > nul

echo       OK - Database aggiornato

echo.
echo ====================================================
echo  BUILD COMPLETATA!
echo ====================================================
echo.
echo  Versione:  %VERSION%
echo  File:      %EXE_FILE%
echo  Checksum:  %CHECKSUM%
echo  Dimensione: %FILE_SIZE_MB% MB
echo  Download:  %DOWNLOAD_URL%
echo  Pagina:    https://crmcnsolution.lovable.app/download-agent
echo.
echo  Tutti gli agent installati si aggiorneranno
echo  automaticamente entro 6 ore.
echo.
pause
