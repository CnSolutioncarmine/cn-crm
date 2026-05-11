/**
 * v5.5.0 — FIX CRITICO layout staging Node.js:
 *   • build-headless.bat: `xcopy "...\node-vX.Y.Z-win-x64" "%STAGE%\runtime"`
 *     copiava la sotto-cartella DENTRO runtime\ (perché la destinazione
 *     esisteva già) producendo `runtime\node-v20.18.1-win-x64\node.exe`.
 *     Dopo `File /r runtime\*.*` di NSIS la destinazione finale sul client
 *     diventava `C:\Program Files\CN Agent\runtime\runtime\node.exe`,
 *     incompatibile con il path NSSM `C:\CN-Agent\runtime\node.exe`.
 *     Risolto usando `xcopy "...\*" "%STAGE%\runtime\"` per copiare il
 *     CONTENUTO dell'archivio Node.js. Aggiunto check `if not exist
 *     %STAGE%\runtime\node.exe` per fallire subito in caso di regressione.
 *
 * v5.4.9 — Build fix definitivo ricerca nssm.exe:
 *   • build-headless.bat: sostituita la `for /r ... in (win64\nssm.exe)`
 *     (sintassi non valida, non gestisce sub-path nel pattern) con una
 *     ricerca PowerShell `Get-ChildItem -Recurse -Filter nssm.exe` che
 *     ordina per preferenza la variante win64. Risolve il fallimento
 *     "nssm.exe non copiato" introdotto dal nuovo zip nssm-2.24-101.
 *
 * v5.4.8 — Build fix nssm.exe bundling:
 *   • headless.nsi: rimosso /nonfatal sulla riga `File "...nssm.exe"` così
 *     se il file non viene trovato a tempo di compilazione la build fallisce
 *     subito invece di produrre un installer rotto (warning 7010 ignorato).
 *   • build-headless.bat: aggiunta verifica esplicita che nssm.exe sia
 *     presente in %STAGE% e abbia dimensione > 50 KB prima di invocare
 *     makensis. In caso contrario interrompe con messaggio chiaro.
 *
 * v5.4.7 — Build fix: headless.nsi cercava "*.exe" nello staging root ma
 *
 * v5.4.6 — Multi-brand admin credentials vault + UI unification:
 *   • topaccess-scraper.cjs: supporto Basic Auth per Epson (EPSONWEB/admin)
 *     e Brother (admin/access, admin/initpass) oltre Toshiba. Tentativo
 *     credenziali default per brand prima di richiedere intervento operatore.
 *   • api-client.cjs: nuovi metodi HMAC-signed getPrinterCredential,
 *     reportPrinterCredentialResult, createPrinterCredentialRequest verso
 *     edge function agent-printer-credentials.
 *   • service.cjs: integrazione resolver credenziali nel ciclo di scan;
 *     se le default falliscono crea richiesta visibile in MIF.
 *   • CRM UI: card "Credenziali Dispositivo" (chiaro) eliminata; rimane solo
 *     "Credenziali Admin Stampante (Vault)" cifrate AES-256-GCM server-side.
 *
 * v5.4.5 — Toshiba e-STUDIO 3015AC: OID enterprise alternativi
 *   • Aggiunti OID community-confirmed (Copytechnet) per contatori
 *     color/mono/total via tabella .1.3.6.1.4.1.1129.2.3.50.1.3.21.6.1.2.1.x
 *     (variante usata da e-STUDIO 3015AC e altri modelli che non popolano
 *     la tabella .21.1.x). Registrati anche in oid_registry così l'agent li
 *     fetcha automaticamente al prossimo refresh, senza rebuild necessario.
 *   • ToshibaParser: fallback automatico alla variante .21.6.x quando
 *     counterColor/counterMono restano null/0 dopo le altre strategie.
 *
 * v5.4.4 — Toshiba e-STUDIO color counter — fix robusto (Option A + B):
 *   • SNMP scanner: dopo la prima probe, se `counterColor` è ancora null/0
 *     su un modello dichiarato a colori (AC/CS), ritenta automaticamente con
 *     community alternative ('private', 'cnsadmin', 'admin'). Risolve i casi
 *     in cui l'amministratore IT ha disabilitato 'public' sulla MIB enterprise
 *     Toshiba (.1.3.6.1.4.1.1129.2.3.50.1.3.21.x).
 *   • TopAccess scraper: tenta il login admin sia su HTTP:80 sia su HTTPS:443
 *     (i modelli AC più recenti rispondono solo su HTTPS) e per ogni path di
 *     Counter/Parts prova entrambi i protocolli in ordine, partendo da quello
 *     che ha autenticato. Risolve il rendering vuoto delle pagine
 *     `/TopAccess/Device/Counter/Counter.htm` su 330AC, 2515AC, 3025AC, ...
 *
 * v5.4.3 — Fix TopAccess "wrong version number" (EPROTO):
 *   • UI PrinterWebConsoleDialog: default HTTPS:443 + auto-sync porta quando
 *     cambia protocollo (80↔443) finché l'utente non la modifica manualmente.
 *     Evita il classico errore "https://ip:80" che genera SSL handshake fail.
 *   • Agent web-proxy-tunnel: auto-fallback protocollo/porta su EPROTO,
 *     "wrong version number", ECONNRESET o socket hang up. Se HTTPS:443
 *     fallisce ripiega su HTTP:80 (e viceversa), una sola volta per sessione,
 *     aggiornando session.target così tutte le richieste successive usano
 *     il protocollo corretto.
 *
 * v5.4.2 — Fix contatori colore Toshiba e-STUDIO:
 *   • SNMP scanner: walk completo della sotto-tabella .1.3.6.1.4.1.1129.2.3.50.1.3.21
 *     (oltre alle GET puntuali) perché su molti modelli (330AC, 2010AC,
 *     2515AC, 2525AC, 3025AC, 4525AC) gli indici della tabella contatori
 *     variano e una GET fissa restituisce noSuchInstance.
 *   • ToshibaParser: discovery dinamica mono/copy/print color/black dalla
 *     tabella .21.3.1 usando la colonna label per classificare ogni riga.
 *   • Modelli "A" (B/N) restano correttamente con counter_color = null.
 *
 * v5.4.1 — Fix "bridge socket error" su TopAccess/EWS:
 *   • printer-web-proxy/create attende (max 15s) che l'agent abbia consumato
 *     il comando web_proxy_session prima di restituire l'URL al browser,
 *     eliminando la race condition col primo http_request.
 *   • printer-tunnel ritenta il pairing fino a 3 volte con backoff prima
 *     di restituire 504. Messaggio di errore più chiaro per l'utente.
 *
 * v5.4.0 — Auto-start servizio fix + pre-attivazione CLI + readiness check installer:
 *   • Installer NSIS accetta /CODE=XXXXXXXX per pre-attivazione automatica
 *     (utile per deployment massivi via RMM/GPO).
 *   • service-runner.cjs consuma activation.json al primo boot e si
 *     auto-attiva senza interazione utente.
 *   • Endpoint /api/health pubblico per readiness probe dell'installer
 *     (apre il browser solo quando il service è UP).
 *   • web admin nasconde il pannello "Attivazione" se l'agent è già attivato.
 *   • Installer usa `sc start` + polling stato RUNNING (max 20s) anziché
 *     `net start` cieco; ricrea la junction C:\CN-Agent se mancante.
 *
 * v5.3.6 — Toshiba TopAccess 403 definitive fix: coerenza Session cookie
 *   ↔ csrfpid header sui POST /contentwebserver. Il proxy non strippa più
 *   il Cookie; forza l'allineamento tra Session e csrfpid. Su 403 singolo
 *   retry con refresh sessione via GET /?MAIN=TOPACCESS per catturare un
 *   Session fresco dal device e ripetere il POST una sola volta.
 *
 * v5.3.5 — Toshiba TopAccess login admin fix: shim XHR/fetch nel JS iniettato
 *   patcha le risposte SOAP che contengono nodi IP client vuoti (causa di
 *   "Could not retrieve client IP address"), popolandoli con un IP plausibile
 *   sulla stessa subnet del device.
 *
 * v5.3.4 — Toshiba TopAccess post-login speed/403 fix: il proxy non genera né
 *   ruota più csrfpid fittizi su /contentwebserver; preserva solo il Session
 *   reale emesso dal device/browser, evitando retry lenti e 403 a cascata.
 *
 * v5.3.3 — Toshiba TopAccess blank/403 fix: il browser deve avere
 *   document.cookie Session=<ip>.<token> prima che AjaxReqRespHandler.js
 *   invii `csrfpId`; il tunnel preserva quel valore su /contentwebserver.
 *
 * v5.3.2 — Toshiba TopAccess 403 fix: replica HAR MPS Monitor:
 *   header lowercase `csrfpid`, token Session reale se presente, nessun Cookie
 *   forzato su `/contentwebserver`, Origin/Referer del tunnel preservati.
 *
 * v5.3.1 — Toshiba TopAccess 403 fix: header `csrfpId` + cookie `Session`
 *   coerenti. Dal JS reale Toshiba AjaxReqRespHandler.js emerge che il CSRF
 *   non è un header isolato: viene letto da document.cookie Session e inviato
 *   come `csrfpId`. Il tunnel ora imposta entrambi con lo stesso `<ip>.<md5>`.
 *
 * v5.3.0 — Toshiba TopAccess fix DEFINITIVO (csrfpid CSRF token):
 *   • L'analisi HAR di MPS Monitor ha rivelato che il device Toshiba e-STUDIO
 *     accetta richieste anonime (SECURITYLEVEL=LOW) ma esige l'header
 *     `csrfpid: <deviceIP>.<md5_hex>` su POST /contentwebserver.
 *   • web-proxy-tunnel: generazione automatica csrfpid + iniezione su tutte
 *     le richieste a /contentwebserver, con retry-rotate al primo 403.
 *   • Header Origin/Referer riscritti verso l'IP del device.
 *   • La pre-auth admin/admin v5.2.0 resta come fallback solo per 401.
 *
 * v5.2.0 — Toshiba TopAccess fix (parziale):
 *   • Pre-login automatico admin/123456→admin/admin all'apertura del web-proxy tunnel
 *     → risolve i 403 su /contentwebserver dovuti a sessione admin assente.
 *   • SNMP scanner: probe OID enterprise Toshiba (1.3.6.1.4.1.1129.2.3.50.1.3.21.x)
 *     per contatori mono/colore separati invece del solo prtMarkerLifeCount.
 *   • Fallback automatico a TopAccess scraping quando i contatori SNMP enterprise
 *     non sono esposti dal device.
 *   • Edge function printer-tunnel: log dettagliato delle response 4xx.
 *
 * v5.0.0 — HEADLESS architecture (Option A):
 *   • Native Windows service via NSSM + portable Node.js runtime
 *   • Removed Electron renderer — UI replaced with local web admin (127.0.0.1:17001)
 *   • Footprint: ~50-60 MB installed, ~40-50 MB RAM (was ~140 MB Electron)
 *   • Auto-update: legacy Electron installs migrate via silent NSIS installer
 *
 * v4.9.4 — Fix rendering definitivo TopAccess/EWS via web proxy.
 */
module.exports = { APP_VERSION: '5.5.0' };
