/**
 * VNC/RDP Bridge — v4.5.0 (Group A.3)
 * 
 * Proxy TCP su VNC (5900) o RDP (3389) verso WebSocket per noVNC/web RDP client.
 * Stesso pattern di SshTunnel ma con porte default diverse e logging dedicato.
 * 
 * Nota: VNC funziona out-of-the-box con noVNC (browser).
 * RDP richiede gateway (Apache Guacamole o myrtille) — qui esponiamo solo TCP.
 */

const net = require('net');
const WebSocket = require('ws');

const SUPABASE_URL = 'https://rfkvdqxtgozshtmypwis.supabase.co';
const DEFAULT_TTL_MIN = 60;

class VncRdpBridge {
  constructor(service) {
    this.service = service;
    this.activeBridges = new Map();
  }

  /**
   * @param {Object} params - { bridge_id, target_ip, target_port, protocol: 'vnc'|'rdp', ttl_minutes }
   */
  async openBridge(params) {
    const { bridge_id, target_ip, protocol = 'vnc', ttl_minutes = DEFAULT_TTL_MIN } = params || {};
    const target_port = params?.target_port ?? (protocol === 'rdp' ? 3389 : 5900);
    if (!bridge_id || !target_ip) throw new Error('bridge_id and target_ip required');

    if (this.service.whitelist && !this.service.whitelist.isAllowed(target_ip)) {
      throw new Error(`target_ip ${target_ip} blocked by whitelist`);
    }

    if (this.activeBridges.has(bridge_id)) this.closeBridge(bridge_id);

    const wsUrl = `${SUPABASE_URL.replace(/^https?:/, 'wss:')}/functions/v1/agent-ws-bridge?token=${encodeURIComponent(bridge_id)}&agent_id=${this.service.agentId}&mode=tcp&proto=${protocol}`;
    const ws = new WebSocket(wsUrl, { headers: this._buildAuthHeaders(bridge_id) });
    const socket = new net.Socket();

    const bridge = {
      ws, socket, protocol,
      target: { ip: target_ip, port: target_port },
      expiresAt: Date.now() + ttl_minutes * 60 * 1000,
      ttlTimer: null,
      bytesIn: 0, bytesOut: 0,
    };
    this.activeBridges.set(bridge_id, bridge);

    ws.on('open', () => {
      console.log(`[VncRdpBridge] ${protocol.toUpperCase()} ${bridge_id} → ${target_ip}:${target_port}`);
      socket.connect(target_port, target_ip);
    });

    ws.on('message', (data) => {
      if (socket.writable) {
        socket.write(data);
        bridge.bytesOut += data.length;
      }
    });

    socket.on('data', (chunk) => {
      bridge.bytesIn += chunk.length;
      if (ws.readyState === WebSocket.OPEN) ws.send(chunk);
    });

    socket.on('error', (err) => {
      console.warn(`[VncRdpBridge] TCP error: ${err.message}`);
      try { ws.close(); } catch {}
    });

    socket.on('close', () => { try { ws.close(); } catch {} });
    ws.on('close', () => {
      try { socket.destroy(); } catch {}
      this.activeBridges.delete(bridge_id);
    });

    bridge.ttlTimer = setTimeout(() => this.closeBridge(bridge_id), ttl_minutes * 60 * 1000);

    return { ok: true, bridge_id, protocol, target: `${target_ip}:${target_port}`, expires_at: new Date(bridge.expiresAt).toISOString() };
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

  closeBridge(bridgeId) {
    const b = this.activeBridges.get(bridgeId);
    if (!b) return;
    if (b.ttlTimer) clearTimeout(b.ttlTimer);
    try { b.socket.destroy(); } catch {}
    try { b.ws.close(); } catch {}
    this.activeBridges.delete(bridgeId);
  }

  closeAll() {
    for (const id of this.activeBridges.keys()) this.closeBridge(id);
  }
}

module.exports = { VncRdpBridge };
