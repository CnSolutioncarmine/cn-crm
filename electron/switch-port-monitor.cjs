/**
 * Switch Port Monitor — SNMP IF-MIB + POE + VLAN
 * Walk standard OIDs per traffic e stato porte
 */
const snmp = require('net-snmp');

const IFMIB = {
  ifIndex:      '1.3.6.1.2.1.2.2.1.1',
  ifDescr:      '1.3.6.1.2.1.2.2.1.2',
  ifType:       '1.3.6.1.2.1.2.2.1.3',
  ifSpeed:      '1.3.6.1.2.1.2.2.1.5',
  ifPhysAddr:   '1.3.6.1.2.1.2.2.1.6',
  ifAdminStatus:'1.3.6.1.2.1.2.2.1.7',
  ifOperStatus: '1.3.6.1.2.1.2.2.1.8',
  ifInOctets:   '1.3.6.1.2.1.2.2.1.10',
  ifOutOctets:  '1.3.6.1.2.1.2.2.1.16',
  ifInErrors:   '1.3.6.1.2.1.2.2.1.14',
  ifOutErrors:  '1.3.6.1.2.1.2.2.1.20',
};

// POWER-ETHERNET-MIB
const POE_OIDS = {
  pethPsePortAdminEnable: '1.3.6.1.2.1.105.1.1.1.3',
  pethPsePortDetectionStatus: '1.3.6.1.2.1.105.1.1.1.6',
  pethPsePortPowerClass: '1.3.6.1.2.1.105.1.1.1.10',
  pethMainPseConsumptionPower: '1.3.6.1.2.1.105.1.3.1.1.4',
  pethMainPsePower: '1.3.6.1.2.1.105.1.3.1.1.2',
};

// Q-BRIDGE-MIB (VLAN)
const VLAN_OIDS = {
  dot1qVlanStaticName: '1.3.6.1.2.1.17.7.1.4.3.1.1',
  dot1qPvid:           '1.3.6.1.2.1.17.7.1.4.5.1.1',
};

const STATUS_MAP = { 1: 'up', 2: 'down', 3: 'testing', 4: 'unknown', 5: 'dormant', 6: 'notPresent' };

function snmpWalk(ip, oid, community = 'public', timeout = 5000, maxRows = 256) {
  return new Promise((resolve) => {
    const session = snmp.createSession(ip, community, { timeout, retries: 1 });
    const results = [];
    let count = 0;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      try { session.close(); } catch {}
      resolve(results);
    };
    const safety = setTimeout(finish, timeout * 4);
    session.subtree(oid, (varbinds) => {
      for (const vb of varbinds) {
        if (snmp.isVarbindError(vb)) continue;
        const value = Buffer.isBuffer(vb.value) ? vb.value.toString('utf8').replace(/\u0000+$/g, '') : vb.value;
        results.push({ oid: vb.oid, value });
        count++;
        if (count >= maxRows) {
          clearTimeout(safety); finish(); return;
        }
      }
    }, () => { clearTimeout(safety); finish(); });
  });
}

function indexBySuffix(rows) {
  const map = {};
  for (const r of rows) {
    const idx = r.oid.split('.').pop();
    map[idx] = r.value;
  }
  return map;
}

class SwitchPortMonitor {
  async query(ip, { community = 'public' } = {}) {
    const [descr, type, speed, admin, oper, inOct, outOct, inErr, outErr] = await Promise.all([
      snmpWalk(ip, IFMIB.ifDescr, community),
      snmpWalk(ip, IFMIB.ifType, community),
      snmpWalk(ip, IFMIB.ifSpeed, community),
      snmpWalk(ip, IFMIB.ifAdminStatus, community),
      snmpWalk(ip, IFMIB.ifOperStatus, community),
      snmpWalk(ip, IFMIB.ifInOctets, community),
      snmpWalk(ip, IFMIB.ifOutOctets, community),
      snmpWalk(ip, IFMIB.ifInErrors, community),
      snmpWalk(ip, IFMIB.ifOutErrors, community),
    ]);

    if (descr.length === 0) return { ip, supported: false };

    const dMap = indexBySuffix(descr);
    const tMap = indexBySuffix(type);
    const sMap = indexBySuffix(speed);
    const aMap = indexBySuffix(admin);
    const oMap = indexBySuffix(oper);
    const inMap = indexBySuffix(inOct);
    const outMap = indexBySuffix(outOct);
    const ieMap = indexBySuffix(inErr);
    const oeMap = indexBySuffix(outErr);

    const ports = Object.keys(dMap).map((idx) => ({
      port_index: Number(idx),
      description: dMap[idx],
      iana_type: Number(tMap[idx]) || null,
      speed_bps: Number(sMap[idx]) || null,
      admin_status: STATUS_MAP[aMap[idx]] || 'unknown',
      oper_status: STATUS_MAP[oMap[idx]] || 'unknown',
      bytes_in: Number(inMap[idx]) || 0,
      bytes_out: Number(outMap[idx]) || 0,
      errors_in: Number(ieMap[idx]) || 0,
      errors_out: Number(oeMap[idx]) || 0,
    }));

    // POE (best-effort)
    let poe = null;
    try {
      const [poeAdmin, poeStatus, poeClass, poeConsumption] = await Promise.all([
        snmpWalk(ip, POE_OIDS.pethPsePortAdminEnable, community),
        snmpWalk(ip, POE_OIDS.pethPsePortDetectionStatus, community),
        snmpWalk(ip, POE_OIDS.pethPsePortPowerClass, community),
        snmpWalk(ip, POE_OIDS.pethMainPseConsumptionPower, community, 3000, 8),
      ]);
      if (poeAdmin.length > 0 || poeStatus.length > 0) {
        poe = {
          ports_powered: poeStatus.filter(r => Number(r.value) === 3).length,
          total_consumption_w: poeConsumption.reduce((s, r) => s + (Number(r.value) || 0), 0),
        };
      }
    } catch {}

    // VLAN names
    let vlans = [];
    try {
      const vlanRows = await snmpWalk(ip, VLAN_OIDS.dot1qVlanStaticName, community, 3000, 64);
      vlans = vlanRows.map((r) => ({
        vlan_id: Number(r.oid.split('.').pop()) || null,
        name: r.value,
      }));
    } catch {}

    return {
      ip,
      supported: true,
      port_count: ports.length,
      ports_up: ports.filter(p => p.oper_status === 'up').length,
      ports,
      poe,
      vlans,
      queried_at: new Date().toISOString(),
    };
  }
}

module.exports = { SwitchPortMonitor };
