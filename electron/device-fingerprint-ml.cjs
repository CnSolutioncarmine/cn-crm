/**
 * Device Fingerprint ML — Sprint 5 v4.8.0 (Group D)
 *
 * Estrae un "feature vector" da un dispositivo combinando:
 *   - prefisso MAC (OUI)
 *   - banner SNMP sysDescr / sysObjectID
 *   - porte TCP aperte (HTTP, IPP, RAW 9100, etc.)
 *   - HTTP Server header
 *   - timing TCP/SNMP (signature di stack)
 *
 * Il vettore viene poi inviato all'Edge Function "intelligence-analyze"
 * dove un classificatore semplice (rule-based + scoring) ritorna brand/model
 * con confidence. Il modulo NON fa training locale: solo extraction.
 */
const net = require('net');
const http = require('http');

class DeviceFingerprintML {
  constructor(service) {
    this.service = service;
    this.scanner = service?.scanner || null;
  }

  /**
   * Estrae il fingerprint da un device.
   * @param {object} params { ip, mac?, sysDescr?, sysObjectID? }
   */
  async extract(params = {}) {
    const { ip, mac, sysDescr, sysObjectID } = params;
    if (!ip) throw new Error('ip required');

    const features = {
      ip,
      mac: mac || null,
      mac_oui: mac ? mac.toUpperCase().replace(/[^0-9A-F]/g, '').slice(0, 6) : null,
      sys_descr: sysDescr || null,
      sys_object_id: sysObjectID || null,
      open_ports: [],
      http_headers: {},
      tcp_rtt_ms: null,
      snmp_response_ms: null,
      timestamp: new Date().toISOString(),
    };

    // 1) Port scan veloce su porte tipiche di stampanti/iot
    const portsToProbe = [80, 443, 515, 631, 9100, 8080, 8443, 161];
    features.open_ports = await this._probePorts(ip, portsToProbe);

    // 2) HTTP banner se 80 o 443 aperti
    if (features.open_ports.includes(80)) {
      features.http_headers = await this._fetchHttpBanner(ip, 80);
    } else if (features.open_ports.includes(8080)) {
      features.http_headers = await this._fetchHttpBanner(ip, 8080);
    }

    // 3) RTT TCP medio
    features.tcp_rtt_ms = await this._measureTcpRtt(ip, features.open_ports[0] || 80);

    // 4) Classificazione locale rule-based (fallback se backend offline)
    features.local_classification = this._classifyLocal(features);

    return features;
  }

  /** Estrae fingerprint per più device in batch */
  async extractBatch(devices = []) {
    const results = [];
    for (const dev of devices) {
      try {
        results.push(await this.extract(dev));
      } catch (e) {
        results.push({ ip: dev.ip, error: e.message });
      }
    }
    return { count: results.length, devices: results };
  }

  // === Helpers ===

  _probePorts(ip, ports, timeout = 800) {
    return Promise.all(
      ports.map(
        (port) =>
          new Promise((resolve) => {
            const sock = new net.Socket();
            let done = false;
            const finish = (open) => {
              if (done) return;
              done = true;
              sock.destroy();
              resolve(open ? port : null);
            };
            sock.setTimeout(timeout);
            sock.once('connect', () => finish(true));
            sock.once('timeout', () => finish(false));
            sock.once('error', () => finish(false));
            try { sock.connect(port, ip); } catch { finish(false); }
          }),
      ),
    ).then((arr) => arr.filter(Boolean));
  }

  _fetchHttpBanner(ip, port) {
    return new Promise((resolve) => {
      const req = http.get({ host: ip, port, path: '/', timeout: 1500 }, (res) => {
        const headers = {};
        for (const [k, v] of Object.entries(res.headers)) headers[k] = String(v);
        res.resume();
        resolve(headers);
      });
      req.on('error', () => resolve({}));
      req.on('timeout', () => { req.destroy(); resolve({}); });
    });
  }

  async _measureTcpRtt(ip, port) {
    return new Promise((resolve) => {
      const start = Date.now();
      const sock = new net.Socket();
      sock.setTimeout(1000);
      sock.once('connect', () => {
        const rtt = Date.now() - start;
        sock.destroy();
        resolve(rtt);
      });
      sock.once('timeout', () => { sock.destroy(); resolve(null); });
      sock.once('error', () => resolve(null));
      try { sock.connect(port, ip); } catch { resolve(null); }
    });
  }

  _classifyLocal(features) {
    const desc = (features.sys_descr || '').toLowerCase();
    const server = (features.http_headers.server || '').toLowerCase();
    const oui = features.mac_oui;

    // OUI map (subset)
    const ouiMap = {
      '00184D': { brand: 'Ricoh', confidence: 0.85 },
      '00266C': { brand: 'Konica Minolta', confidence: 0.85 },
      '0017C8': { brand: 'Kyocera', confidence: 0.85 },
      '0080A3': { brand: 'Lexmark', confidence: 0.85 },
      '08005A': { brand: 'Lexmark', confidence: 0.8 },
      '0021B7': { brand: 'Brother', confidence: 0.85 },
      '00204E': { brand: 'HP', confidence: 0.85 },
      '94C7AF': { brand: 'Canon', confidence: 0.85 },
      'ECB1D7': { brand: 'Epson', confidence: 0.85 },
    };
    if (oui && ouiMap[oui]) return ouiMap[oui];

    // sysDescr keywords
    if (desc.includes('hp ')) return { brand: 'HP', confidence: 0.7 };
    if (desc.includes('xerox')) return { brand: 'Xerox', confidence: 0.7 };
    if (desc.includes('canon')) return { brand: 'Canon', confidence: 0.7 };
    if (desc.includes('epson')) return { brand: 'Epson', confidence: 0.7 };
    if (desc.includes('brother')) return { brand: 'Brother', confidence: 0.7 };
    if (desc.includes('kyocera')) return { brand: 'Kyocera', confidence: 0.7 };
    if (desc.includes('ricoh')) return { brand: 'Ricoh', confidence: 0.7 };
    if (desc.includes('konica')) return { brand: 'Konica Minolta', confidence: 0.7 };
    if (desc.includes('lexmark')) return { brand: 'Lexmark', confidence: 0.7 };

    // HTTP Server fallback
    if (server.includes('hp')) return { brand: 'HP', confidence: 0.5 };
    if (server.includes('virata-embedded')) return { brand: 'Brother', confidence: 0.5 };

    return { brand: 'unknown', confidence: 0 };
  }
}

module.exports = { DeviceFingerprintML };
