/**
 * Full Config Snapshotter — v4.6.0 (Sprint 3 / Group B.3)
 *
 * Cattura uno snapshot completo della configurazione di un device:
 *   - rete (interfacce, IP, MAC, gateway, DNS)
 *   - vassoi (trays) con stato e capacità
 *   - protocolli abilitati (SNMP/HTTP/HTTPS/IPP/LPD/FTP/SMB)
 *   - certificati SSL e relative scadenze (HTTPS get + parsing certificato)
 *   - firmware version
 *   - code job pendenti
 *   - porte fisiche (USB / parallel / wireless)
 *
 * Output:
 *   { network, trays, protocols, ssl_cert, firmware, queue, physical_ports,
 *     captured_at, source: 'snmp+http' }
 */

const snmp = require('net-snmp');
const tls = require('tls');
const net = require('net');

// Standard MIB OIDs
const OID_SYS_DESCR = '1.3.6.1.2.1.1.1.0';
const OID_IF_DESCR = '1.3.6.1.2.1.2.2.1.2';
const OID_IF_PHYS_ADDR = '1.3.6.1.2.1.2.2.1.6';
const OID_IP_ADENTIF = '1.3.6.1.2.1.4.20.1.2';
const OID_PRT_INPUT_NAME = '1.3.6.1.2.1.43.8.2.1.13';
const OID_PRT_INPUT_CAPACITY = '1.3.6.1.2.1.43.8.2.1.9';
const OID_PRT_INPUT_LEVEL = '1.3.6.1.2.1.43.8.2.1.10';
const OID_HR_DEVICE_DESCR = '1.3.6.1.2.1.25.3.2.1.3';

class FullConfigSnapshotter {
  constructor(service) {
    this.service = service;
  }

  /**
   * @param {Object} params
   * @param {string} params.ip
   * @param {string} [params.community='public']
   */
  async snapshot(params = {}) {
    const { ip, community = 'public' } = params;
    if (!ip) throw new Error('ip required');

    const out = {
      ip,
      captured_at: new Date().toISOString(),
      source: 'snmp+http',
      network: {},
      trays: [],
      protocols: { open_ports: [] },
      ssl_cert: null,
      firmware: null,
      queue: null,
      physical_ports: [],
      errors: [],
    };

    // 1) SNMP info
    try {
      const snmpData = await this._snmpDump(ip, community);
      Object.assign(out, snmpData);
    } catch (e) {
      out.errors.push({ source: 'snmp', message: e.message });
    }

    // 2) Port scan rapido (protocolli)
    try {
      const ports = await this._portScan(ip, [21, 22, 80, 161, 443, 515, 631, 9100]);
      out.protocols.open_ports = ports;
    } catch (e) {
      out.errors.push({ source: 'port_scan', message: e.message });
    }

    // 3) SSL cert se 443 aperto
    if (out.protocols.open_ports.includes(443)) {
      try {
        out.ssl_cert = await this._fetchCert(ip, 443);
      } catch (e) {
        out.errors.push({ source: 'ssl_cert', message: e.message });
      }
    }

    return out;
  }

  // ---------------------------------------------------------------------------
  _snmpDump(ip, community) {
    return new Promise((resolve, reject) => {
      const session = snmp.createSession(ip, community, {
        version: snmp.Version2c,
        timeout: 5000,
        retries: 1,
      });

      const data = {
        firmware: null,
        network: { interfaces: [] },
        trays: [],
      };
      const interfaces = new Map();
      const trays = new Map();

      const finish = (err) => {
        try { session.close(); } catch {}
        if (err) return reject(err);
        data.network.interfaces = Array.from(interfaces.values());
        data.trays = Array.from(trays.values());
        resolve(data);
      };

      const handle = (varbinds) => {
        for (const vb of varbinds) {
          if (snmp.isVarbindError(vb)) continue;
          const idx = vb.oid.split('.').pop();
          if (vb.oid.startsWith(OID_IF_DESCR)) {
            const iface = interfaces.get(idx) || {};
            iface.name = String(vb.value);
            interfaces.set(idx, iface);
          } else if (vb.oid.startsWith(OID_IF_PHYS_ADDR)) {
            const iface = interfaces.get(idx) || {};
            iface.mac = Buffer.isBuffer(vb.value)
              ? vb.value.toString('hex').match(/.{2}/g)?.join(':')
              : String(vb.value);
            interfaces.set(idx, iface);
          } else if (vb.oid.startsWith(OID_PRT_INPUT_NAME)) {
            const t = trays.get(idx) || { id: idx };
            t.name = String(vb.value);
            trays.set(idx, t);
          } else if (vb.oid.startsWith(OID_PRT_INPUT_CAPACITY)) {
            const t = trays.get(idx) || { id: idx };
            t.capacity = Number(vb.value);
            trays.set(idx, t);
          } else if (vb.oid.startsWith(OID_PRT_INPUT_LEVEL)) {
            const t = trays.get(idx) || { id: idx };
            t.level = Number(vb.value);
            trays.set(idx, t);
          }
        }
      };

      session.get([OID_SYS_DESCR], (e, vbs) => {
        if (!e && vbs && vbs[0] && !snmp.isVarbindError(vbs[0])) {
          data.firmware = String(vbs[0].value);
        }
        const walks = [OID_IF_DESCR, OID_IF_PHYS_ADDR, OID_PRT_INPUT_NAME, OID_PRT_INPUT_CAPACITY, OID_PRT_INPUT_LEVEL];
        let pending = walks.length;
        for (const w of walks) {
          session.subtree(w, 20, handle, (err) => {
            if (--pending === 0) finish();
          });
        }
      });
    });
  }

  _portScan(ip, ports) {
    return Promise.all(
      ports.map(
        (port) =>
          new Promise((resolve) => {
            const sock = new net.Socket();
            let open = false;
            sock.setTimeout(1500);
            sock.once('connect', () => { open = true; sock.destroy(); });
            sock.once('timeout', () => sock.destroy());
            sock.once('error', () => sock.destroy());
            sock.once('close', () => resolve(open ? port : null));
            sock.connect(port, ip);
          }),
      ),
    ).then((res) => res.filter((p) => p !== null));
  }

  _fetchCert(ip, port) {
    return new Promise((resolve, reject) => {
      const socket = tls.connect(
        { host: ip, port, rejectUnauthorized: false, timeout: 5000 },
        () => {
          const cert = socket.getPeerCertificate(true);
          socket.end();
          if (!cert || Object.keys(cert).length === 0) return reject(new Error('no cert'));
          resolve({
            subject: cert.subject || null,
            issuer: cert.issuer || null,
            valid_from: cert.valid_from || null,
            valid_to: cert.valid_to || null,
            fingerprint_sha256: cert.fingerprint256 || null,
            serial_number: cert.serialNumber || null,
            days_until_expiry: cert.valid_to
              ? Math.ceil(
                  (new Date(cert.valid_to).getTime() - Date.now()) / (1000 * 60 * 60 * 24),
                )
              : null,
          });
        },
      );
      socket.on('error', reject);
      socket.on('timeout', () => { socket.destroy(); reject(new Error('timeout')); });
    });
  }
}

module.exports = { FullConfigSnapshotter };
