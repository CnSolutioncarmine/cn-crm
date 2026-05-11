/**
 * Environmental Sensors Reader — v4.6.0 (Sprint 3 / Group B.4)
 *
 * Legge sensori ambientali enterprise (temperature, umidità, cicli motore).
 * Supporta OID specifici di Konica Minolta e Ricoh; fallback generic ai
 * Printer-MIB hrDevice* counters.
 *
 * Output:
 *   { temperatures: [...], humidity: [...], cycles: {...},
 *     captured_at, source }
 */

const snmp = require('net-snmp');

// Konica enterprise (esempi — vanno raffinati con MIB ufficiale per modello)
const KONICA_TEMP_OID = '1.3.6.1.4.1.18334.1.1.1.5.7.6.1.4'; // jamMachineTemperature
const KONICA_HUMIDITY_OID = '1.3.6.1.4.1.18334.1.1.1.5.7.6.1.5';

// Ricoh enterprise
const RICOH_TEMP_OID = '1.3.6.1.4.1.367.3.2.1.2.19.1.1';

// Generic Printer-MIB lifetime counters
const HR_DEVICE_INDEX = '1.3.6.1.2.1.25.3.2.1.1';
const HR_DEVICE_DESCR = '1.3.6.1.2.1.25.3.2.1.3';
const HR_PRINTER_DETECTED_ERROR_STATE = '1.3.6.1.2.1.25.3.5.1.2';

class EnvSensorsReader {
  constructor(service) {
    this.service = service;
  }

  /**
   * @param {Object} params
   * @param {string} params.ip
   * @param {string} [params.brand]
   * @param {string} [params.community='public']
   */
  async read(params = {}) {
    const { ip, brand = '', community = 'public' } = params;
    if (!ip) throw new Error('ip required');

    const out = {
      ip,
      brand: brand.toLowerCase() || 'generic',
      captured_at: new Date().toISOString(),
      source: 'snmp_enterprise',
      temperatures: [],
      humidity: [],
      cycles: {},
      errors: [],
    };

    const oids = this._oidsForBrand(brand.toLowerCase());

    if (oids.length === 0) {
      out.source = 'unsupported';
      return out;
    }

    try {
      const session = snmp.createSession(ip, community, {
        version: snmp.Version2c,
        timeout: 5000,
        retries: 1,
      });

      await new Promise((resolve, reject) => {
        session.get(oids.map((o) => o.oid), (err, varbinds) => {
          try { session.close(); } catch {}
          if (err) return reject(err);
          for (let i = 0; i < varbinds.length; i++) {
            const vb = varbinds[i];
            if (snmp.isVarbindError(vb)) continue;
            const meta = oids[i];
            const value = Number(vb.value);
            if (Number.isFinite(value)) {
              if (meta.kind === 'temp') out.temperatures.push({ label: meta.label, celsius: value / (meta.scale || 1) });
              else if (meta.kind === 'humidity') out.humidity.push({ label: meta.label, percent: value });
              else if (meta.kind === 'cycle') out.cycles[meta.label] = value;
            }
          }
          resolve();
        });
      });
    } catch (e) {
      out.errors.push({ source: 'snmp', message: e.message });
    }

    return out;
  }

  _oidsForBrand(brand) {
    if (brand.includes('konica') || brand.includes('minolta') || brand.includes('develop')) {
      return [
        { oid: KONICA_TEMP_OID, kind: 'temp', label: 'machine', scale: 10 },
        { oid: KONICA_HUMIDITY_OID, kind: 'humidity', label: 'machine' },
      ];
    }
    if (brand.includes('ricoh') || brand.includes('lanier') || brand.includes('savin')) {
      return [{ oid: RICOH_TEMP_OID, kind: 'temp', label: 'engine', scale: 1 }];
    }
    return [];
  }
}

module.exports = { EnvSensorsReader };
