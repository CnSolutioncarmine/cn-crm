/**
 * SSH/Telnet Tunnel — v4.5.0 (Group A.2)
 * 
 * Apre tunnel TCP grezzo verso un host:porta (SSH 22 / Telnet 23 / custom)
 * via WebSocket bidirezionale, abilitando terminale remoto (xterm.js lato CRM).
 * 
 * Note: non implementa SSH client nativo (no dipendenze native), ma fa da
 * proxy TCP over WS. Il client SSH è gestito lato browser (es. ssh2-streams)
 * oppure si usa per Telnet/Raw TCP.
 */

const net = require('net');
const WebSocket = require('ws');
const { APP_VERSION } = require('./version.cjs');

const SUPABASE_URL = 'https://rfkvdqxtgozshtmypwis.supabase.co';
const DEFAULT_TTL_MIN = 30;

class SshTunnel {
  constructor(service) {
    this.service = service;
    this.activeTunnels = new Map(); // tunnelId -> { ws, socket, expiresAt, ttlTimer }
  }

  /**
   * Apre tunnel TCP via WS.
   * @param {Object} params - { tunnel_id, target_ip, target_port, ttl_minutes }
   */
  async openTunnel(params) {
    const { tunnel_id, target_ip, target_port = 22, ttl_minutes = DEFAULT_TTL_MIN } = params || {};
    if (!tunnel_id || !target_ip) throw new Error('tunnel_id and target_ip required');

    if (this.service.whitelist && !this.service.whitelist.isAllowed(target_ip)) {
      throw new Error(`target_ip ${target_ip} blocked by whitelist`);
    }

    if (this.activeTunnels.has(tunnel_id)) this.closeTunnel(tunnel_id);

    const wsUrl = `${SUPABASE_URL.replace(/^https?:/, 'wss:')}/functions/v1/agent-ws-bridge?token=${encodeURIComponent(tunnel_id)}&agent_id=${this.service.agentId}&mode=tcp`;
    const ws = new WebSocket(wsUrl, { headers: this._buildAuthHeaders(tunnel_id) });
    const socket = new net.Socket();

    const tunnel = {
      ws, socket,
      target: { ip: target_ip, port: target_port },
      expiresAt: Date.now() + ttl_minutes * 60 * 1000,
      ttlTimer: null,
      bytesIn: 0, bytesOut: 0,
    };
    this.activeTunnels.set(tunnel_id, tunnel);

    ws.on('open', () => {
      console.log(`[SshTunnel] WS open ${tunnel_id} → ${target_ip}:${target_port}`);
      socket.connect(target_port, target_ip);
    });

    ws.on('message', (data) => {
      // Dati dal client browser → invia al socket TCP locale
      if (socket.writable) {
        socket.write(data);
        tunnel.bytesOut += data.length;
      }
    });

    socket.on('data', (chunk) => {
      // Dati dal device TCP → invia al browser
      tunnel.bytesIn += chunk.length;
      if (ws.readyState === WebSocket.OPEN) ws.send(chunk);
    });

    socket.on('error', (err) => {
      console.warn(`[SshTunnel] TCP error: ${err.message}`);
      try { ws.close(); } catch {}
    });

    socket.on('close', () => {
      try { ws.close(); } catch {}
    });

    ws.on('close', () => {
      try { socket.destroy(); } catch {}
      this.activeTunnels.delete(tunnel_id);
    });

    tunnel.ttlTimer = setTimeout(() => this.closeTunnel(tunnel_id), ttl_minutes * 60 * 1000);

    return { ok: true, tunnel_id, target: `${target_ip}:${target_port}`, expires_at: new Date(tunnel.expiresAt).toISOString() };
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

  closeTunnel(tunnelId) {
    const t = this.activeTunnels.get(tunnelId);
    if (!t) return;
    if (t.ttlTimer) clearTimeout(t.ttlTimer);
    try { t.socket.destroy(); } catch {}
    try { t.ws.close(); } catch {}
    this.activeTunnels.delete(tunnelId);
  }

  closeAll() {
    for (const id of this.activeTunnels.keys()) this.closeTunnel(id);
  }
}

module.exports = { SshTunnel };
