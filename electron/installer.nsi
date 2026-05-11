; CN Agent Installer — NSIS Script
; Compile with: makensis installer.nsi
;
; This creates a professional MSI-like installer for CN Agent
; with auto-start, uninstaller, and proper registry entries.

!include "MUI2.nsh"
!include "FileFunc.nsh"
!include "nsDialogs.nsh"

; ——— Metadata ———
!define PRODUCT_NAME "CN Agent"
!ifndef PRODUCT_VERSION
  !define PRODUCT_VERSION "4.1.0"
!endif
!define PRODUCT_PUBLISHER "CN Solution"
!define PRODUCT_WEB_SITE "https://crmcnsolution.lovable.app"
!define PRODUCT_DIR_REGKEY "Software\Microsoft\Windows\CurrentVersion\App Paths\CN-Agent.exe"
!define PRODUCT_UNINST_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${PRODUCT_NAME}"
!define PRODUCT_UNINST_ROOT_KEY "HKLM"
!define PRODUCT_STARTUP_KEY "Software\Microsoft\Windows\CurrentVersion\Run"

; ——— Installer config ———
Name "${PRODUCT_NAME} ${PRODUCT_VERSION}"
OutFile "CN-Agent-Setup-${PRODUCT_VERSION}.exe"
InstallDir "$PROGRAMFILES64\CN Agent"
InstallDirRegKey HKLM "${PRODUCT_DIR_REGKEY}" ""
RequestExecutionLevel admin
ShowInstDetails show
ShowUnInstDetails show
SetCompressor /FINAL lzma
; Per build veloci in sviluppo, commenta la riga sopra e usa:
; SetCompress off

; ——— MUI Settings ———
!define MUI_ABORTWARNING
!define MUI_ICON "resources\app\icon.ico"
!define MUI_UNICON "resources\app\icon.ico"
!define MUI_WELCOMEPAGE_TITLE "Installazione ${PRODUCT_NAME}"
!define MUI_WELCOMEPAGE_TEXT "Questo programma installerà ${PRODUCT_NAME} ${PRODUCT_VERSION} sul tuo computer.$\r$\n$\r$\nCN Agent monitora automaticamente le stampanti di rete e invia i dati al pannello di gestione.$\r$\n$\r$\nClicca Avanti per continuare."
!define MUI_FINISHPAGE_RUN "$INSTDIR\CN-Agent.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Avvia ${PRODUCT_NAME} ora"
!define MUI_FINISHPAGE_LINK "Visita il pannello di gestione"
!define MUI_FINISHPAGE_LINK_LOCATION "${PRODUCT_WEB_SITE}"

; ——— Pages ———
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_LICENSE "LICENSE.txt"
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

; Uninstaller pages
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

; ——— Languages ———
!insertmacro MUI_LANGUAGE "Italian"
!insertmacro MUI_LANGUAGE "English"

; ——— Install Section ———
Section "Programma principale" SEC01
  SetOutPath "$INSTDIR"
  SetOverwrite on

  ; Stop existing service/process
  nsExec::ExecToLog 'taskkill /IM CN-Agent.exe /F'
  nsExec::ExecToLog 'net stop "CN Agent Service"'
  Sleep 2000

  ; Copy all files
  File /r "release\CN-Agent-win32-x64\*.*"

  ; Create NSSM service for auto-start
  SetOutPath "$INSTDIR"
  
  ; Bundle NSSM only if available at compile time
  File /nonfatal "nssm.exe"

  ; Install Windows Service via NSSM when bundled
  IfFileExists "$INSTDIR\nssm.exe" 0 SkipServiceInstall
    nsExec::ExecToLog '"$INSTDIR\nssm.exe" install "CN Agent Service" "$INSTDIR\CN-Agent.exe" "--service"'
    nsExec::ExecToLog '"$INSTDIR\nssm.exe" set "CN Agent Service" DisplayName "CN Agent - Monitoraggio Stampanti"'
    nsExec::ExecToLog '"$INSTDIR\nssm.exe" set "CN Agent Service" Description "Servizio di monitoraggio SNMP per stampanti di rete"'
    nsExec::ExecToLog '"$INSTDIR\nssm.exe" set "CN Agent Service" Start SERVICE_DELAYED_AUTO_START'
    nsExec::ExecToLog '"$INSTDIR\nssm.exe" set "CN Agent Service" AppStdout "$INSTDIR\logs\service-stdout.log"'
    nsExec::ExecToLog '"$INSTDIR\nssm.exe" set "CN Agent Service" AppStderr "$INSTDIR\logs\service-stderr.log"'
    nsExec::ExecToLog '"$INSTDIR\nssm.exe" set "CN Agent Service" AppRotateFiles 1'
    nsExec::ExecToLog '"$INSTDIR\nssm.exe" set "CN Agent Service" AppRotateBytes 5242880'
    nsExec::ExecToLog '"$INSTDIR\nssm.exe" set "CN Agent Service" AppRestartDelay 10000'
    nsExec::ExecToLog '"$INSTDIR\nssm.exe" set "CN Agent Service" AppExit Default Restart'
  SkipServiceInstall:

  ; Create log directory
  CreateDirectory "$INSTDIR\logs"

  ; Start the service only if NSSM is present
  IfFileExists "$INSTDIR\nssm.exe" 0 SkipServiceStart
    nsExec::ExecToLog 'net start "CN Agent Service"'
  SkipServiceStart:

  ; Registry: auto-start (fallback)
  WriteRegStr HKCU "${PRODUCT_STARTUP_KEY}" "${PRODUCT_NAME}" "$INSTDIR\CN-Agent.exe --minimized"

  ; Firewall rule for SNMP
  nsExec::ExecToLog 'netsh advfirewall firewall add rule name="CN Agent SNMP" dir=out protocol=udp remoteport=161 action=allow'
  nsExec::ExecToLog 'netsh advfirewall firewall add rule name="CN Agent HTTPS" dir=out protocol=tcp remoteport=443 action=allow'
SectionEnd

; ——— Shortcuts ———
Section "Collegamento Desktop" SEC02
  CreateShortCut "$DESKTOP\${PRODUCT_NAME}.lnk" "$INSTDIR\CN-Agent.exe" "" "$INSTDIR\resources\app\icon.ico"
SectionEnd

Section "Menu Start" SEC03
  CreateDirectory "$SMPROGRAMS\${PRODUCT_NAME}"
  CreateShortCut "$SMPROGRAMS\${PRODUCT_NAME}\${PRODUCT_NAME}.lnk" "$INSTDIR\CN-Agent.exe" "" "$INSTDIR\resources\app\icon.ico"
  CreateShortCut "$SMPROGRAMS\${PRODUCT_NAME}\Disinstalla.lnk" "$INSTDIR\uninst.exe"
SectionEnd

; ——— Post-install ———
Section -Post
  WriteUninstaller "$INSTDIR\uninst.exe"
  WriteRegStr HKLM "${PRODUCT_DIR_REGKEY}" "" "$INSTDIR\CN-Agent.exe"
  WriteRegStr ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}" "DisplayName" "$(^Name)"
  WriteRegStr ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}" "UninstallString" "$INSTDIR\uninst.exe"
  WriteRegStr ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}" "DisplayIcon" "$INSTDIR\CN-Agent.exe"
  WriteRegStr ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}" "DisplayVersion" "${PRODUCT_VERSION}"
  WriteRegStr ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}" "URLInfoAbout" "${PRODUCT_WEB_SITE}"
  WriteRegStr ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}" "Publisher" "${PRODUCT_PUBLISHER}"
  
  ; Calculate installed size
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  IntFmt $0 "0x%08X" $0
  WriteRegDWORD ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}" "EstimatedSize" "$0"
SectionEnd

; ——— Uninstaller ———
Section Uninstall
  ; Stop and remove service if NSSM is present
  IfFileExists "$INSTDIR\nssm.exe" 0 SkipServiceRemoval
    nsExec::ExecToLog 'net stop "CN Agent Service"'
    Sleep 2000
    nsExec::ExecToLog '"$INSTDIR\nssm.exe" remove "CN Agent Service" confirm'
  SkipServiceRemoval:
  nsExec::ExecToLog 'taskkill /IM CN-Agent.exe /F'
  Sleep 1000

  ; Remove firewall rules
  nsExec::ExecToLog 'netsh advfirewall firewall delete rule name="CN Agent SNMP"'
  nsExec::ExecToLog 'netsh advfirewall firewall delete rule name="CN Agent HTTPS"'

  ; Remove registry entries
  DeleteRegValue HKCU "${PRODUCT_STARTUP_KEY}" "${PRODUCT_NAME}"
  DeleteRegKey ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}"
  DeleteRegKey HKLM "${PRODUCT_DIR_REGKEY}"

  ; Remove shortcuts
  Delete "$DESKTOP\${PRODUCT_NAME}.lnk"
  RMDir /r "$SMPROGRAMS\${PRODUCT_NAME}"

  ; Remove files (keep data/logs if user wants)
  MessageBox MB_YESNO "Vuoi rimuovere anche i log e i dati locali?" IDYES RemoveAll IDNO RemoveApp
  
  RemoveAll:
    RMDir /r "$INSTDIR"
    Goto Done
  
  RemoveApp:
    ; Remove all except logs and data
    Delete "$INSTDIR\*.exe"
    Delete "$INSTDIR\*.dll"
    Delete "$INSTDIR\*.pak"
    Delete "$INSTDIR\*.bin"
    Delete "$INSTDIR\*.dat"
    RMDir /r "$INSTDIR\resources"
    RMDir /r "$INSTDIR\locales"
    RMDir /r "$INSTDIR\swiftshader"
    Delete "$INSTDIR\uninst.exe"
  
  Done:
    SetAutoClose true
SectionEnd
