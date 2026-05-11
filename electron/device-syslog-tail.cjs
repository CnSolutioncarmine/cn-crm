/**
 * Device Syslog Tail — v4.6.0 (Sprint 3 / Group B.5)
 *
 * Receiver UDP 514 per messaggi syslog inviati dai device monitorati.
 * Filtra per IP sorgente (solo device autorizzati / monitorati) e accumula
 * eventi normalizzati che possono essere letti dal CRM via comando remoto
 * o sincronizzati periodicamente.
 *
 * Singleton lifecycle: start/stop. Buffer in-memory cap 5000 eventi (LRU).
 *
 * Output evento:
 *   { received_at, source_ip, facility, severity, hostname, app, msg }
 */

const dgram = require('dgram');

const FACILITIES = [
  'kern', 'user', 'mail', 'daemon', 'auth', 'syslog', 'lpr', 'news',
  'uucp', 'cron', 'authpriv', 'ftp', 'ntp', 'audit', 'alert', 'clock',
  'local0', 'local1', 'local2', 'local3', 'local4', 'local5', 'local6', 'local7',
];
const SEVERITIES = [
  'emergency', 'alert', 'critical', 'error', 'warning', 'notice', 'info', 'debug',
];

class DeviceSyslogTail {
  constructor(service) {
    this.service = service;
    this.server = null;
    this.events = [];
    this.maxEvents = 5000;
    this.allowedIps = new Set(); // se vuoto = accept all
    this.running = false;
  }

  /**
   * @param {Object} params
   * @param {string[]} [params.allowed_ips] — restringi sorgenti
   * @param {number} [params.port=514]
   */
  start(params = {}) {
    if (this.running) {
      return { ok: true, already_running: true, port: this._port };
    }
    const port = params.port || 514;
    this._port = port;
    this.allowedIps = new Set(params.allowed_ips || []);

    return new Promise((resolve, reject) => {
      const sock = dgram.createSocket({ type: 'udp4', reuseAddr: true });

      sock.on('error', (err) => {
        try { sock.close(); } catch {}
        this.running = false;
        reject(err);
      });

      sock.on('message', (msg, rinfo) => {
        if (this.allowedIps.size > 0 && !this.allowedIps.has(rinfo.address)) return;
        const evt = this._parse(msg.toString('utf8'), rinfo.address);
        this.events.push(evt);
        if (this.events.length > this.maxEvents) {
          this.events.splice(0, this.events.length - this.maxEvents);
        }
      });

      sock.bind(port, () => {
        this.server = sock;
        this.running = true;
        console.log(`[DeviceSyslogTail] listening UDP :${port}`);
        resolve({ ok: true, port, allowed_ips: Array.from(this.allowedIps) });
      });
    });
  }

  stop() {
    if (!this.running || !this.server) return { ok: true, was_running: false };
    try { this.server.close(); } catch {}
    this.server = null;
    this.running = false;
    return { ok: true, was_running: true, events_kept: this.events.length };
  }

  /** Drain (returns + clears) */
  drain(limit = 1000) {
    const out = this.events.splice(0, limit);
    return out;
  }

  /** Peek (non-destructive) */
  peek(limit = 100) {
    return this.events.slice(-limit);
  }

  _parse(raw, sourceIp) {
    const evt = {
      received_at: new Date().toISOString(),
      source_ip: sourceIp,
      facility: null,
      severity: null,
      hostname: null,
      app: null,
      msg: raw,
    };
    // RFC 3164: <PRI>MMM dd HH:mm:ss HOST APP: MSG
    const m = raw.match(/^<(\d+)>(.*)$/);
    if (m) {
      const pri = parseInt(m[1], 10);
      evt.facility = FACILITIES[Math.floor(pri / 8)] || String(Math.floor(pri / 8));
      evt.severity = SEVERITIES[pri % 8] || String(pri % 8);
      const rest = m[2].trim();
      const m2 = rest.match(/^([A-Z][a-z]{2}\s+\d+\s+\d{2}:\d{2}:\d{2})\s+(\S+)\s+([^:]+):\s*(.*)$/);
      if (m2) {
        evt.hostname = m2[2];
        evt.app = m2[3];
        evt.msg = m2[4];
      } else {
        evt.msg = rest;
      }
    }
    return evt;
  }
}

module.exports = { DeviceSyslogTail };
