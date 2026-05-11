@echo off
REM ============================================================
REM CN Agent - Repair Service
REM
REM Reinstalla / ripara il servizio Windows "CN Agent Service"
REM gestito da NSSM con auto-restart on exit.
REM
REM Uso: tasto destro -> "Esegui come amministratore"
REM Path attesa installazione: C:\CN-Agent (junction creata dall'installer)
REM ============================================================

setlocal enableextensions

set "SVC=CN Agent Service"
set "ROOT=C:\CN-Agent"
set "NSSM=%ROOT%\nssm.exe"
set "NODE=%ROOT%\runtime\node.exe"
set "ENTRY=%ROOT%\app\service-runner.cjs"
set "WORKDIR=%ROOT%\app"
set "LOGDIR=%ROOT%\logs"

echo.
echo === CN Agent - Repair Service ===
echo.

REM 1) Verifica privilegi admin
net session >nul 2>&1
if errorlevel 1 (
  echo [ERRORE] Esegui questo script come amministratore.
  echo          Tasto destro -^> "Esegui come amministratore"
  pause
  exit /b 1
)

REM 2) Verifica che i file richiesti esistano
if not exist "%NSSM%" (
  echo [WARN] %NSSM% non trovato. Tento il download automatico da nssm.cc ...
  if not exist "%ROOT%" mkdir "%ROOT%" >nul 2>&1
  set "NSSM_TMP=%TEMP%\cnagent-nssm"
  if exist "%NSSM_TMP%" rmdir /s /q "%NSSM_TMP%" >nul 2>&1
  mkdir "%NSSM_TMP%" >nul 2>&1

  echo    -^> download nssm-2.24.zip ...
  curl -fL --retry 3 --retry-delay 2 -o "%NSSM_TMP%\nssm.zip" "https://nssm.cc/release/nssm-2.24.zip"
  if errorlevel 1 (
    echo    -^> mirror primario fallito, provo GitHub mirror ...
    curl -fL --retry 3 -o "%NSSM_TMP%\nssm.zip" "https://github.com/kirillkovalenko/nssm/releases/download/v2.24-101-g897c7ad/nssm-2.24-101-g897c7ad.zip"
  )
  if not exist "%NSSM_TMP%\nssm.zip" (
    echo [ERRORE] Impossibile scaricare NSSM. Verifica connessione/proxy/antivirus.
    pause
    exit /b 2
  )

  echo    -^> estrazione ...
  powershell -NoProfile -Command "Expand-Archive -Path '%NSSM_TMP%\nssm.zip' -DestinationPath '%NSSM_TMP%\out' -Force" >nul 2>&1
  if errorlevel 1 ( echo [ERRORE] Estrazione zip NSSM fallita. & pause & exit /b 2 )

  set "NSSM_FOUND="
  for /r "%NSSM_TMP%\out" %%F in (win64\nssm.exe) do (
    if not defined NSSM_FOUND set "NSSM_FOUND=%%F"
  )
  if not defined NSSM_FOUND (
    echo [ERRORE] nssm.exe non trovato nello zip estratto.
    pause
    exit /b 2
  )

  copy /y "%NSSM_FOUND%" "%NSSM%" >nul
  if not exist "%NSSM%" (
    echo [ERRORE] Copia di nssm.exe in %NSSM% fallita.
    echo          Probabile blocco antivirus. Aggiungi %ROOT% alle esclusioni e riprova.
    pause
    exit /b 2
  )
  echo    OK - nssm.exe installato in %NSSM%
  rmdir /s /q "%NSSM_TMP%" >nul 2>&1
)
if not exist "%NODE%" ( echo [ERRORE] %NODE% non trovato. & pause & exit /b 2 )
if not exist "%ENTRY%" ( echo [ERRORE] %ENTRY% non trovato. & pause & exit /b 2 )
if not exist "%LOGDIR%" mkdir "%LOGDIR%"

REM 3) Termina eventuali node.exe orfani (avviati a mano)
echo [1/5] Termino eventuali processi node.exe orfani dell'agent...
for /f "tokens=2 delims=," %%P in ('tasklist /FI "IMAGENAME eq node.exe" /FO csv /NH 2^>nul') do (
  for /f "tokens=*" %%C in ('wmic process where "ProcessId=%%~P" get CommandLine /value 2^>nul ^| find "service-runner.cjs"') do (
    echo    -^> kill node.exe PID %%~P
    taskkill /PID %%~P /F >nul 2>&1
  )
)

REM 4) Stop/remove servizio esistente (idempotente)
echo [2/5] Rimuovo eventuale servizio esistente...
sc stop "%SVC%" >nul 2>&1
timeout /t 3 >nul
"%NSSM%" remove "%SVC%" confirm >nul 2>&1
timeout /t 1 >nul

REM 5) Reinstalla servizio NSSM con auto-restart
echo [3/5] Installo servizio "%SVC%"...
"%NSSM%" install "%SVC%" "%NODE%" "%ENTRY%"
if errorlevel 1 ( echo [ERRORE] nssm install fallito. & pause & exit /b 3 )

"%NSSM%" set "%SVC%" DisplayName "CN Agent - Monitoraggio Stampanti (Headless)"
"%NSSM%" set "%SVC%" Description "Servizio di monitoraggio SNMP headless - Dashboard http://127.0.0.1:17001"
"%NSSM%" set "%SVC%" Start SERVICE_DELAYED_AUTO_START
"%NSSM%" set "%SVC%" AppDirectory "%WORKDIR%"
"%NSSM%" set "%SVC%" AppStdout "%LOGDIR%\service-stdout.log"
"%NSSM%" set "%SVC%" AppStderr "%LOGDIR%\service-stderr.log"
"%NSSM%" set "%SVC%" AppRotateFiles 1
"%NSSM%" set "%SVC%" AppRotateBytes 5242880
"%NSSM%" set "%SVC%" AppRestartDelay 10000
"%NSSM%" set "%SVC%" AppExit Default Restart
"%NSSM%" set "%SVC%" AppEnvironmentExtra "CN_AGENT_MODE=headless"

REM 6) Avvia servizio e attendi RUNNING
echo [4/5] Avvio servizio...
sc start "%SVC%" >nul

set /a tries=0
:wait_running
timeout /t 2 >nul
sc query "%SVC%" | find "RUNNING" >nul
if not errorlevel 1 goto running_ok
set /a tries+=1
if %tries% lss 10 goto wait_running

echo [WARN] Servizio non in RUNNING entro 20s. Controlla %LOGDIR%\service-stderr.log
goto health

:running_ok
echo    OK - Servizio in stato RUNNING.

:health
REM 7) Health check dashboard
echo [5/5] Verifica dashboard http://127.0.0.1:17001 ...
set /a tries=0
:wait_health
timeout /t 2 >nul
curl -s -o NUL -w "%%{http_code}" --max-time 2 http://127.0.0.1:17001/api/health > "%TEMP%\cnagent_health.txt" 2>nul
set /p HTTP_CODE=<"%TEMP%\cnagent_health.txt"
del "%TEMP%\cnagent_health.txt" >nul 2>&1
if "%HTTP_CODE%"=="200" goto health_ok
set /a tries+=1
if %tries% lss 15 goto wait_health

echo [WARN] Dashboard non risponde. Controlla %LOGDIR%\service-stderr.log
goto end

:health_ok
echo    OK - Dashboard attiva.

:end
echo.
echo === Repair completato ===
echo Apri http://127.0.0.1:17001 per verificare lo stato.
echo.
pause
endlocal