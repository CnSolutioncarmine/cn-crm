/**
 * SNMP Walk Handler — v4.5.0 (Group A.4)
 * 
 * Esegue SNMP walk live su un device, ritornando l'albero OID strutturato.
 * Utile per debug/reverse engineering di nuovi modelli.
 */

const snmp = require('net-snmp');

const DEFAULT_TIMEOUT = 4000;
const DEFAULT_RETRIES = 1;
const MAX_VARBINDS = 5000;

class SnmpWalkHandler {
  constructor(service) {
    this.service = service;
  }

  /**
   * @param {Object} params - { target_ip, base_oid, community, version, max_results, timeout_ms }
   */
  async walk(params) {
    const {
      target_ip,
      base_oid = '1.3.6.1.2.1',
      community = 'public',
      version = '2c',
      max_results = MAX_VARBINDS,
      timeout_ms = DEFAULT_TIMEOUT,
    } = params || {};

    if (!target_ip) throw new Error('target_ip required');
    if (this.service.whitelist && !this.service.whitelist.isAllowed(target_ip)) {
      throw new Error(`target_ip ${target_ip} blocked by whitelist`);
    }

    const snmpVersion = version === '1' ? snmp.Version1 : snmp.Version2c;
    const session = snmp.createSession(target_ip, community, {
      version: snmpVersion,
      timeout: timeout_ms,
      retries: DEFAULT_RETRIES,
    });

    const results = [];
    const startedAt = Date.now();

    return new Promise((resolve, reject) => {
      const onResponse = (varbinds) => {
        for (const vb of varbinds) {
          if (snmp.isVarbindError(vb)) continue;
          results.push({
            oid: vb.oid,
            type: this._typeName(vb.type),
            value: this._formatValue(vb),
          });
          if (results.length >= max_results) {
            session.close();
            return false; // stop
          }
        }
        return true; // continue
      };

      const onDone = (err) => {
        session.close();
        const duration_ms = Date.now() - startedAt;
        if (err && results.length === 0) {
          return reject(new Error(`SNMP walk failed: ${err.message || err.toString()}`));
        }
        resolve({
          ok: true,
          target_ip,
          base_oid,
          count: results.length,
          duration_ms,
          truncated: results.length >= max_results,
          varbinds: results,
        });
      };

      session.subtree(base_oid, 50, onResponse, onDone);
    });
  }

  _typeName(t) {
    const map = {
      [snmp.ObjectType.Integer]: 'Integer',
      [snmp.ObjectType.OctetString]: 'OctetString',
      [snmp.ObjectType.Null]: 'Null',
      [snmp.ObjectType.OID]: 'OID',
      [snmp.ObjectType.IpAddress]: 'IpAddress',
      [snmp.ObjectType.Counter]: 'Counter',
      [snmp.ObjectType.Gauge]: 'Gauge',
      [snmp.ObjectType.TimeTicks]: 'TimeTicks',
      [snmp.ObjectType.Opaque]: 'Opaque',
      [snmp.ObjectType.Counter64]: 'Counter64',
    };
    return map[t] || `Type(${t})`;
  }

  _formatValue(vb) {
    if (vb.value == null) return null;
    if (Buffer.isBuffer(vb.value)) {
      // Tenta UTF-8 stampabile, altrimenti hex
      const str = vb.value.toString('utf8');
      const printable = /^[\x20-\x7e\r\n\t]*$/.test(str);
      return printable ? str : `0x${vb.value.toString('hex')}`;
    }
    if (typeof vb.value === 'bigint') return vb.value.toString();
    return vb.value;
  }
}

module.exports = { SnmpWalkHandler };
