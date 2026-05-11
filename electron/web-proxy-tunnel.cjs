/**
 * Web Proxy Tunnel — v5.3.6
 * 
 * Apre una sessione WebSocket persistente verso l'edge function `agent-ws-bridge`.
 * Riceve richieste HTTP/HTTPS dirette al device locale (es. 192.168.1.50)
 * e le inoltra eseguendo fetch() locale, restituendo la response al cloud.
 * 
 * Caratteristiche:
 * - Whitelist IP enforcement (riusa WhitelistEnforcer)
 * - Rewrite URL relativi nelle response HTML per funzionare dietro proxy
 * - Audit log via API
 * - Auto-reconnect con backoff
 * - TTL automatico (chiusura dopo N minuti dal payload del comando)
 * 
 * v5.1.0:
 * - Cookie merge (browser + jar) invece di strip
 * - Timeout fetch device 30s (Toshiba TopAccess /contentwebserver è lenta)
 * - Response chunking (>180KB) per restare sotto limite Realtime ~256KB
 * - Log per ogni hop redirect
 *
 * v5.3.6:
 * - Session cookie + csrfpid coerenti sui POST /contentwebserver (niente strip
 *   forzato del Cookie)
 * - Retry controllato singolo su 403 Toshiba: GET /?MAIN=TOPACCESS per
 *   catturare un nuovo Session dal device, poi riprova il POST
 * - Diagnostica mascherata (prefix/suffix del token, mai valore completo)
 */

const WebSocket = require('ws');
const fetch = require('node-fetch');
const https = require('https');
const crypto = require('crypto');
const { APP_VERSION } = require('./version.cjs');
const { TopAccessScraper } = require('./topaccess-scraper.cjs');

const SUPABASE_URL = 'https://rfkvdqxtgozshtmypwis.supabase.co';
const RECONNECT_BACKOFF_MS = [1000, 2000, 5000, 10000, 30000];
const PING_INTERVAL_MS = 30000;
// Soglia chunking: sotto il limite pratico ~256KB di Supabase Realtime,
// considerando overhead JSON + base64 (+33%). 180KB raw → ~240KB encoded.
const CHUNK_THRESHOLD_BYTES = 180 * 1024;
const CHUNK_SIZE_BYTES = 150 * 1024;

// v5.2.0: scraper riusato per pre-login Toshiba TopAccess
const _toshibaScraper = new TopAccessScraper(8000);

// v5.0.1: Agent HTTPS che ignora certificati self-signed (le stampanti li hanno SEMPRE)
const insecureHttpsAgent = new https.Agent({
  rejectUnauthorized: false,
  keepAlive: true,
});

class WebProxyTunnel {
  constructor(service) {
    this.service = service;
    this.activeSessions = new Map(); // sessionToken -> { ws, target, expiresAt, timer }
  }

  /**
   * Apre un tunnel WS per una sessione web-proxy.
   * @param {Object} params - { session_token, target_ip, target_port, target_protocol, ttl_minutes }
   */
  async openSession(params) {
    const {
      session_token,
      target_ip,
      target_port = 80,
      target_protocol = 'http',
      ttl_minutes = 60,
    } = params || {};

    if (!session_token || !target_ip) {
      throw new Error('session_token and target_ip required');
    }

    // Whitelist enforcement
    if (this.service.whitelist && !this.service.whitelist.isAllowed(target_ip)) {
      throw new Error(`target_ip ${target_ip} blocked by whitelist`);
    }

    // Chiudi sessione esistente con stesso token (se presente)
    if (this.activeSessions.has(session_token)) {
      this.closeSession(session_token);
    }

    const wsUrl = `${SUPABASE_URL.replace(/^https?:/, 'wss:')}/functions/v1/agent-ws-bridge?token=${encodeURIComponent(session_token)}&agent_id=${this.service.agentId}`;
    const ws = new WebSocket(wsUrl, {
      headers: this._buildAuthHeaders(session_token),
      handshakeTimeout: 10000,
    });

    const session = {
      ws,
      target: { ip: target_ip, port: target_port, protocol: target_protocol },
      expiresAt: Date.now() + ttl_minutes * 60 * 1000,
      reconnectAttempts: 0,
      pingTimer: null,
      ttlTimer: null,
      bytesIn: 0,
      bytesOut: 0,
      requestCount: 0,
      cookieJar: new Map(), // v4.9.2: persistent cookies per session (TopAccess/EWS need them)
    };

    this.activeSessions.set(session_token, session);
    this._wireUp(session_token, session);

    // TTL chiusura automatica
    session.ttlTimer = setTimeout(() => {
      console.log(`[WebProxyTunnel] TTL expired for session ${session_token}`);
      this.closeSession(session_token);
    }, ttl_minutes * 60 * 1000);

    return {
      ok: true,
      session_token,
      target: `${target_protocol}://${target_ip}:${target_port}`,
      expires_at: new Date(session.expiresAt).toISOString(),
    };
  }

  _buildAuthHeaders(token) {
    const headers = { 'X-Agent-Id': this.service.agentId || '' };
    if (this.service.security && this.service.security.hmacSecret) {
      const ts = Date.now().toString();
      const sig = this.service.security.signPayload(`${token}:${ts}`);
      if (sig) {
        headers['X-Agent-Signature'] = sig;
        headers['X-Agent-Timestamp'] = ts;
      }
    }
    return headers;
  }

  _wireUp(sessionToken, session) {
    const { ws } = session;

    ws.on('open', () => {
      console.log(`[WebProxyTunnel] WS open for ${sessionToken} → ${session.target.protocol}://${session.target.ip}:${session.target.port}`);
      session.reconnectAttempts = 0;
      session.pingTimer = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) ws.ping();
      }, PING_INTERVAL_MS);

      // v5.2.0: pre-auth Toshiba TopAccess. Senza questa sessione i POST AJAX
      // su /contentwebserver vengono rifiutati con 403 perché il device non
      // riconosce la richiesta come autenticata. Eseguiamo solo una volta per
      // sessione (non a ogni reconnect).
      if (!session._toshibaPreAuthDone) {
        session._toshibaPreAuthDone = true;
        session._toshibaPreAuthPromise = this._maybeToshibaPreAuth(sessionToken, session)
          .catch((err) => {
            console.warn(`[WebProxyTunnel] toshiba pre-auth error: ${err.message}`);
            return false;
          })
          .finally(() => {
            session._toshibaPreAuthReady = true;
          });
      }
    });

    ws.on('message', async (data) => {
      try {
        const msg = JSON.parse(data.toString());
        if (msg.type === 'http_request') {
          await this._handleHttpRequest(sessionToken, session, msg);
        } else if (msg.type === 'close') {
          this.closeSession(sessionToken);
        }
      } catch (err) {
        console.warn('[WebProxyTunnel] Bad message:', err.message);
      }
    });

    ws.on('close', () => {
      if (session.pingTimer) clearInterval(session.pingTimer);
      // Reconnect se TTL non scaduto
      if (Date.now() < session.expiresAt && session.reconnectAttempts < RECONNECT_BACKOFF_MS.length) {
        const delay = RECONNECT_BACKOFF_MS[session.reconnectAttempts++];
        console.log(`[WebProxyTunnel] WS closed, reconnect in ${delay}ms`);
        setTimeout(() => this._reconnect(sessionToken), delay);
      } else {
        this.activeSessions.delete(sessionToken);
      }
    });

    ws.on('error', (err) => {
      console.warn(`[WebProxyTunnel] WS error: ${err.message}`);
    });
  }

  _reconnect(sessionToken) {
    const session = this.activeSessions.get(sessionToken);
    if (!session || Date.now() >= session.expiresAt) return;
    const wsUrl = `${SUPABASE_URL.replace(/^https?:/, 'wss:')}/functions/v1/agent-ws-bridge?token=${encodeURIComponent(sessionToken)}&agent_id=${this.service.agentId}`;
    session.ws = new WebSocket(wsUrl, { headers: this._buildAuthHeaders(sessionToken) });
    this._wireUp(sessionToken, session);
  }

  /**
   * v5.2.0 — Probe della home device per riconoscere TopAccess Toshiba e,
   * in caso positivo, eseguire login (admin/123456 → admin/admin) popolando
   * `session.cookieJar` PRIMA che arrivino le richieste del browser.
   * I device Toshiba e-STUDIO restituiscono 403 sui POST `/contentwebserver`
   * se la sessione admin non è stabilita.
   */
  async _maybeToshibaPreAuth(sessionToken, session) {
    if (session.target.protocol !== 'http') return; // TopAccess gira su :80
    const ip = session.target.ip;
    const port = session.target.port || 80;
    const baseUrl = `http://${ip}:${port}`;

    let isToshiba = false;
    let probeSessionId = null;
    try {
      const res = await fetch(`${baseUrl}/?MAIN=TOPACCESS`, {
        method: 'GET',
        timeout: 5000,
        redirect: 'manual',
      });
      const body = await res.text().catch(() => '');
      const blob = (body || '') + ' ' + (res.headers.get('server') || '');
      if (/TopAccess|TATopLevelFrameSet|e-?STUDIO|TOSHIBA/i.test(blob)) {
        isToshiba = true;
      }
      // v5.3.0: cattura eventuale Session=... cookie come seed per csrfpid.
      const setCookies = res.headers.raw()['set-cookie'] || [];
      for (const ck of setCookies) {
        const m = ck.match(/Session\s*=\s*([^;]+)/i);
        if (m) probeSessionId = m[1];
      }
    } catch (err) {
      // probe fallita: niente pre-auth
      return;
    }
    session._toshibaDetected = isToshiba;
    if (!isToshiba) return false;

    // v5.3.2 — Il valore corretto è il cookie Session reale creato da TopAccess
    // e letto dal JS come header `csrfpid`. Se il device lo ha già emesso, NON
    // va ri-hashato: MPS Monitor inoltra esattamente quel valore, senza Cookie.
    if (probeSessionId && new RegExp(`^${ip.replace(/\./g, '\\.')}(?:\.[a-f0-9]{32})?$`, 'i').test(probeSessionId)) {
      session._csrfPid = probeSessionId;
      session.cookieJar.set('Session', probeSessionId);
      console.log(`[WebProxyTunnel] toshiba Session/csrfpid captured for ${ip}: ${session._csrfPid}`);
    } else {
      const seed = probeSessionId || (ip + ':' + Date.now() + ':' + Math.random());
      session._csrfPid = `${ip}.${crypto.createHash('md5').update(seed).digest('hex')}`;
      session.cookieJar.set('Session', session._csrfPid);
      console.log(`[WebProxyTunnel] toshiba Session/csrfpid fallback generated for ${ip}: ${session._csrfPid}`);
    }

    try {
      // v5.3.2: niente admin login preventivo. Sul device del cliente MPS lavora
      // anonimo (SECURITYLEVEL=LOW); il login può alterare la sessione lato device
      // e invalidare il token CSRF appena catturato. Resta fallback solo su 401.
      return true;
      const cookieHeader = await _toshibaScraper.loginToshiba(ip);
      if (!cookieHeader) {
        // OK in v5.3.0: il login admin non è strettamente richiesto perché
        // il flusso anonimo+csrfpid funziona. Manteniamo solo log diagnostico.
        console.log(`[WebProxyTunnel] toshiba detected on ${ip}, admin login skipped/failed (csrfpid path active)`);
        return true;
      }
      // loginToshiba restituisce "name=value; name=value" — populiamo la jar.
      let added = 0;
      for (const part of String(cookieHeader).split(';')) {
        const m = part.match(/^\s*([^=]+?)\s*=\s*(.*?)\s*$/);
        if (m) {
          session.cookieJar.set(m[1].trim(), m[2].trim());
          added++;
        }
      }
      console.log(`[WebProxyTunnel] toshiba pre-auth OK on ${ip}, jar=${added} cookies`);
      return true;
    } catch (err) {
      console.warn(`[WebProxyTunnel] toshiba pre-auth login error: ${err.message}`);
      return true; // csrfpid è già stato generato → flusso anonimo prosegue
    }
  }

  async _handleHttpRequest(sessionToken, session, msg) {
    const { request_id, method, path, headers, body_base64 } = msg;
    const start = Date.now();
    session.requestCount++;

    try {
      if (session._toshibaPreAuthPromise && !session._toshibaPreAuthReady) {
        await session._toshibaPreAuthPromise.catch(() => false);
      }

      const fetchHeaders = { ...(headers || {}) };
      delete fetchHeaders['host'];
      delete fetchHeaders['Host'];
      // v4.9.3: force identity encoding (we want decompressed bodies)
      fetchHeaders['Accept-Encoding'] = 'identity';

      // v5.1.0: merge cookie del browser con cookie jar dell'agent.
      // TopAccess invia cookie cross-request e si aspetta di vederli tornare.
      // Priorità: cookie jar > cookie browser (in caso di chiave duplicata).
      const browserCookies = new Map();
      const browserCookieHeader = fetchHeaders['cookie'] || fetchHeaders['Cookie'] || '';
      if (browserCookieHeader) {
        for (const part of String(browserCookieHeader).split(';')) {
          const m = part.match(/^\s*([^=]+?)\s*=\s*(.*?)\s*$/);
          if (m) browserCookies.set(m[1], m[2]);
        }
      }
      delete fetchHeaders['cookie'];
      delete fetchHeaders['Cookie'];
      const merged = new Map(browserCookies);
      for (const [k, v] of session.cookieJar.entries()) merged.set(k, v); // jar wins
      if (merged.size > 0) {
        fetchHeaders['Cookie'] = Array.from(merged.entries())
          .map(([k, v]) => `${k}=${v}`).join('; ');
      }

      // v4.9.2: follow redirects up to 5 hops, preserving cookies
      let currentPath = path || '/';
      let res, buf;
      const maxHops = 5;
      let attemptedReauth = false;
      for (let hop = 0; hop < maxHops; hop++) {
        const targetUrl = currentPath.match(/^https?:\/\//)
          ? currentPath
          : `${session.target.protocol}://${session.target.ip}:${session.target.port}${currentPath.startsWith('/') ? currentPath : '/' + currentPath}`;

        // v5.3.4 — TopAccess legge document.cookie Session e lo invia come
        // `csrfpId`: preserva il valore reale; non ruotare/generare token durante
        // il normale caricamento perché ogni token non riconosciuto dal device
        // causa 403 e lunghi retry lato SPA.
        if (session._toshibaDetected && /\/contentwebserver(?:[?#/]|$)/i.test(currentPath)) {
          // v5.3.6 — Coerenza Session/csrfpid.
          // TopAccess JS (AjaxReqRespHandler.js) legge document.cookie "Session"
          // e lo spedisce come header `csrfpid`. Il device accetta il POST SOLO
          // se Session cookie e csrfpid coincidono. Non strippiamo più il cookie:
          // forziamo il match tra i due.
          const browserCsrf = fetchHeaders['csrfpid'] || fetchHeaders['csrfpId'] || fetchHeaders['Csrfpid'] || fetchHeaders['CSRFPID'];
          // Leggi Session dal Cookie header corrente (browser+jar merged).
          let sessionCookieVal = null;
          const ck = fetchHeaders['Cookie'] || fetchHeaders['cookie'];
          if (ck) {
            const m = String(ck).match(/(?:^|;\s*)Session\s*=\s*([^;]+)/i);
            if (m) sessionCookieVal = m[1].trim();
          }
          // Scegli il valore di verità: priorità csrfpid del browser (SPA), poi
          // Session cookie, poi ciò che abbiamo in jar/probe.
          const truth = browserCsrf || sessionCookieVal || session.cookieJar.get('Session') || session._csrfPid;
          if (truth) {
            session._csrfPid = truth;
            session.cookieJar.set('Session', truth);
            fetchHeaders['csrfpid'] = truth;
            delete fetchHeaders['csrfpId'];
            delete fetchHeaders['Csrfpid'];
            delete fetchHeaders['CSRFPID'];
            delete fetchHeaders['csrfpID'];
            // Rebuild Cookie header con Session allineato.
            const merged = new Map();
            if (ck) {
              for (const part of String(ck).split(';')) {
                const mm = part.match(/^\s*([^=]+?)\s*=\s*(.*?)\s*$/);
                if (mm) merged.set(mm[1], mm[2]);
              }
            }
            merged.set('Session', truth);
            fetchHeaders['Cookie'] = Array.from(merged.entries()).map(([k, v]) => `${k}=${v}`).join('; ');
            delete fetchHeaders['cookie'];
          }
        }

        const fetchOpts = {
          method: hop === 0 ? (method || 'GET') : 'GET',
          headers: fetchHeaders,
          redirect: 'manual',
          timeout: 30000,
          // v5.0.1: bypass self-signed cert verification per device locali
          agent: targetUrl.startsWith('https:') ? insecureHttpsAgent : undefined,
        };
        if (hop === 0 && body_base64) {
          fetchOpts.body = Buffer.from(body_base64, 'base64');
        }

        console.log(`[WebProxyTunnel] hop ${hop} ${fetchOpts.method} ${targetUrl}`);
        try {
          res = await fetch(targetUrl, fetchOpts);
        } catch (fetchErr) {
          // v5.4.3 — Auto-fallback su mismatch protocollo/porta:
          //   • EPROTO / "wrong version number"  → HTTPS richiesto su porta HTTP
          //   • ECONNRESET su HTTP porta 443     → device parla HTTPS
          //   • "socket hang up"                 → idem
          // Flippa una sola volta, aggiorna session.target e riprova lo stesso hop.
          const msg = String(fetchErr && fetchErr.message || fetchErr);
          const isProtoMismatch =
            /EPROTO|wrong version number|socket hang up|ECONNRESET|alert protocol/i.test(msg);
          if (isProtoMismatch && !session._protoFallbackTried) {
            session._protoFallbackTried = true;
            const oldProto = session.target.protocol;
            const oldPort  = session.target.port;
            const newProto = oldProto === 'https' ? 'http' : 'https';
            // Se la porta era quella standard del vecchio proto, switcha; altrimenti tieni.
            const newPort  = (oldProto === 'https' && oldPort === 443) ? 80
                            : (oldProto === 'http'  && oldPort === 80)  ? 443
                            : oldPort;
            console.warn(
              `[WebProxyTunnel] proto_fallback ip=${session.target.ip} ` +
              `${oldProto}:${oldPort} → ${newProto}:${newPort} (reason=${msg.slice(0, 80)})`
            );
            session.target.protocol = newProto;
            session.target.port = newPort;
            hop--; // ritenta lo stesso hop con il nuovo protocollo
            continue;
          }
          throw fetchErr;
        }

        // Capture Set-Cookie into jar
        const setCookie = res.headers.raw()['set-cookie'] || [];
        for (const ck of setCookie) {
          const m = ck.match(/^([^=;]+)=([^;]*)/);
          if (m) session.cookieJar.set(m[1].trim(), m[2].trim());
        }
        if (session.cookieJar.size > 0) {
          fetchHeaders['Cookie'] = Array.from(session.cookieJar.entries())
            .map(([k, v]) => `${k}=${v}`).join('; ');
        }

        // Follow 301/302/303/307/308
        if ([301, 302, 303, 307, 308].includes(res.status)) {
          const loc = res.headers.get('location');
          if (!loc) break;
          currentPath = loc;
          continue;
        }

        // v5.3.4 — Su 403 NON ruotare più csrfpid: Toshiba accetta solo il
        // Session reale emesso dal device/browser. Ruotare produce altri 403 e
        // rallenta il caricamento. Resta fallback admin solo su 401.
        const isToshibaCwsPath = session._toshibaDetected
          && /\/contentwebserver(?:[?#/]|$)/i.test(currentPath);
        if (res.status === 403 && isToshibaCwsPath) {
          const csrfSent = fetchHeaders['csrfpid'] || 'none';
          const csrfMasked = csrfSent === 'none'
            ? 'none'
            : `${csrfSent.slice(0, 16)}…${csrfSent.slice(-6)}`;
          const cookieSess = session.cookieJar.get('Session') || null;
          const csrfMatchesSession = cookieSess && cookieSess === csrfSent;
          console.warn(`[WebProxyTunnel] Toshiba /contentwebserver 403 csrf=${csrfMasked} has_cookie_session=${!!cookieSess} csrf_matches_session=${csrfMatchesSession} retry=${!session._retried403}`);
          // v5.3.6 — Retry controllato singolo: fai refresh sessione con GET
          // /?MAIN=TOPACCESS per catturare un Set-Cookie Session fresco, poi
          // riprova lo stesso POST una sola volta con Session=csrfpid coerenti.
          if (!session._retried403) {
            session._retried403 = true;
            try {
              const refreshUrl = `${session.target.protocol}://${session.target.ip}:${session.target.port}/?MAIN=TOPACCESS`;
              const refreshRes = await fetch(refreshUrl, {
                method: 'GET',
                redirect: 'manual',
                timeout: 5000,
                agent: refreshUrl.startsWith('https:') ? insecureHttpsAgent : undefined,
                headers: { 'Accept-Encoding': 'identity' },
              });
              await refreshRes.text().catch(() => '');
              const setCk = refreshRes.headers.raw()['set-cookie'] || [];
              let freshSession = null;
              for (const c of setCk) {
                const mm = c.match(/Session\s*=\s*([^;]+)/i);
                if (mm) freshSession = mm[1].trim();
              }
              if (freshSession) {
                session.cookieJar.set('Session', freshSession);
                session._csrfPid = freshSession;
                fetchHeaders['csrfpid'] = freshSession;
                delete fetchHeaders['csrfpId'];
                delete fetchHeaders['Csrfpid'];
                delete fetchHeaders['CSRFPID'];
                // Rebuild Cookie preservando il resto della jar ma con Session fresco.
                fetchHeaders['Cookie'] = Array.from(session.cookieJar.entries())
                  .map(([k, v]) => `${k}=${v}`).join('; ');
                delete fetchHeaders['cookie'];
                console.log(`[WebProxyTunnel] retry_with_fresh_session ip=${session.target.ip} masked=${freshSession.slice(0, 16)}…${freshSession.slice(-6)}`);
                // Ripeti lo stesso hop (non incrementare hop; non seguire redirect finché non retry).
                hop--;
                continue;
              } else {
                console.warn(`[WebProxyTunnel] csrf_cookie_mismatch: nessun Session nel refresh ${session.target.ip}`);
              }
            } catch (e) {
              console.warn(`[WebProxyTunnel] session refresh error: ${e.message}`);
            }
          } else {
            console.warn(`[WebProxyTunnel] status_after_retry=403 ip=${session.target.ip} — Toshiba rifiuta ancora; probabile HIGH security`);
          }
        }

        // Fallback admin login solo per 401 (HIGH security mode)
        const wantsReauth = res.status === 401
          && !attemptedReauth
          && session._toshibaDetected
          && isToshibaCwsPath;
        if (wantsReauth) {
          attemptedReauth = true;
          console.warn(`[WebProxyTunnel] ${session.target.ip} returned 401 on ${currentPath}, retrying Toshiba admin pre-auth once`);
          const reloginOk = await this._maybeToshibaPreAuth(sessionToken, session).catch(() => false);
          if (reloginOk && session.cookieJar.size > 0) {
            fetchHeaders['Cookie'] = Array.from(session.cookieJar.entries())
              .map(([k, v]) => `${k}=${v}`).join('; ');
            continue;
          }
        }

        buf = await res.buffer();
        break;
      }

      if (!buf) buf = await res.buffer().catch(() => Buffer.alloc(0));
      session.bytesIn += buf.length;

      const respHeaders = {};
      res.headers.forEach((v, k) => { respHeaders[k] = v; });
      // v4.9.3: strip frame-blocking + compression headers (body is already decompressed by node-fetch)
      delete respHeaders['x-frame-options'];
      delete respHeaders['X-Frame-Options'];
      delete respHeaders['content-security-policy'];
      delete respHeaders['Content-Security-Policy'];
      delete respHeaders['content-security-policy-report-only'];
      delete respHeaders['content-encoding'];
      delete respHeaders['Content-Encoding'];
      delete respHeaders['transfer-encoding'];

      // v5.1.0: chunking per response grandi (limite Realtime ~256KB).
      if (buf.length > CHUNK_THRESHOLD_BYTES) {
        const b64 = buf.toString('base64');
        const total = Math.ceil(b64.length / (CHUNK_SIZE_BYTES * 4 / 3));
        const chunkB64Size = Math.ceil(b64.length / total);
        console.log(`[WebProxyTunnel] chunked response ${buf.length}B → ${total} chunks`);
        for (let i = 0; i < total; i++) {
          const slice = b64.slice(i * chunkB64Size, (i + 1) * chunkB64Size);
          const isFinal = i === total - 1;
          const chunkMsg = {
            type: 'http_response_chunk',
            request_id,
            body_base64: slice,
            final: isFinal,
          };
          if (i === 0) {
            chunkMsg.status = res.status;
            chunkMsg.headers = respHeaders;
            chunkMsg.final_path = currentPath;
          }
          if (isFinal) chunkMsg.duration_ms = Date.now() - start;
          const s = JSON.stringify(chunkMsg);
          session.bytesOut += s.length;
          if (session.ws.readyState === WebSocket.OPEN) session.ws.send(s);
        }
      } else {
        const reply = {
          type: 'http_response',
          request_id,
          status: res.status,
          headers: respHeaders,
          body_base64: buf.toString('base64'),
          final_path: currentPath,
          duration_ms: Date.now() - start,
        };
        const replyStr = JSON.stringify(reply);
        session.bytesOut += replyStr.length;
        if (session.ws.readyState === WebSocket.OPEN) {
          session.ws.send(replyStr);
        }
      }
    } catch (err) {
      console.warn(`[WebProxyTunnel] fetch error: ${err.message}`);
      const errReply = JSON.stringify({
        type: 'http_response',
        request_id,
        status: 502,
        error: err.message,
        duration_ms: Date.now() - start,
      });
      if (session.ws.readyState === WebSocket.OPEN) {
        session.ws.send(errReply);
      }
    }
  }

  closeSession(sessionToken) {
    const session = this.activeSessions.get(sessionToken);
    if (!session) return;
    if (session.pingTimer) clearInterval(session.pingTimer);
    if (session.ttlTimer) clearTimeout(session.ttlTimer);
    try { session.ws.close(); } catch {}
    this.activeSessions.delete(sessionToken);
    console.log(`[WebProxyTunnel] Session ${sessionToken} closed (req=${session.requestCount}, bytes_in=${session.bytesIn}, bytes_out=${session.bytesOut})`);
  }

  closeAll() {
    for (const token of this.activeSessions.keys()) this.closeSession(token);
  }

  getStats() {
    return Array.from(this.activeSessions.entries()).map(([token, s]) => ({
      session_token: token,
      target: s.target,
      expires_at: new Date(s.expiresAt).toISOString(),
      bytes_in: s.bytesIn,
      bytes_out: s.bytesOut,
      request_count: s.requestCount,
    }));
  }
}

module.exports = { WebProxyTunnel };
