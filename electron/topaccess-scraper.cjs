/**
 * Top Access Scraper — HTTP scraping delle pagine web delle stampanti
 * per estrarre dati dettagliati non disponibili via SNMP:
 * - Contatori per formato (A3, A4, A5, ecc.)
 * - Contatori per tipo uso (stampa PC, copia, fax, scan)
 * - Parti di ricambio periodiche con percentuali
 * - Cronologia errori
 * - Firmware version
 * 
 * Supporta: Epson, Toshiba/e-STUDIO, Ricoh, Kyocera, Canon, HP, Brother
 */

const http = require('http');
const https = require('https');

class TopAccessScraper {
  constructor(timeout = 5000) {
    this.timeout = timeout;
    this.maxScrapePaths = 5; // Limit paths per device to avoid blocking scans
    // v5.5.0 — credential resolver opzionale iniettato dal service:
    // async (ip, serial, brand, model) => ({ username, password, credential_id, source } | null)
    this.credentialResolver = null;
    // callback opzionale per registrare richieste on-demand quando le credenziali falliscono:
    // async ({ ip, serial, brand, model, endpoint_path, reason, attempted_default_users })
    this.credentialRequester = null;
    // callback opzionale per segnalare l'esito di un login con credenziali dal vault:
    // async (credential_id, success) => void
    this.credentialResultReporter = null;
  }

  setCredentialResolver(fn) { this.credentialResolver = fn; }
  setCredentialRequester(fn) { this.credentialRequester = fn; }
  setCredentialResultReporter(fn) { this.credentialResultReporter = fn; }

  /**
   * Scrape una stampante e restituisce extended telemetry
   */
  async scrape(ip, brand, opts = {}) {
    const serial = opts.serial || null;
    const model = opts.model || null;
    const result = {
      counters_by_format: null,
      counters_by_usage: null,
      paper_trays: null,
      scan_counters: null,
      periodic_parts: null,
      error_history: null,
      firmware: null,
      total_pages: null,
      real_mono: null,
      real_color: null,
      scraped_pages: [],
    };

    try {
      const normalizedBrand = (brand || '').toLowerCase();
      console.log(`[Scraper] Starting scrape for ${ip}, brand=${normalizedBrand}`);

      if (normalizedBrand.includes('epson')) {
        await this.scrapeEpson(ip, result, { serial, model, brand });
      } else if (normalizedBrand.includes('toshiba') || normalizedBrand.includes('e-studio')) {
        await this.scrapeToshiba(ip, result, { serial, model, brand });
      } else if (normalizedBrand.includes('ricoh') || normalizedBrand.includes('lanier') || normalizedBrand.includes('savin')) {
        await this.scrapeRicoh(ip, result);
      } else if (normalizedBrand.includes('kyocera')) {
        await this.scrapeKyocera(ip, result);
      } else if (normalizedBrand.includes('canon')) {
        await this.scrapeCanon(ip, result);
      } else if (normalizedBrand.includes('hp') || normalizedBrand.includes('hewlett')) {
        await this.scrapeHP(ip, result);
      } else if (normalizedBrand.includes('brother')) {
        await this.scrapeBrother(ip, result, { serial, model, brand });
      } else {
        await this.scrapeGeneric(ip, result);
      }

      console.log(`[Scraper] ${ip} result: mono=${result.real_mono}, color=${result.real_color}, total=${result.total_pages}, parts=${JSON.stringify(result.periodic_parts)}`);
    } catch (err) {
      console.error(`[Scraper] ${ip} error:`, err.message);
    }

    // Clean null/empty entries
    for (const key of Object.keys(result)) {
      if (result[key] === null) { delete result[key]; continue; }
      if (typeof result[key] === 'object' && result[key] !== null && !Array.isArray(result[key]) && Object.keys(result[key]).length === 0) {
        delete result[key];
      }
      if (Array.isArray(result[key]) && result[key].length === 0) {
        delete result[key];
      }
    }

    return Object.keys(result).length > 0 ? result : null;
  }

  // =============== EPSON ===============
  async scrapeEpson(ip, result, ctx = {}) {
    // Epson WorkForce / WF-C series — only try the most useful paths (max 5)
    const pathSets = [
      '/PRESENTATION/HTML/TOP/PRTINFO/COUNTER/',
      '/PRESENTATION/HTML/TOP/PRTINFO/SUPPLY/',
      '/PRESENTATION/HTML/TOP/PRTINFO/REPLACE/',
      '/cgi-bin/home',
      '/status.htm',
    ];

    // v5.5.0 — alcuni Epson WF-C richiedono Basic Auth admin per pagine REPLACE/SUPPLY.
    // Tenta default e poi vault; se nulla funziona, registra una credential request.
    const epsonAuth = await this._resolveBasicAuth(ip, ctx, [
      { user: 'EPSONWEB', pass: '' }, // default factory storico Epson
      { user: 'admin', pass: '' },
      { user: 'admin', pass: 'admin' },
    ], '/PRESENTATION/HTML/TOP/PRTINFO/REPLACE/');
    if (epsonAuth?.username) {
      console.log(`[Scraper] ${ip} Epson Basic Auth attivo (user=${epsonAuth.username}, src=${epsonAuth.source})`);
      result.epson_auth_source = epsonAuth.source;
    }

    let pagesScraped = 0;
    for (const path of pathSets) {
      if (pagesScraped >= this.maxScrapePaths) break;
      try {
        const html = await this.fetchPage(ip, path, false, null, epsonAuth);
        if (!html || html.length < 100) continue;
        pagesScraped++;
        console.log(`[Scraper] ${ip} got ${html.length} bytes from ${path}`);
        result.scraped_pages.push({ path, length: html.length });
        this.parseCounterPage(html, result);
        this.parseSupplyPage(html, result);
        this.parseReplacementPage(html, result);
        this.parseFirmware(html, result);
      } catch (e) { /* skip */ }
    }
  }

  // =============== TOSHIBA / e-STUDIO ===============
  async scrapeToshiba(ip, result, ctx = {}) {
    // v5.4.4 — Option A: alcuni e-STUDIO AC (330AC, 2515AC, 3025AC, 4525AC,
    // 5525AC, ...) espongono TopAccess solo via HTTPS:443 e richiedono
    // sessione admin per i contatori dettagliati. Strategia:
    //   1) Prova login HTTP:80 e HTTPS:443 (cookie su entrambi)
    //   2) Per ogni path tenta prima il protocollo che ha autenticato; se
    //      vuoto fallback all'altro protocollo.
    // v5.5.0 — credenziali: prima default factory, poi credenziali del vault
    // (per device specifico). Se entrambe falliscono, registra richiesta on-demand.
    const vaultCred = await this._resolveVaultCredential(ip, ctx);
    const credentials = this._buildToshibaCredentials(vaultCred);

    let cookies = await this.loginToshiba(ip, false, credentials);
    let authProto = cookies ? 'http' : null;
    if (!cookies) {
      cookies = await this.loginToshiba(ip, true, credentials);
      if (cookies) authProto = 'https';
    }
    // Riporta esito al backend se abbiamo usato una credenziale del vault
    if (vaultCred?.credential_id && this.credentialResultReporter) {
      try { await this.credentialResultReporter(vaultCred.credential_id, !!cookies); } catch (_) { /* noop */ }
    }
    if (cookies) {
      console.log(`[Scraper] ${ip} Toshiba TopAccess login OK su ${authProto}`);
      result.toshiba_authenticated = true;
      result.toshiba_auth_protocol = authProto;
      result.toshiba_auth_source = vaultCred ? 'vault' : 'default';
    } else {
      console.log(`[Scraper] ${ip} Toshiba TopAccess login fallito su HTTP+HTTPS — proseguo anonimo`);
      // Crea credential request se non c'era già una credenziale del vault
      if (!vaultCred && this.credentialRequester) {
        try {
          await this.credentialRequester({
            ip,
            serial: ctx.serial || null,
            brand: ctx.brand || 'Toshiba',
            model: ctx.model || null,
            endpoint_path: '/TopAccess/Account/Login.htm',
            reason: 'default_credentials_failed',
            attempted_default_users: credentials.map(c => c.user),
          });
        } catch (_) { /* noop */ }
      }
    }

    const paths = [
      '/TopAccess/Device/Counter/Counter.htm',
      '/TopAccess/Device/Counter/Counter_Copy.htm',
      '/TopAccess/Device/Counter/Counter_Print.htm',
      '/TopAccess/Device/Counter/Counter_Fax.htm',
      '/TopAccess/Device/Counter/Counter_Scan.htm',
      // Path alternativi per e-STUDIO recenti (3025AC/4525AC/330AC/2515AC):
      '/TopAccess/Information/UserCounter.htm',
      '/TopAccess/Information/Counter.htm',
      '/PRESENTATION/HTML/Information/AdvancedSetup/Counter/',
      '/TopAccess/Device/MaintInfo/Parts.htm',
      '/TopAccess/Device/Log/ErrorLog.htm',
      '/PRESENTATION/HTML/TOP/PRTINFO/COUNTER/',
    ];

    // Ordine di tentativo protocolli: parti da quello autenticato, fallback all'altro
    const protoOrder = authProto === 'https' ? [true, false]
      : authProto === 'http' ? [false, true]
      : [true, false]; // default HTTPS first per i modelli AC

    for (const path of paths) {
      let pageHtml = null;
      for (const useHttps of protoOrder) {
        try {
          const html = await this.fetchPage(ip, path, useHttps, cookies);
          if (html && html.length >= 100) {
            pageHtml = html;
            result.scraped_pages.push({ path, length: html.length, proto: useHttps ? 'https' : 'http' });
            break;
          }
        } catch (e) { /* try next proto */ }
      }
      if (!pageHtml) continue;
      try {
        this.parseCounterPage(pageHtml, result);
        this.parseSupplyPage(pageHtml, result);
        this.parseReplacementPage(pageHtml, result);
        this.parseErrorPage(pageHtml, result);
        this.parseFirmware(pageHtml, result);
      } catch (e) { /* skip */ }
    }
  }

  /**
   * Autentica contro la TopAccess Toshiba.
   * Tenta in sequenza le credenziali default più diffuse e diversi endpoint
   * di login usati dai vari firmware e-STUDIO:
   *   - admin / 123456 (default factory per la maggior parte degli e-STUDIO recenti)
   *   - Admin / 123456 (variante case-sensitive)
   *   - admin / admin  (legacy / firmware vecchi)
   * Restituisce la stringa Cookie completa da usare nelle successive
   * GET, oppure `null` se nessuna credenziale funziona.
   */
  async loginToshiba(ip, useHttps = false, credentials = null) {
    const creds = Array.isArray(credentials) && credentials.length > 0 ? credentials : [
      { user: 'admin', pass: '123456' },
      { user: 'Admin', pass: '123456' },
      { user: 'admin', pass: 'admin' },
    ];
    // Endpoint noti per TopAccess (variano tra e-STUDIO classic e modelli AC).
    const endpoints = [
      { path: '/TopAccess/Account/Login.htm',           type: 'form'  },
      { path: '/TopAccess/Authentication/Login.htm',    type: 'form'  },
      { path: '/TopAccess/Authentication/login.htm',    type: 'form'  },
      { path: '/TopAccess/UserAuthenticate',            type: 'json'  },
      { path: '/contentwebserver/contents/account/login', type: 'json' },
    ];

    // Pre-fetch GET per ottenere un cookie di sessione iniziale (Session/csrfpid).
    const preCookie = await this._fetchToshibaSessionCookie(ip, useHttps);

    for (const cred of creds) {
      for (const ep of endpoints) {
        try {
          const cookie = await this._postLoginToshiba(ip, cred.user, cred.pass, useHttps, ep, preCookie);
          if (cookie) return cookie;
        } catch (e) {
          // continua con il prossimo tentativo
        }
      }
    }
    return null;
  }

  /**
   * Esegue un GET sulla home TopAccess per farsi assegnare un cookie di sessione
   * iniziale (Session=…). Alcuni e-STUDIO AC richiedono questo cookie già
   * nella POST di login.
   */
  _fetchToshibaSessionCookie(ip, useHttps = false) {
    return new Promise((resolve) => {
      const client = useHttps ? https : http;
      const options = {
        hostname: ip,
        port: useHttps ? 443 : 80,
        path: '/?MAIN=TOPACCESS',
        method: 'GET',
        timeout: this.timeout,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) CN-Agent/1.0',
          'Accept': 'text/html,application/xhtml+xml,*/*',
          'Accept-Language': 'it,en;q=0.9',
        },
        rejectUnauthorized: false,
      };
      const req = client.request(options, (res) => {
        const setCookie = res.headers['set-cookie'];
        res.resume();
        if (!setCookie || setCookie.length === 0) {
          resolve(null);
          return;
        }
        const cookies = setCookie
          .map(c => c.split(';')[0].trim())
          .filter(Boolean)
          .join('; ');
        resolve(cookies || null);
      });
      req.on('error', () => resolve(null));
      req.on('timeout', () => { req.destroy(); resolve(null); });
      req.end();
    });
  }

  _postLoginToshiba(ip, user, pass, useHttps = false, endpoint = { path: '/TopAccess/Account/Login.htm', type: 'form' }, preCookie = null) {
    return new Promise((resolve) => {
      const isJson = endpoint.type === 'json';
      // Form: tipica POST URL-encoded usata dai TopAccess "classici".
      // JSON: usata da alcuni e-STUDIO AC (contentwebserver / UserAuthenticate).
      const body = isJson
        ? JSON.stringify({ UserName: user, Password: pass, Lang: 'en', Language: 'en' })
        : `UserName=${encodeURIComponent(user)}&Password=${encodeURIComponent(pass)}&Lang=en&Language=en&Submit=Login`;

      const client = useHttps ? https : http;
      const headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) CN-Agent/1.0',
        'Content-Type': isJson ? 'application/json' : 'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(body),
        'Accept': isJson ? 'application/json,text/plain,*/*' : 'text/html,application/xhtml+xml,*/*',
        'Accept-Language': 'it,en;q=0.9',
        'Referer': `${useHttps ? 'https' : 'http'}://${ip}/?MAIN=TOPACCESS`,
        'Origin': `${useHttps ? 'https' : 'http'}://${ip}`,
      };
      if (preCookie) headers['Cookie'] = preCookie;

      const options = {
        hostname: ip,
        port: useHttps ? 443 : 80,
        path: endpoint.path,
        method: 'POST',
        timeout: this.timeout,
        headers,
        rejectUnauthorized: false,
      };
      const req = client.request(options, (res) => {
        const setCookie = res.headers['set-cookie'];
        res.resume();

        // Considera login OK se il device emette nuovi cookie OPPURE se la risposta
        // è 200/302 e avevamo già un cookie di sessione pre-fetch (alcuni firmware
        // riusano lo stesso Session= dopo l'auth).
        const ok = res.statusCode && res.statusCode < 400;
        const cookies = (setCookie || [])
          .map(c => c.split(';')[0].trim())
          .filter(Boolean)
          .join('; ');

        if (cookies) {
          // Merge eventuale preCookie (mantiene Session= se non riemesso)
          const merged = preCookie
            ? this._mergeCookieJars(preCookie, cookies)
            : cookies;
          resolve(merged || null);
          return;
        }

        if (ok && preCookie) {
          resolve(preCookie);
          return;
        }

        resolve(null);
      });
      req.on('error', () => resolve(null));
      req.on('timeout', () => { req.destroy(); resolve(null); });
      req.write(body);
      req.end();
    });
  }

  _mergeCookieJars(a, b) {
    const jar = new Map();
    const add = (str) => {
      if (!str) return;
      str.split(';').forEach(p => {
        const idx = p.indexOf('=');
        if (idx <= 0) return;
        const name = p.slice(0, idx).trim();
        const value = p.slice(idx + 1).trim();
        if (name) jar.set(name, value);
      });
    };
    add(a);
    add(b);
    return Array.from(jar.entries()).map(([k, v]) => `${k}=${v}`).join('; ');
  }

  // =============== CREDENTIAL HELPERS (v5.5.0) ===============

  /**
   * Chiede al backend (vault) le credenziali admin per il device specifico.
   * Restituisce { username, password, credential_id, source: 'vault' } oppure null.
   */
  async _resolveVaultCredential(ip, ctx) {
    if (!this.credentialResolver) return null;
    try {
      const res = await this.credentialResolver(ip, ctx?.serial || null, ctx?.brand || null, ctx?.model || null);
      if (res && res.username && res.password) {
        return { ...res, source: 'vault' };
      }
    } catch (_) { /* noop */ }
    return null;
  }

  /**
   * Risolve le credenziali per un dispositivo che usa HTTP Basic Auth.
   * 1) Tenta i default factory probando l'endpoint indicato; il primo che
   *    risponde 200 vince.
   * 2) Se nessuno funziona, prova le credenziali del vault (più affidabili).
   * 3) Se anche il vault fallisce o non è disponibile, registra una richiesta
   *    on-demand e restituisce null (le pagine verranno richieste anonime).
   */
  async _resolveBasicAuth(ip, ctx, defaultCreds, probePath) {
    // 1) Prova prima i default factory (zero round-trip al backend per i casi comuni)
    for (const cred of defaultCreds) {
      const ok = await this._probeBasicAuth(ip, probePath, cred.user, cred.pass);
      if (ok) return { username: cred.user, password: cred.pass, source: 'default' };
    }

    // 2) Tenta le credenziali del vault
    const vault = await this._resolveVaultCredential(ip, ctx);
    if (vault) {
      const ok = await this._probeBasicAuth(ip, probePath, vault.username, vault.password);
      if (this.credentialResultReporter && vault.credential_id) {
        try { await this.credentialResultReporter(vault.credential_id, ok); } catch (_) { /* noop */ }
      }
      if (ok) return vault;
    }

    // 3) Fallback: registra credential request (solo se non già nel vault)
    if (!vault && this.credentialRequester) {
      try {
        await this.credentialRequester({
          ip,
          serial: ctx?.serial || null,
          brand: ctx?.brand || null,
          model: ctx?.model || null,
          endpoint_path: probePath,
          reason: 'default_credentials_failed',
          attempted_default_users: defaultCreds.map(c => c.user),
        });
      } catch (_) { /* noop */ }
    }
    return null;
  }

  /**
   * Verifica con HEAD/GET se le credenziali Basic Auth date funzionano.
   * Considera 200/302 come successo, 401 come fallimento.
   */
  _probeBasicAuth(ip, path, user, pass) {
    return new Promise((resolve) => {
      const auth = `Basic ${Buffer.from(`${user}:${pass}`).toString('base64')}`;
      const options = {
        hostname: ip, port: 80, path, method: 'GET',
        timeout: this.timeout,
        headers: {
          'User-Agent': 'Mozilla/5.0 CN-Agent/1.0',
          'Accept': 'text/html,*/*',
          'Authorization': auth,
        },
      };
      const req = http.request(options, (res) => {
        res.resume();
        resolve(res.statusCode >= 200 && res.statusCode < 400);
      });
      req.on('error', () => resolve(false));
      req.on('timeout', () => { req.destroy(); resolve(false); });
      req.end();
    });
  }

  /**
   * Costruisce la lista di credenziali da provare per Toshiba: prima le
   * credenziali del vault (se disponibili), poi i default factory.
   */
  _buildToshibaCredentials(vaultCred) {
    const defaults = [
      { user: 'admin', pass: '123456' },
      { user: 'Admin', pass: '123456' },
      { user: 'admin', pass: 'admin' },
    ];
    if (vaultCred?.username && vaultCred?.password) {
      return [{ user: vaultCred.username, pass: vaultCred.password }, ...defaults];
    }
    return defaults;
  }

  // =============== RICOH ===============
  async scrapeRicoh(ip, result) {
    const paths = [
      '/web/guest/en/websys/webArch/getCounter.cgi',
      '/web/guest/en/websys/status/getCounter.cgi',
      '/web/guest/en/websys/webArch/getMaintenanceInfo.cgi',
      '/web/entry/en/websys/webArch/topPage.cgi',
    ];

    for (const path of paths) {
      try {
        const html = await this.fetchPage(ip, path);
        if (!html || html.length < 100) continue;
        result.scraped_pages.push({ path, length: html.length });
        this.parseCounterPage(html, result);
        this.parseReplacementPage(html, result);
        this.parseFirmware(html, result);
      } catch (e) { /* skip */ }
    }
  }

  // =============== KYOCERA ===============
  async scrapeKyocera(ip, result) {
    const paths = [
      '/startwlm/Ram_Counter.htm',
      '/startwlm/Ram_Supply.htm',
      '/js/jssrc/model/startwlm/Ram_Counter.htm',
    ];

    for (const path of paths) {
      try {
        const html = await this.fetchPage(ip, path);
        if (!html || html.length < 100) continue;
        result.scraped_pages.push({ path, length: html.length });
        this.parseCounterPage(html, result);
        this.parseFirmware(html, result);
      } catch (e) { /* skip */ }
    }
  }

  // =============== CANON ===============
  async scrapeCanon(ip, result) {
    const paths = [
      '/timg.cgi/WebLink/ManagementPage/Counter',
      '/rps/noncss/counter.html',
    ];

    for (const path of paths) {
      try {
        const html = await this.fetchPage(ip, path);
        if (!html || html.length < 100) continue;
        result.scraped_pages.push({ path, length: html.length });
        this.parseCounterPage(html, result);
        this.parseFirmware(html, result);
      } catch (e) { /* skip */ }
    }
  }

  // =============== HP ===============
  async scrapeHP(ip, result) {
    const paths = [
      '/hp/device/InternalPages/Index?id=UsagePage',
      '/hp/device/InternalPages/Index?id=SupplyStatusPage',
      '/DevMgmt/ProductUsageDyn.xml',
    ];

    for (const path of paths) {
      try {
        const html = await this.fetchPage(ip, path);
        if (!html || html.length < 100) continue;
        result.scraped_pages.push({ path, length: html.length });
        this.parseCounterPage(html, result);
        this.parseFirmware(html, result);
      } catch (e) { /* skip */ }
    }
  }

  // =============== BROTHER ===============
  async scrapeBrother(ip, result, ctx = {}) {
    // Brother usa Basic Auth per pagine admin (default: admin/access oppure admin/initpass)
    const brotherAuth = await this._resolveBasicAuth(ip, ctx, [
      { user: 'admin', pass: 'access' },
      { user: 'admin', pass: 'initpass' },
      { user: 'admin', pass: 'admin' },
    ], '/general/status.html');
    if (brotherAuth?.username) {
      console.log(`[Scraper] ${ip} Brother Basic Auth attivo (user=${brotherAuth.username}, src=${brotherAuth.source})`);
      result.brother_auth_source = brotherAuth.source;
    }

    const paths = [
      '/general/status.html',
      '/general/information.html?kind=item',
      '/general/information.html?kind=jam_log',
      '/admin/printer_count.html',
      '/admin/replace_consumables.html',
    ];

    let pagesScraped = 0;
    for (const path of paths) {
      if (pagesScraped >= this.maxScrapePaths) break;
      try {
        const html = await this.fetchPage(ip, path, false, null, brotherAuth);
        if (!html || html.length < 100) continue;
        pagesScraped++;
        result.scraped_pages.push({ path, length: html.length });
        this.parseCounterPage(html, result);
        this.parseSupplyPage(html, result);
        this.parseReplacementPage(html, result);
        this.parseFirmware(html, result);
      } catch (e) { /* skip */ }
    }
  }

  // =============== GENERIC ===============
  async scrapeGeneric(ip, result) {
    const paths = ['/', '/status.html', '/index.html', '/PRESENTATION/HTML/TOP/PRTINFO/COUNTER/'];

    for (const path of paths) {
      try {
        const html = await this.fetchPage(ip, path);
        if (!html || html.length < 100) continue;
        result.scraped_pages.push({ path, length: html.length });
        this.parseCounterPage(html, result);
        this.parseReplacementPage(html, result);
        this.parseFirmware(html, result);
      } catch (e) { /* skip */ }
    }
  }

  // ========== PARSERS ==========

  parseCounterPage(html, result) {
    if (!html || html.length < 50) return;

    // Extract ALL numbers near counter-related keywords from table cells
    // First, try to extract table data more precisely
    this.parseTableCounters(html, result);

    // === TOTAL / MONO / COLOR from text patterns ===
    const counterPatterns = [
      { key: 'total_pages', patterns: [
        /(?:total\s*(?:pages?|count|stampe|pagine))[^<\d]*?([\d,.']+)/gi,
        /(?:totale)[^<\d]*?([\d,.']+)/gi,
      ]},
      { key: 'real_mono', patterns: [
        /(?:b[\s\/&]*w|mono(?:chrome)?|nero|black\s*(?:&|and)?\s*white|bianco\s*e\s*nero)[^<\d]*?([\d,.']+)/gi,
      ]},
      { key: 'real_color', patterns: [
        /(?:full[\s-]*colou?r|colore|color\s*(?:pages?|count|stampe))[^<\d]*?([\d,.']+)/gi,
      ]},
    ];

    for (const cp of counterPatterns) {
      for (const pat of cp.patterns) {
        const matches = [...html.matchAll(pat)];
        for (const m of matches) {
          const num = parseNumber(m[1]);
          if (num > 0 && !result[cp.key]) {
            result[cp.key] = num;
          }
        }
      }
    }

    // === FORMAT COUNTERS (A3, A4, etc.) ===
    if (!result.counters_by_format) result.counters_by_format = {};
    const formats = ['A3', 'A4', 'A5', 'B4', 'B5', 'Letter', 'Legal', 'Busta', 'Envelope'];
    for (const fmt of formats) {
      const re = new RegExp(fmt + '[^<\\d]*?([\\d,.\']+)', 'gi');
      const matches = [...html.matchAll(re)];
      if (matches.length > 0) {
        const vals = matches.map(m => parseNumber(m[1])).filter(n => n > 0);
        if (vals.length > 0) {
          const key = fmt.replace(/^Busta$/, 'Envelope');
          result.counters_by_format[key] = { total: Math.max(...vals) };
        }
      }
    }

    // === USAGE COUNTERS ===
    if (!result.counters_by_usage) result.counters_by_usage = {};
    const usagePatterns = [
      { key: 'print_total', patterns: [
        /(?:print|stampa(?:\s*da\s*pc)?)[^<\d]*?(?:total[^<\d]*?)?([\d,.']+)/gi,
      ]},
      { key: 'copy_total', patterns: [
        /(?:copy|copia)[^<\d]*?(?:total[^<\d]*?)?([\d,.']+)/gi,
      ]},
      { key: 'fax_total', patterns: [
        /fax[^<\d]*?(?:total[^<\d]*?)?([\d,.']+)/gi,
      ]},
      { key: 'scan_total', patterns: [
        /(?:scan|scansion)[^<\d]*?(?:total[^<\d]*?)?([\d,.']+)/gi,
      ]},
    ];

    for (const up of usagePatterns) {
      for (const pat of up.patterns) {
        const matches = [...html.matchAll(pat)];
        for (const m of matches) {
          const num = parseNumber(m[1]);
          if (num > 0 && !result.counters_by_usage[up.key]) {
            result.counters_by_usage[up.key] = num;
          }
        }
      }
    }

    // === PAPER TRAYS ===
    if (!result.paper_trays) result.paper_trays = {};
    const trayPattern = /(?:tray|cassett[aeo]|drawer|vassoio)\s*(\d+)[^<\d]*?([\d,.']+)/gi;
    for (const m of html.matchAll(trayPattern)) {
      const count = parseNumber(m[2]);
      if (count > 0) result.paper_trays[`tray${m[1]}`] = count;
    }

    // === SCAN COUNTERS ===
    if (!result.scan_counters) result.scan_counters = {};
    const scanPatterns = [
      { key: 'flatbed', patterns: [/(?:flatbed|piano)[^<\d]*?([\d,.']+)/gi] },
      { key: 'adf_pages', patterns: [/(?:adf|feeder)[^<\d]*?([\d,.']+)/gi] },
    ];
    for (const sp of scanPatterns) {
      for (const pat of sp.patterns) {
        for (const m of html.matchAll(pat)) {
          const num = parseNumber(m[1]);
          if (num > 0 && !result.scan_counters[sp.key]) result.scan_counters[sp.key] = num;
        }
      }
    }
  }

  /**
   * Parse HTML tables more precisely - looking for label/value pairs in <td> cells
   */
  parseTableCounters(html, result) {
    // Find all TD pairs: <td>Label</td><td>Value</td>
    const tdPairRegex = /<td[^>]*>([^<]*)<\/td>\s*<td[^>]*>([^<]*)<\/td>/gi;
    for (const m of html.matchAll(tdPairRegex)) {
      const label = m[1].trim().toLowerCase();
      const value = m[2].trim();
      const num = parseNumber(value);
      if (num <= 0) continue;

      // Counters
      if ((label.includes('b/w') || label.includes('b&w') || label.includes('mono') || label.includes('bianco') || label.includes('nero')) && !label.includes('duplex')) {
        if (!result.real_mono || num > result.real_mono) result.real_mono = num;
      }
      if ((label.includes('color') || label.includes('colore') || label.includes('full color')) && !label.includes('duplex') && !label.includes('single')) {
        if (!result.real_color || num > result.real_color) result.real_color = num;
      }
      if (label.includes('total') || label.includes('totale')) {
        if (!result.total_pages || num > result.total_pages) result.total_pages = num;
      }

      // Duplex info in format counters
      if (!result.counters_by_format) result.counters_by_format = {};
      const fmtMatch = label.match(/(a[345]|b[45]|letter|legal)/i);
      if (fmtMatch) {
        const fmt = fmtMatch[1].toUpperCase();
        if (!result.counters_by_format[fmt]) result.counters_by_format[fmt] = {};
        if (label.includes('duplex') || label.includes('fronte-retro') || label.includes('fronte retro')) {
          if (label.includes('b/w') || label.includes('mono') || label.includes('nero')) {
            result.counters_by_format[fmt].bw_duplex = num;
          } else if (label.includes('color') || label.includes('colore')) {
            result.counters_by_format[fmt].color_duplex = num;
          } else {
            result.counters_by_format[fmt].duplex = num;
          }
        } else if (label.includes('single') || label.includes('singol') || label.includes('simplex')) {
          if (label.includes('b/w') || label.includes('mono') || label.includes('nero')) {
            result.counters_by_format[fmt].bw_single = num;
          } else if (label.includes('color') || label.includes('colore')) {
            result.counters_by_format[fmt].color_single = num;
          } else {
            result.counters_by_format[fmt].single = num;
          }
        } else {
          result.counters_by_format[fmt].total = num;
        }
      }

      // Usage counters
      if (!result.counters_by_usage) result.counters_by_usage = {};
      if (label.includes('print') || label.includes('stampa')) {
        if (label.includes('b/w') || label.includes('mono') || label.includes('nero')) {
          if (!result.counters_by_usage.print_bw) result.counters_by_usage.print_bw = num;
        } else if (label.includes('color') || label.includes('colore')) {
          if (!result.counters_by_usage.print_color) result.counters_by_usage.print_color = num;
        } else if (!result.counters_by_usage.print_total) {
          result.counters_by_usage.print_total = num;
        }
      }
      if (label.includes('copy') || label.includes('copia')) {
        if (label.includes('b/w') || label.includes('mono') || label.includes('nero')) {
          if (!result.counters_by_usage.copy_bw) result.counters_by_usage.copy_bw = num;
        } else if (label.includes('color') || label.includes('colore')) {
          if (!result.counters_by_usage.copy_color) result.counters_by_usage.copy_color = num;
        } else if (!result.counters_by_usage.copy_total) {
          result.counters_by_usage.copy_total = num;
        }
      }
      if (label.includes('fax') && !result.counters_by_usage.fax_total) {
        result.counters_by_usage.fax_total = num;
      }
      if ((label.includes('scan') || label.includes('scansion')) && !result.counters_by_usage.scan_total) {
        result.counters_by_usage.scan_total = num;
      }

      // Paper trays
      const trayMatch = label.match(/(?:tray|cassett|vassoio|drawer)\s*(\d+)/i);
      if (trayMatch) {
        if (!result.paper_trays) result.paper_trays = {};
        result.paper_trays[`tray${trayMatch[1]}`] = num;
      }
    }
  }

  parseSupplyPage(html, result) {
    // Look for supply levels in HTML
    // Common pattern: ink/toner name followed by percentage
    const supplyPattern = /(?:ink|toner|cartridge|inchiostro)\s*(?:(?:nero|black|cyan|ciano|magenta|yellow|giallo|photo)[\w\s]*)[^<\d]*?(\d+)\s*%/gi;
    for (const m of html.matchAll(supplyPattern)) {
      // Just log for now, supplies are primarily from SNMP
      console.log(`[Scraper] Supply found in HTML: ${m[0]}`);
    }
  }

  parseReplacementPage(html, result) {
    if (!result.periodic_parts) result.periodic_parts = {};
    
    const partPatterns = [
      { key: 'head_unit', patterns: [/head\s*unit[^<\d]*?([\d.]+)\s*%/gi, /testina[^<\d]*?([\d.]+)\s*%/gi] },
      { key: 'maintenance_unit', patterns: [
        /maintenance\s*(?:unit|box|kit)[^<\d]*?([\d.]+)\s*%/gi,
        /maint[^<\d]*?([\d.]+)\s*%/gi,
        /manutenzione[^<\d]*?([\d.]+)\s*%/gi,
      ]},
      { key: 'fuser', patterns: [/fuser[^<\d]*?([\d.]+)\s*%/gi, /fusore[^<\d]*?([\d.]+)\s*%/gi] },
      { key: 'transfer_belt', patterns: [
        /transfer\s*belt[^<\d]*?([\d.]+)\s*%/gi,
        /cinghia[^<\d]*?([\d.]+)\s*%/gi,
        /transfer\s*unit[^<\d]*?([\d.]+)\s*%/gi,
      ]},
      { key: 'post_head_sensor', patterns: [/post[\-\s]*head[^<\d]*?([\d.]+)\s*%/gi] },
      { key: 'waste_ink_pad', patterns: [
        /waste\s*ink\s*(?:pad|box|collector)[^<\d]*?([\d.]+)\s*%/gi,
        /raccolta\s*inchiostro[^<\d]*?([\d.]+)\s*%/gi,
      ]},
      // === Toshiba e-STUDIO specifici (Parts.htm) ===
      { key: 'drum_black', patterns: [
        /drum\s*(?:k|black|nero)[^<\d]*?([\d.]+)\s*%/gi,
        /tamburo\s*(?:k|nero)[^<\d]*?([\d.]+)\s*%/gi,
      ]},
      { key: 'drum_cyan', patterns: [
        /drum\s*(?:c|cyan|ciano)[^<\d]*?([\d.]+)\s*%/gi,
        /tamburo\s*(?:c|ciano)[^<\d]*?([\d.]+)\s*%/gi,
      ]},
      { key: 'drum_magenta', patterns: [
        /drum\s*(?:m|magenta)[^<\d]*?([\d.]+)\s*%/gi,
        /tamburo\s*magenta[^<\d]*?([\d.]+)\s*%/gi,
      ]},
      { key: 'drum_yellow', patterns: [
        /drum\s*(?:y|yellow|giallo)[^<\d]*?([\d.]+)\s*%/gi,
        /tamburo\s*(?:y|giallo)[^<\d]*?([\d.]+)\s*%/gi,
      ]},
      { key: 'developer_black', patterns: [
        /develop(?:er)?\s*(?:k|black|nero)[^<\d]*?([\d.]+)\s*%/gi,
        /sviluppatore\s*(?:k|nero)[^<\d]*?([\d.]+)\s*%/gi,
      ]},
      { key: 'developer_cyan', patterns: [
        /develop(?:er)?\s*(?:c|cyan|ciano)[^<\d]*?([\d.]+)\s*%/gi,
      ]},
      { key: 'developer_magenta', patterns: [
        /develop(?:er)?\s*(?:m|magenta)[^<\d]*?([\d.]+)\s*%/gi,
      ]},
      { key: 'developer_yellow', patterns: [
        /develop(?:er)?\s*(?:y|yellow|giallo)[^<\d]*?([\d.]+)\s*%/gi,
      ]},
      { key: 'waste_toner_box', patterns: [
        /waste\s*toner\s*(?:box|container|bottle)[^<\d]*?([\d.]+)\s*%/gi,
        /toner\s*di\s*recupero[^<\d]*?([\d.]+)\s*%/gi,
        /vaschetta\s*toner[^<\d]*?([\d.]+)\s*%/gi,
      ]},
      { key: 'second_transfer_roller', patterns: [
        /(?:2nd|second)\s*transfer\s*roller[^<\d]*?([\d.]+)\s*%/gi,
      ]},
      { key: 'separation_roller', patterns: [
        /separation\s*roller[^<\d]*?([\d.]+)\s*%/gi,
        /rullo\s*separazione[^<\d]*?([\d.]+)\s*%/gi,
      ]},
    ];

    for (const pp of partPatterns) {
      for (const pat of pp.patterns) {
        for (const m of html.matchAll(pat)) {
          const num = parseFloat(m[1]);
          if (!isNaN(num) && num >= 0 && num <= 100 && !result.periodic_parts[pp.key]) {
            result.periodic_parts[pp.key] = num;
          }
        }
      }
    }

    // Also look for table-based replacement parts
    const tdPairRegex = /<td[^>]*>([^<]*)<\/td>\s*<td[^>]*>([^<]*)<\/td>/gi;
    for (const m of html.matchAll(tdPairRegex)) {
      const label = m[1].trim().toLowerCase();
      const value = m[2].trim();
      const pctMatch = value.match(/([\d.]+)\s*%/);
      if (!pctMatch) continue;
      const pct = parseFloat(pctMatch[1]);
      if (isNaN(pct) || pct < 0 || pct > 100) continue;

      if (label.includes('head unit') || label.includes('testina')) {
        if (!result.periodic_parts.head_unit) result.periodic_parts.head_unit = pct;
      } else if (label.includes('maintenance') || label.includes('manutenzione') || label.includes('maint')) {
        if (!result.periodic_parts.maintenance_unit) result.periodic_parts.maintenance_unit = pct;
      } else if (label.includes('fuser') || label.includes('fusore')) {
        if (!result.periodic_parts.fuser) result.periodic_parts.fuser = pct;
      } else if (label.includes('transfer') || label.includes('cinghia')) {
        if (!result.periodic_parts.transfer_belt) result.periodic_parts.transfer_belt = pct;
      } else if (label.includes('post') && label.includes('head')) {
        if (!result.periodic_parts.post_head_sensor) result.periodic_parts.post_head_sensor = pct;
      }
    }
  }

  parseErrorPage(html, result) {
    if (!result.error_history) result.error_history = [];

    // Look for error entries in tables
    const errorPattern = /(?:error|errore|jam|inceppamento|warning|avviso)[^<]*?(?:code|codice)?\s*[:\s]?\s*([A-Z0-9\-]+)[^<]*?(\d{4}[-\/]\d{2}[-\/]\d{2}|\d{2}[-\/]\d{2}[-\/]\d{4})/gi;
    for (const m of html.matchAll(errorPattern)) {
      result.error_history.push({
        code: m[1],
        date: m[2],
        raw: m[0].substring(0, 200),
      });
    }

    // Table-based errors
    const rowRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
    for (const row of html.matchAll(rowRegex)) {
      const cells = [...row[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map(c => c[1].replace(/<[^>]+>/g, '').trim());
      if (cells.length >= 3) {
        const hasDate = cells.some(c => /\d{4}[-\/]\d{2}[-\/]\d{2}/.test(c));
        const hasCode = cells.some(c => /^[A-Z0-9\-]{3,}$/.test(c));
        if (hasDate && hasCode) {
          const dateCell = cells.find(c => /\d{4}[-\/]\d{2}[-\/]\d{2}/.test(c));
          const codeCell = cells.find(c => /^[A-Z0-9\-]{3,}$/.test(c));
          result.error_history.push({
            code: codeCell || '',
            date: dateCell || '',
            description: cells.filter(c => c !== dateCell && c !== codeCell).join(' ').substring(0, 200),
          });
        }
      }
    }

    // Limit error history
    if (result.error_history.length > 50) {
      result.error_history = result.error_history.slice(0, 50);
    }
  }

  parseFirmware(html, result) {
    if (result.firmware) return;
    const fwPatterns = [
      /firmware[^<]*?(?:version)?[^<]*?[\s:]+?([A-Za-z0-9\.\-_]+)/gi,
      /(?:system|rom)\s*version[^<]*?[\s:]+?([A-Za-z0-9\.\-_]+)/gi,
      /(?:engine|controller)\s*(?:firmware|version)[^<]*?[\s:]+?([A-Za-z0-9\.\-_]+)/gi,
    ];
    for (const pat of fwPatterns) {
      const matches = [...html.matchAll(pat)];
      if (matches.length > 0 && !result.firmware) {
        result.firmware = matches[0][1];
      }
    }
  }

  /**
   * Fetch a page from the printer via HTTP.
   * @param {string} ip
   * @param {string} path
   * @param {boolean} useHttps
   * @param {string|null} cookies — coppia name=value (es. "SessionID=abcd; Lang=en")
   *                                da inviare nell'header Cookie. Necessario per
   *                                Toshiba TopAccess autenticato.
   * @param {{username:string,password:string}|null} basicAuth — credenziali per
   *                                HTTP Basic Auth (Epson/Brother admin pages).
   */
  fetchPage(ip, path, useHttps = false, cookies = null, basicAuth = null) {
    return new Promise((resolve, reject) => {
      const client = useHttps ? https : http;

      const headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) CN-Agent/1.0',
        'Accept': 'text/html,application/xhtml+xml,*/*',
        'Accept-Language': 'it,en;q=0.9',
      };
      if (cookies) headers['Cookie'] = cookies;
      if (basicAuth?.username) {
        const token = Buffer.from(`${basicAuth.username}:${basicAuth.password || ''}`).toString('base64');
        headers['Authorization'] = `Basic ${token}`;
      }

      const options = {
        hostname: ip,
        port: useHttps ? 443 : 80,
        path: path,
        method: 'GET',
        timeout: this.timeout,
        headers,
        rejectUnauthorized: false,
      };

      const req = client.request(options, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          const redirectPath = res.headers.location.startsWith('http')
            ? new URL(res.headers.location).pathname
            : res.headers.location;
          res.resume();
          this.fetchPage(ip, redirectPath, useHttps, cookies, basicAuth).then(resolve).catch(reject);
          return;
        }

        if (res.statusCode !== 200) {
          res.resume();
          resolve(null);
          return;
        }

        let data = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => { data += chunk; if (data.length > 500000) res.destroy(); });
        res.on('end', () => resolve(data));
      });

      req.on('error', () => resolve(null));
      req.on('timeout', () => { req.destroy(); resolve(null); });
      req.end();
    });
  }
}

/**
 * Parse a number string that may contain commas, dots, or apostrophes as separators
 */
function parseNumber(str) {
  if (!str) return 0;
  str = str.trim();
  // Remove spaces
  str = str.replace(/\s/g, '');
  // Handle various thousand separators: 341.895 or 341,895 or 341'895
  // If there's exactly one dot/comma and 3 digits after, it's a thousand separator
  const cleaned = str.replace(/[',]/g, '').replace(/\.(?=\d{3}(?:\D|$))/g, '');
  const num = parseInt(cleaned, 10);
  return isNaN(num) ? 0 : num;
}

module.exports = { TopAccessScraper };
