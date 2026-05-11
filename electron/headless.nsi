; CN Agent HEADLESS Installer — NSIS
; Pacchetto minimale: portable Node + NSSM + *.cjs
; Footprint: ~50-60 MB | RAM: ~40-50 MB
; Compile: makensis /DPRODUCT_VERSION=5.0.0 headless.nsi

!include "MUI2.nsh"
!include "FileFunc.nsh"
!include "WordFunc.nsh"

!define PRODUCT_NAME "CN Agent"
!ifndef PRODUCT_VERSION
  !define PRODUCT_VERSION "5.4.0"
!endif
!define PRODUCT_PUBLISHER "CN Solution"
!define PRODUCT_WEB_SITE "https://crmcnsolution.lovable.app"
!define PRODUCT_DIR_REGKEY "Software\Microsoft\Windows\CurrentVersion\App Paths\CN-Agent-Headless.exe"
!define PRODUCT_UNINST_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${PRODUCT_NAME}"
!define PRODUCT_UNINST_ROOT_KEY "HKLM"

Name "${PRODUCT_NAME} ${PRODUCT_VERSION} (Headless)"
OutFile "CN-Agent-Headless-Setup-${PRODUCT_VERSION}.exe"
InstallDir "$PROGRAMFILES64\CN Agent"
InstallDirRegKey HKLM "${PRODUCT_DIR_REGKEY}" ""
RequestExecutionLevel admin
ShowInstDetails show
ShowUnInstDetails show
SetCompressor /FINAL lzma
; Aumenta buffer per LZMA su alberi grandi (default 8 MB → 64 MB)
SetCompressorDictSize 64

!define MUI_ABORTWARNING

; ====== BRANDING CN Solution ======
!define MUI_ICON   "installer-assets\cn-solution.ico"
!define MUI_UNICON "installer-assets\cn-solution.ico"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_BITMAP        "installer-assets\header.bmp"
!define MUI_HEADERIMAGE_UNBITMAP      "installer-assets\header.bmp"
!define MUI_HEADERIMAGE_RIGHT
!define MUI_WELCOMEFINISHPAGE_BITMAP  "installer-assets\wizard.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "installer-assets\wizard.bmp"

!define MUI_WELCOMEPAGE_TITLE "Installazione ${PRODUCT_NAME} ${PRODUCT_VERSION}"
!define MUI_WELCOMEPAGE_TEXT "Versione HEADLESS (servizio Windows nativo).$\r$\n$\r$\nDimensioni ridotte: ~50 MB installati, ~50 MB di RAM.$\r$\nDashboard via browser: http://127.0.0.1:17001$\r$\n$\r$\nSe è presente una versione Electron precedente verrà automaticamente sostituita conservando attivazione e configurazione."
!define MUI_FINISHPAGE_RUN_TEXT "Apri dashboard locale"
!define MUI_FINISHPAGE_RUN "$INSTDIR\open-dashboard.bat"
!define MUI_FINISHPAGE_LINK "Visita il pannello di gestione"
!define MUI_FINISHPAGE_LINK_LOCATION "${PRODUCT_WEB_SITE}"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "Italian"
!insertmacro MUI_LANGUAGE "English"

; ====== Variabili globali per pre-attivazione CLI ======
Var ACTIVATION_CODE
Var SC_RUNNING
Var HEALTH_OK

; ====== Init: parse argomento CLI /CODE=XXXXXXXX ======
Function .onInit
  Push $R0
  Push $R1
  ${GetParameters} $R0
  ; Cerca /CODE= (case-insensitive) — usa GetOptions (FileFunc.nsh) che supporta /CODE=
  ClearErrors
  ${GetOptions} $R0 "/CODE=" $R1
  ${IfNot} ${Errors}
    StrCpy $ACTIVATION_CODE $R1
    DetailPrint "Codice di pre-attivazione rilevato (lunghezza=${__LINE__})."
  ${Else}
    StrCpy $ACTIVATION_CODE ""
  ${EndIf}
  Pop $R1
  Pop $R0
FunctionEnd

Section "Servizio CN Agent" SEC01
  SetOutPath "$INSTDIR"
  SetOverwrite on

  ; ====== MIGRAZIONE DA ELECTRON ======
  DetailPrint "Controllo versione Electron precedente..."
  nsExec::ExecToLog 'taskkill /IM CN-Agent.exe /F'
  nsExec::ExecToLog 'net stop "CN Agent Service"'
  Sleep 3000

  ; Preserva data dir (attivazione + DB locale) — NON toccare %APPDATA%\CN-Agent
  ; Electron salvava in %APPDATA%\CN-Agent\data — headless riutilizza la stessa path

  ; Rimuovi binari Electron vecchi (ma non la cartella resources\app perché la sovrascriveremo)
  Delete "$INSTDIR\CN-Agent.exe"
  Delete "$INSTDIR\*.dll"
  Delete "$INSTDIR\*.pak"
  Delete "$INSTDIR\*.bin"
  Delete "$INSTDIR\*.dat"
  Delete "$INSTDIR\icudtl.dat"
  Delete "$INSTDIR\v8_context_snapshot.bin"
  Delete "$INSTDIR\snapshot_blob.bin"
  Delete "$INSTDIR\LICENSE"
  Delete "$INSTDIR\LICENSES.chromium.html"
  RMDir /r "$INSTDIR\locales"
  RMDir /r "$INSTDIR\swiftshader"
  RMDir /r "$INSTDIR\resources\app"
  RMDir /r "$INSTDIR\resources"

  ; ====== INSTALLA HEADLESS ======
  ; NSIS 2.x ha un limite mmap interno (~100 MB) quando File /r aggrega
  ; troppi file in un'unica chiamata. Suddividiamo per sotto-cartella per
  ; restare sotto soglia ed evitare "error creating mmap".
  File "release\CN-Agent-Headless-win32-x64\*.bat"
  ; nssm.exe è critico per il servizio: usa File senza /nonfatal per fallire la build se assente
  File "release\CN-Agent-Headless-win32-x64\nssm.exe"
  File /nonfatal "release\CN-Agent-Headless-win32-x64\*.txt"
  File /nonfatal "release\CN-Agent-Headless-win32-x64\*.ico"
  SetOutPath "$INSTDIR\runtime"
  File /r "release\CN-Agent-Headless-win32-x64\runtime\*.*"
  SetOutPath "$INSTDIR\app"
  File /r "release\CN-Agent-Headless-win32-x64\app\*.*"
  SetOutPath "$INSTDIR\web-admin-static"
  File /r "release\CN-Agent-Headless-win32-x64\web-admin-static\*.*"
  SetOutPath "$INSTDIR"

  CreateDirectory "$INSTDIR\logs"

  ; ====== PRE-ATTIVAZIONE CLI: scrivi activation.json ======
  ${If} $ACTIVATION_CODE != ""
    DetailPrint "Pre-attivazione: scrivo activation.json per consumo automatico..."
    CreateDirectory "$INSTDIR\app"
    FileOpen $0 "$INSTDIR\app\activation.json" w
    FileWrite $0 '{"code":"$ACTIVATION_CODE","preactivated":true,"source":"installer-cli"}'
    FileClose $0
    DetailPrint "  OK - activation.json creato."
  ${Else}
    DetailPrint "Nessun /CODE=... fornito. Attivazione manuale richiesta dopo l'avvio."
  ${EndIf}

  ; ====== JUNCTION C:\CN-Agent (path senza spazi per NSSM) ======
  ; NSSM 2.24 ha un bug noto: ignora le quote in AppParameters quando il path contiene spazi.
  ; Workaround: creiamo un junction in C:\CN-Agent che punta a $INSTDIR.
  nsExec::ExecToLog 'cmd /c rmdir "C:\CN-Agent"'
  nsExec::ExecToLog 'cmd /c mklink /J "C:\CN-Agent" "$INSTDIR"'
  ; Verifica che la junction sia stata creata; se manca riprova
  IfFileExists "C:\CN-Agent\app\service-runner.cjs" junction_ok 0
    DetailPrint "[WARN] Junction C:\CN-Agent non creata al primo tentativo. Retry..."
    Sleep 1000
    nsExec::ExecToLog 'cmd /c mklink /J "C:\CN-Agent" "$INSTDIR"'
    IfFileExists "C:\CN-Agent\app\service-runner.cjs" junction_ok 0
      DetailPrint "[ERRORE] Impossibile creare junction C:\CN-Agent. Il servizio potrebbe non avviarsi."
  junction_ok:

  ; ====== INSTALLA SERVIZIO NSSM ======
  nsExec::ExecToLog '"$INSTDIR\nssm.exe" stop "CN Agent Service"'
  nsExec::ExecToLog '"$INSTDIR\nssm.exe" remove "CN Agent Service" confirm'
  Sleep 1000

  nsExec::ExecToLog '"$INSTDIR\nssm.exe" install "CN Agent Service" "C:\CN-Agent\runtime\node.exe"'
  nsExec::ExecToLog '"$INSTDIR\nssm.exe" set "CN Agent Service" AppParameters "C:\CN-Agent\app\service-runner.cjs"'
  nsExec::ExecToLog '"$INSTDIR\nssm.exe" set "CN Agent Service" DisplayName "CN Agent - Monitoraggio Stampanti (Headless)"'
  nsExec::ExecToLog '"$INSTDIR\nssm.exe" set "CN Agent Service" Description "Servizio di monitoraggio SNMP headless - Dashboard http://127.0.0.1:17001"'
  nsExec::ExecToLog '"$INSTDIR\nssm.exe" set "CN Agent Service" Start SERVICE_DELAYED_AUTO_START'
  nsExec::ExecToLog '"$INSTDIR\nssm.exe" set "CN Agent Service" AppDirectory "C:\CN-Agent\app"'
  nsExec::ExecToLog '"$INSTDIR\nssm.exe" set "CN Agent Service" AppStdout "C:\CN-Agent\logs\service-stdout.log"'
  nsExec::ExecToLog '"$INSTDIR\nssm.exe" set "CN Agent Service" AppStderr "C:\CN-Agent\logs\service-stderr.log"'
  nsExec::ExecToLog '"$INSTDIR\nssm.exe" set "CN Agent Service" AppRotateFiles 1'
  nsExec::ExecToLog '"$INSTDIR\nssm.exe" set "CN Agent Service" AppRotateBytes 5242880'
  nsExec::ExecToLog '"$INSTDIR\nssm.exe" set "CN Agent Service" AppRestartDelay 10000'
  nsExec::ExecToLog '"$INSTDIR\nssm.exe" set "CN Agent Service" AppExit Default Restart'
  nsExec::ExecToLog '"$INSTDIR\nssm.exe" set "CN Agent Service" AppEnvironmentExtra "CN_AGENT_MODE=headless"'

  ; Firewall — solo regole outbound necessarie all'agent
  ; NOTA: la dashboard locale 17001 è bound a 127.0.0.1 (loopback), il firewall
  ; di Windows non intercetta loopback quindi NON serve alcuna regola inbound.
  nsExec::ExecToLog 'netsh advfirewall firewall add rule name="CN Agent SNMP" dir=out protocol=udp remoteport=161 action=allow'
  nsExec::ExecToLog 'netsh advfirewall firewall add rule name="CN Agent HTTPS" dir=out protocol=tcp remoteport=443 action=allow'

  ; ====== AVVIO SERVIZIO con polling stato RUNNING ======
  DetailPrint "Avvio servizio (sc start + polling RUNNING, max 20s)..."
  nsExec::ExecToLog 'sc start "CN Agent Service"'
  StrCpy $SC_RUNNING "0"
  StrCpy $0 0
  sc_poll_loop:
    Sleep 2000
    IntOp $0 $0 + 1
    nsExec::ExecToStack 'cmd /c sc query "CN Agent Service" ^| findstr /C:"RUNNING"'
    Pop $1 ; exit code
    Pop $2 ; output
    ${If} $1 == 0
      StrCpy $SC_RUNNING "1"
      DetailPrint "  OK - Servizio in stato RUNNING (dopo $0 tentativi)."
      Goto sc_poll_done
    ${EndIf}
    ${If} $0 >= 10
      Goto sc_poll_done
    ${EndIf}
    Goto sc_poll_loop
  sc_poll_done:
  ${If} $SC_RUNNING != "1"
    DetailPrint "[WARN] Servizio non in RUNNING entro 20s. Verifica logs in C:\CN-Agent\logs\service-stderr.log"
  ${EndIf}

  ; ====== READINESS CHECK: poll http://127.0.0.1:17001/api/health (max 30s) ======
  DetailPrint "Verifica readiness dashboard locale (max 30s)..."
  StrCpy $HEALTH_OK "0"
  StrCpy $0 0
  health_loop:
    Sleep 2000
    IntOp $0 $0 + 1
    nsExec::ExecToStack 'cmd /c curl -s -o NUL -w "%%{http_code}" --max-time 2 http://127.0.0.1:17001/api/health'
    Pop $1 ; exit code
    Pop $2 ; http code in output
    ${If} $2 == "200"
      StrCpy $HEALTH_OK "1"
      DetailPrint "  OK - Dashboard pronta (http 200 dopo $0 tentativi)."
      Goto health_done
    ${EndIf}
    ${If} $0 >= 15
      Goto health_done
    ${EndIf}
    Goto health_loop
  health_done:
  ${If} $HEALTH_OK == "1"
    DetailPrint "Servizio avviato e dashboard pronta su http://127.0.0.1:17001"
  ${Else}
    DetailPrint "[WARN] Dashboard non risponde su /api/health. Controlla C:\CN-Agent\logs\service-stderr.log"
  ${EndIf}

  ; Shortcut menu start
  CreateDirectory "$SMPROGRAMS\${PRODUCT_NAME}"
  CreateShortCut "$SMPROGRAMS\${PRODUCT_NAME}\Dashboard CN Agent.lnk" "$INSTDIR\open-dashboard.bat" "" "$INSTDIR\open-dashboard.bat" 0 SW_SHOWMINIMIZED
  CreateShortCut "$SMPROGRAMS\${PRODUCT_NAME}\Ripara servizio (Admin).lnk" "$INSTDIR\repair-service.bat" "" "$INSTDIR\repair-service.bat" 0 SW_SHOWNORMAL
  CreateShortCut "$SMPROGRAMS\${PRODUCT_NAME}\Disinstalla.lnk" "$INSTDIR\uninst.exe"
SectionEnd

Section -Post
  WriteUninstaller "$INSTDIR\uninst.exe"
  WriteRegStr HKLM "${PRODUCT_DIR_REGKEY}" "" "$INSTDIR\runtime\node.exe"
  WriteRegStr ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}" "DisplayName" "$(^Name)"
  WriteRegStr ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}" "UninstallString" "$INSTDIR\uninst.exe"
  WriteRegStr ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}" "DisplayIcon" "$INSTDIR\cn-solution.ico"
  WriteRegStr ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}" "DisplayVersion" "${PRODUCT_VERSION}"
  WriteRegStr ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}" "URLInfoAbout" "${PRODUCT_WEB_SITE}"
  WriteRegStr ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}" "Publisher" "${PRODUCT_PUBLISHER}"
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  IntFmt $0 "0x%08X" $0
  WriteRegDWORD ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}" "EstimatedSize" "$0"
SectionEnd

Section Uninstall
  nsExec::ExecToLog 'net stop "CN Agent Service"'
  Sleep 2000
  nsExec::ExecToLog '"$INSTDIR\nssm.exe" remove "CN Agent Service" confirm'

  nsExec::ExecToLog 'netsh advfirewall firewall delete rule name="CN Agent SNMP"'
  nsExec::ExecToLog 'netsh advfirewall firewall delete rule name="CN Agent HTTPS"'
  nsExec::ExecToLog 'netsh advfirewall firewall delete rule name="CN Agent Web Admin"'

  DeleteRegKey ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}"
  DeleteRegKey HKLM "${PRODUCT_DIR_REGKEY}"

  RMDir /r "$SMPROGRAMS\${PRODUCT_NAME}"

  MessageBox MB_YESNO "Rimuovere anche log e dati locali (attivazione, DB)?" IDYES RemoveAll IDNO RemoveApp
  RemoveAll:
    RMDir /r "$INSTDIR"
    Goto Done
  RemoveApp:
    RMDir /r "$INSTDIR\app"
    RMDir /r "$INSTDIR\runtime"
    RMDir /r "$INSTDIR\web-admin-static"
    Delete "$INSTDIR\nssm.exe"
    Delete "$INSTDIR\*.bat"
    Delete "$INSTDIR\uninst.exe"
  Done:
    SetAutoClose true
SectionEnd
