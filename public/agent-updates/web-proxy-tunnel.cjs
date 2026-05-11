/**
 * Web Proxy Tunnel — v4.5.0 (Group A.1)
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
 */

const WebSocket = require('ws');
const fetch = require('node-fetch');
const https = require('https');
const { APP_VERSION } = require('./version.cjs');

const SUPABASE_URL = 'https://rfkvdqxtgozshtmypwis.supabase.co';
const RECONNECT_BACKOFF_MS = [1000, 2000, 5000, 10000, 30000];
const PING_INTERVAL_MS = 30000;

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

  async _handleHttpRequest(sessionToken, session, msg) {
    const { request_id, method, path, headers, body_base64 } = msg;
    const start = Date.now();
    session.requestCount++;

    try {
      const fetchHeaders = { ...(headers || {}) };
      delete fetchHeaders['host'];
      delete fetchHeaders['Host'];
      delete fetchHeaders['cookie'];
      delete fetchHeaders['Cookie'];
      // v4.9.3: force identity encoding (we want decompressed bodies)
      fetchHeaders['Accept-Encoding'] = 'identity';

      // v4.9.2: inject session cookie jar
      if (session.cookieJar.size > 0) {
        fetchHeaders['Cookie'] = Array.from(session.cookieJar.entries())
          .map(([k, v]) => `${k}=${v}`).join('; ');
      }

      // v4.9.2: follow redirects up to 5 hops, preserving cookies
      let currentPath = path || '/';
      let res, buf;
      const maxHops = 5;
      for (let hop = 0; hop < maxHops; hop++) {
        const targetUrl = currentPath.match(/^https?:\/\//)
          ? currentPath
          : `${session.target.protocol}://${session.target.ip}:${session.target.port}${currentPath.startsWith('/') ? currentPath : '/' + currentPath}`;

        const fetchOpts = {
          method: hop === 0 ? (method || 'GET') : 'GET',
          headers: fetchHeaders,
          redirect: 'manual',
          timeout: 15000,
          // v5.0.1: bypass self-signed cert verification per device locali
          agent: targetUrl.startsWith('https:') ? insecureHttpsAgent : undefined,
        };
        if (hop === 0 && body_base64) {
          fetchOpts.body = Buffer.from(body_base64, 'base64');
        }

        res = await fetch(targetUrl, fetchOpts);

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
    } catch (err) {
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
