/**
 * API Client — Comunicazione con Edge Function agent-data-ingest
 * Supporta sia attivazione via codice (nuovo) che login classico (legacy)
 * Include firma HMAC-SHA256 su tutte le richieste agent
 */

const fetch = require('node-fetch');
const { APP_VERSION } = require('./version.cjs');

const SUPABASE_URL = 'https://rfkvdqxtgozshtmypwis.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJma3ZkcXh0Z296c2h0bXlwd2lzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc2MjIxNzUsImV4cCI6MjA4MzE5ODE3NX0.dWU3uqpVbaVwXq-iwgXliy1ahfJsKeEtX_o-3TIylNM';

class ApiClient {
  constructor(securityManager = null) {
    this.baseUrl = `${SUPABASE_URL}/functions/v1/agent-data-ingest`;
    this.accessToken = null;
    this.refreshToken = null;
    this.expiresAt = null;
    this.agentId = null;
    this.useActivation = false;
    this.security = securityManager; // SecurityManager instance for HMAC
  }

  async activate(code) {
    const os = require('os');
    const res = await this.request('POST', 'activate', {
      code,
      hostname: os.hostname(),
      os_info: `${os.platform()} ${os.release()} (${os.arch()})`,
      agent_version: APP_VERSION,
    }, false);

    this.agentId = res.agent_id;
    this.useActivation = true;

    // Initialize HMAC with the secret from the server (stored in agent_instances.hmac_secret)
    if (res.hmac_secret && this.security) {
      this.security.init(res.hmac_secret);
    }

    return res;
  }

  async heartbeat(agentId, data) {
    if (this.useActivation) {
      return this.request('POST', 'heartbeat-agent', { agent_id: agentId, ...data }, false, true);
    }
    await this.ensureToken();
    return this.request('POST', 'heartbeat', { agent_id: agentId, ...data });
  }

  async sendReadings(agentId, readings) {
    if (this.useActivation) {
      // Rate limit readings to max 10/min
      if (this.security && !this.security.checkRateLimit('readings', 10)) {
        throw new Error('Rate limit exceeded for readings');
      }
      return this.request('POST', 'readings-agent', { agent_id: agentId, readings }, false, true);
    }
    await this.ensureToken();
    return this.request('POST', 'readings', { agent_id: agentId, readings });
  }

  async getConfig(agentId) {
    const endpoint = this.useActivation ? 'config-agent' : 'config';
    const url = `${this.baseUrl}/${endpoint}?agent_id=${agentId}`;
    const headers = { 'Content-Type': 'application/json', 'apikey': SUPABASE_ANON_KEY };
    if (!this.useActivation && this.accessToken) {
      headers['Authorization'] = `Bearer ${this.accessToken}`;
    }
    // Sign GET requests with agent_id as payload
    if (this.useActivation && this.security) {
      const timestamp = Date.now().toString();
      const signature = this.security.signPayload(`${agentId}:${timestamp}`);
      if (signature) {
        headers['X-Agent-Signature'] = signature;
        headers['X-Agent-Timestamp'] = timestamp;
        if (this.security.hmacSecret) {
          headers['X-Agent-Hmac-Register'] = this.security.hmacSecret;
        }
      }
    }
    const res = await fetch(url, { method: 'GET', headers });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `HTTP ${res.status}`);
    }
    return res.json();
  }

  async ensureToken() {
    if (this.useActivation) return;
    if (!this.accessToken) throw new Error('Non autenticato');
    if (this.expiresAt) {
      const expiryMs = this.expiresAt * 1000;
      if (Date.now() > expiryMs - 5 * 60 * 1000) {
        await this.refreshAccessToken();
      }
    }
  }

  async refreshAccessToken() {
    if (!this.refreshToken) throw new Error('No refresh token');
    const res = await this.request('POST', 'refresh', { refresh_token: this.refreshToken }, false);
    this.accessToken = res.access_token;
    this.refreshToken = res.refresh_token;
    this.expiresAt = res.expires_at;
  }

  async request(method, endpoint, body = null, auth = true, sign = false) {
    // Rate limit all requests (max 60/min per endpoint)
    if (this.security && !this.security.checkRateLimit(endpoint, 60)) {
      throw new Error(`Rate limit exceeded for ${endpoint}`);
    }

    const url = `${this.baseUrl}/${endpoint}`;
    const headers = { 'Content-Type': 'application/json', 'apikey': SUPABASE_ANON_KEY };
    if (auth && this.accessToken) {
      headers['Authorization'] = `Bearer ${this.accessToken}`;
    }

    const options = { method, headers };
    if (body) options.body = JSON.stringify(body);

    // HMAC signature for agent routes
    if (sign && this.security && options.body) {
      const timestamp = Date.now().toString();
      const signature = this.security.signPayload(`${options.body}:${timestamp}`);
      if (signature) {
        headers['X-Agent-Signature'] = signature;
        headers['X-Agent-Timestamp'] = timestamp;
        // Always include HMAC secret for re-sync capability
        if (this.security.hmacSecret) {
          headers['X-Agent-Hmac-Register'] = this.security.hmacSecret;
        }
      }
    }

    const res = await fetch(url, options);
    const text = await res.text();
    let data;
    try { data = JSON.parse(text); } catch { data = { raw: text }; }

    if (!res.ok) {
      console.error(`[ApiClient] HTTP ${res.status} on ${endpoint}:`, text.substring(0, 500));
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    return data;
  }

  async getProxyRequests(agentId) {
    // Rate limit proxy polling to max 30/min
    if (this.security && !this.security.checkRateLimit('proxy-requests', 30)) {
      return [];
    }
    const url = `${this.baseUrl}/proxy-requests?agent_id=${agentId}`;
    const headers = { 'Content-Type': 'application/json', 'apikey': SUPABASE_ANON_KEY };
    if (this.security) {
      const timestamp = Date.now().toString();
      const signature = this.security.signPayload(`${agentId}:${timestamp}`);
      if (signature) {
        headers['X-Agent-Signature'] = signature;
        headers['X-Agent-Timestamp'] = timestamp;
        if (this.security.hmacSecret) {
          headers['X-Agent-Hmac-Register'] = this.security.hmacSecret;
        }
      }
    }
    const res = await fetch(url, { method: 'GET', headers });
    if (!res.ok) return [];
    const data = await res.json();
    return data.requests || [];
  }

  async sendProxyResponse(requestId, html, error) {
    const body = { request_id: requestId };
    if (error) { body.error = error; }
    else { body.response_html = html; }
    return this.request('POST', 'proxy-response', body, false, true);
  }

  async sendScanSession(agentId, session) {
    return this.request('POST', 'scan-session', { agent_id: agentId, ...session }, false, true);
  }

  async updateKnownIPs(agentId, knownIPs, scanMode, lastFullScan) {
    return this.request('POST', 'update-agent-meta', {
      agent_id: agentId,
      known_ips: knownIPs,
      scan_mode: scanMode,
      last_full_scan_at: lastFullScan,
    }, false, true);
  }

  // ===== v4.4.0: Remote commands polling =====

  async getRemoteCommands(agentId) {
    if (this.security && !this.security.checkRateLimit('remote-commands-poll', 30)) {
      return [];
    }
    const url = `${SUPABASE_URL}/functions/v1/agent-remote-commands?agent_id=${agentId}`;
    const headers = { 'Content-Type': 'application/json', 'apikey': SUPABASE_ANON_KEY };
    if (this.security) {
      const timestamp = Date.now().toString();
      const signature = this.security.signPayload(`${agentId}:${timestamp}`);
      if (signature) {
        headers['X-Agent-Signature'] = signature;
        headers['X-Agent-Timestamp'] = timestamp;
      }
    }
    try {
      const res = await fetch(url, { method: 'GET', headers });
      if (!res.ok) return [];
      const data = await res.json();
      return data.commands || [];
    } catch {
      return [];
    }
  }

  async updateRemoteCommandStatus(commandId, status, result, errorMessage) {
    const url = `${SUPABASE_URL}/functions/v1/agent-remote-commands/update-status`;
    const body = JSON.stringify({ command_id: commandId, status, result, error_message: errorMessage });
    const headers = { 'Content-Type': 'application/json', 'apikey': SUPABASE_ANON_KEY };
    if (this.security) {
      const ts = Date.now().toString();
      const sig = this.security.signPayload(`${body}:${ts}`);
      if (sig) {
        headers['X-Agent-Signature'] = sig;
        headers['X-Agent-Timestamp'] = ts;
      }
    }
    try {
      const res = await fetch(url, { method: 'POST', headers, body });
      return res.ok;
    } catch {
      return false;
    }
  }

  // ===== v5.5.0: Printer admin credentials (vault) =====

  async _signedAgentCall(path, body) {
    const url = `${SUPABASE_URL}/functions/v1/${path}`;
    const bodyStr = JSON.stringify(body);
    const headers = { 'Content-Type': 'application/json', 'apikey': SUPABASE_ANON_KEY };
    if (this.security) {
      const ts = Date.now().toString();
      const sig = this.security.signPayload(`${bodyStr}:${ts}`);
      if (sig) {
        headers['X-Agent-Signature'] = sig;
        headers['X-Agent-Timestamp'] = ts;
      }
    }
    try {
      const res = await fetch(url, { method: 'POST', headers, body: bodyStr });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }

  async getPrinterCredential(agentId, { ip_address, serial_number }) {
    if (this.security && !this.security.checkRateLimit('printer-cred-get', 60)) return null;
    const data = await this._signedAgentCall('agent-printer-credentials', {
      agent_id: agentId, action: 'get', ip_address, serial_number,
    });
    if (!data || !data.found) return null;
    return {
      username: data.username,
      password: data.password,
      credential_id: data.credential_id,
    };
  }

  async reportPrinterCredentialResult(agentId, credentialId, success) {
    if (!credentialId) return;
    await this._signedAgentCall('agent-printer-credentials', {
      agent_id: agentId, action: 'mark_login_result',
      credential_id: credentialId, success: !!success,
    });
  }

  async createPrinterCredentialRequest(agentId, payload) {
    if (this.security && !this.security.checkRateLimit('printer-cred-request', 10)) return null;
    return this._signedAgentCall('agent-printer-credentials', {
      agent_id: agentId, action: 'request', ...payload,
    });
  }
}

module.exports = { ApiClient };
