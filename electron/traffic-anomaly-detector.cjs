/**
 * Traffic Anomaly Detector — Network sniffing con npcap (opzionale).
 * 
 * NOTA INSTALLAZIONE:
 * Il modulo `cap` richiede npcap (Windows) o libpcap (Linux/macOS).
 * Su Windows: installer NSIS deve fornire npcap come dipendenza opzionale.
 * Se la dipendenza nativa non è disponibile, il rilevatore si disattiva
 * silenziosamente (no-op) senza far crashare l'agent.
 * 
 * Anomalie rilevate:
 * - Connessioni outbound verso IP esterni non whitelistati
 * - Picchi traffico (>10 MB/min da singolo device)
 * - Port scan in uscita (>20 destinazioni distinte/min)
 */
const { EventEmitter } = require('events');

const PRIVATE_RANGES = [
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2[0-9]|3[0-1])\./,
  /^127\./,
  /^169\.254\./,
];

function isPrivateIp(ip) {
  return PRIVATE_RANGES.some(re => re.test(ip));
}

class TrafficAnomalyDetector extends EventEmitter {
  constructor(options = {}) {
    super();
    this.enabled = false;
    this.cap = null;
    this.session = null;
    this.interface = options.interface || null;
    this.windowMs = options.windowMs || 60 * 1000;
    this.bytesThreshold = options.bytesThreshold || 10 * 1024 * 1024;
    this.distinctDestThreshold = options.distinctDestThreshold || 20;
    this.flowsBySrc = new Map(); // src -> { bytes, dests:Set }
    this.windowTimer = null;
    this.lastError = null;
  }

  /**
   * Tenta di caricare la dipendenza nativa `cap`.
   * Se fallisce, il detector resta disabilitato (no-op).
   */
  init() {
    try {
      this.cap = require('cap');
      return true;
    } catch (err) {
      this.lastError = `cap module not available: ${err.message}`;
      this.enabled = false;
      return false;
    }
  }

  start(filter = 'ip') {
    if (!this.cap) {
      const ok = this.init();
      if (!ok) return { started: false, reason: this.lastError };
    }

    try {
      const Cap = this.cap.Cap;
      const decoders = this.cap.decoders;
      const PROTOCOL = decoders.PROTOCOL;

      const device = this.interface || Cap.findDevice();
      if (!device) {
        return { started: false, reason: 'no network interface found' };
      }

      this.session = new Cap();
      const buffer = Buffer.alloc(65535);
      const linkType = this.session.open(device, filter, 10 * 1024 * 1024, buffer);

      this.session.on('packet', () => {
        try {
          if (linkType === 'ETHERNET') {
            const eth = decoders.Ethernet(buffer);
            if (eth.info.type === PROTOCOL.ETHERNET.IPV4) {
              const ip = decoders.IPV4(buffer, eth.offset);
              this._recordFlow(ip.info.srcaddr, ip.info.dstaddr, ip.info.totallen);
            }
          }
        } catch { /* skip malformed */ }
      });

      this.enabled = true;
      this.windowTimer = setInterval(() => this._evaluateWindow(), this.windowMs);
      this.emit('started', { device, filter });
      return { started: true, device };
    } catch (err) {
      this.lastError = err.message;
      this.enabled = false;
      return { started: false, reason: err.message };
    }
  }

  stop() {
    if (this.session) {
      try { this.session.close(); } catch {}
      this.session = null;
    }
    if (this.windowTimer) { clearInterval(this.windowTimer); this.windowTimer = null; }
    this.enabled = false;
    this.flowsBySrc.clear();
    this.emit('stopped');
    return { stopped: true };
  }

  _recordFlow(src, dst, bytes) {
    if (!isPrivateIp(src)) return; // tracciamo solo traffico originato dalla LAN
    let entry = this.flowsBySrc.get(src);
    if (!entry) {
      entry = { bytes: 0, dests: new Set(), externalDests: new Set() };
      this.flowsBySrc.set(src, entry);
    }
    entry.bytes += bytes || 0;
    entry.dests.add(dst);
    if (!isPrivateIp(dst)) entry.externalDests.add(dst);
  }

  _evaluateWindow() {
    const anomalies = [];
    for (const [src, entry] of this.flowsBySrc.entries()) {
      // Picco traffico
      if (entry.bytes > this.bytesThreshold) {
        anomalies.push({
          type: 'traffic_spike',
          severity: 'warning',
          source_ip: src,
          bytes: entry.bytes,
          window_ms: this.windowMs,
          message: `${src} ha generato ${(entry.bytes / 1024 / 1024).toFixed(1)} MB in ${this.windowMs / 1000}s`,
        });
      }
      // Port scan / fan-out
      if (entry.dests.size > this.distinctDestThreshold) {
        anomalies.push({
          type: 'port_scan_outbound',
          severity: 'high',
          source_ip: src,
          distinct_destinations: entry.dests.size,
          window_ms: this.windowMs,
          message: `${src} ha contattato ${entry.dests.size} IP distinti in ${this.windowMs / 1000}s`,
        });
      }
      // Outbound verso IP esterni inattesi
      if (entry.externalDests.size > 0) {
        anomalies.push({
          type: 'unexpected_outbound',
          severity: 'info',
          source_ip: src,
          external_destinations: Array.from(entry.externalDests).slice(0, 10),
          window_ms: this.windowMs,
          message: `${src} ha contattato ${entry.externalDests.size} IP esterni`,
        });
      }
    }

    if (anomalies.length > 0) {
      this.emit('anomalies', anomalies);
    }
    this.flowsBySrc.clear();
  }

  getStats() {
    return {
      enabled: this.enabled,
      interface: this.interface,
      tracked_sources: this.flowsBySrc.size,
      last_error: this.lastError,
    };
  }
}

module.exports = { TrafficAnomalyDetector, isPrivateIp };
