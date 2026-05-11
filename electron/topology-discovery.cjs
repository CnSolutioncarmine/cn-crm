/**
 * Topology Discovery — LLDP/CDP scanning per costruire grafo nodi/archi.
 * Query SNMP standard LLDP-MIB e CISCO-CDP-MIB.
 */
const snmp = require('net-snmp');

// LLDP-MIB (IEEE 802.1AB) — standard
const LLDP_OIDS = {
  remChassisIdSubtype: '1.0.8802.1.1.2.1.4.1.1.4',
  remChassisId:        '1.0.8802.1.1.2.1.4.1.1.5',
  remPortIdSubtype:    '1.0.8802.1.1.2.1.4.1.1.6',
  remPortId:           '1.0.8802.1.1.2.1.4.1.1.7',
  remPortDesc:         '1.0.8802.1.1.2.1.4.1.1.8',
  remSysName:          '1.0.8802.1.1.2.1.4.1.1.9',
  remSysDesc:          '1.0.8802.1.1.2.1.4.1.1.10',
};

// CISCO-CDP-MIB (.1.3.6.1.4.1.9.9.23)
const CDP_OIDS = {
  cdpCacheDeviceId:   '1.3.6.1.4.1.9.9.23.1.2.1.1.6',
  cdpCacheDevicePort: '1.3.6.1.4.1.9.9.23.1.2.1.1.7',
  cdpCachePlatform:   '1.3.6.1.4.1.9.9.23.1.2.1.1.8',
  cdpCacheAddress:    '1.3.6.1.4.1.9.9.23.1.2.1.1.4',
};

function snmpWalk(ip, oid, community = 'public', timeoutMs = 5000, maxRows = 200) {
  return new Promise((resolve) => {
    const session = snmp.createSession(ip, community, { timeout: timeoutMs, retries: 1 });
    const results = [];
    let count = 0;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      try { session.close(); } catch {}
      resolve(results);
    };
    const safetyTimer = setTimeout(finish, timeoutMs * 4);

    session.subtree(oid, (varbinds) => {
      for (const vb of varbinds) {
        if (snmp.isVarbindError(vb)) continue;
        const value = vb.value && Buffer.isBuffer(vb.value) ? vb.value.toString('hex') : String(vb.value);
        results.push({ oid: vb.oid, value });
        count++;
        if (count >= maxRows) {
          clearTimeout(safetyTimer);
          finish();
          return;
        }
      }
    }, (err) => {
      clearTimeout(safetyTimer);
      finish();
    });
  });
}

function bufferHexToMac(hex) {
  if (!hex) return null;
  const clean = hex.replace(/[^0-9a-fA-F]/g, '');
  if (clean.length !== 12) return null;
  return clean.match(/.{2}/g).join(':').toUpperCase();
}

function bufferHexToString(hex) {
  if (!hex) return '';
  try {
    return Buffer.from(hex.replace(/[^0-9a-fA-F]/g, ''), 'hex').toString('utf8').replace(/\u0000+$/g, '');
  } catch {
    return '';
  }
}

/**
 * Discover topologia per un device (switch/router/AP).
 * Restituisce array di neighbors: [{remote_chassis, remote_port, remote_name, source}]
 */
async function discoverNeighbors(ip, community = 'public') {
  const neighbors = [];

  // LLDP walk
  try {
    const [chassis, ports, sysNames] = await Promise.all([
      snmpWalk(ip, LLDP_OIDS.remChassisId, community),
      snmpWalk(ip, LLDP_OIDS.remPortId, community),
      snmpWalk(ip, LLDP_OIDS.remSysName, community),
    ]);

    // Indicizza per indice finale dell'OID (timeMark.localPortNum.index)
    const buildIdx = (rows) => {
      const map = {};
      for (const r of rows) {
        const parts = r.oid.split('.');
        const key = parts.slice(-3).join('.');
        map[key] = r.value;
      }
      return map;
    };

    const chassisMap = buildIdx(chassis);
    const portMap = buildIdx(ports);
    const nameMap = buildIdx(sysNames);

    for (const key of Object.keys(chassisMap)) {
      const localPort = key.split('.')[1];
      neighbors.push({
        source_protocol: 'lldp',
        local_port: localPort,
        remote_chassis_id: bufferHexToMac(chassisMap[key]) || chassisMap[key],
        remote_port_id: bufferHexToString(portMap[key]),
        remote_system_name: bufferHexToString(nameMap[key]),
      });
    }
  } catch {
    /* no LLDP support */
  }

  // CDP walk (se LLDP vuoto)
  if (neighbors.length === 0) {
    try {
      const [devIds, devPorts, platforms, addrs] = await Promise.all([
        snmpWalk(ip, CDP_OIDS.cdpCacheDeviceId, community),
        snmpWalk(ip, CDP_OIDS.cdpCacheDevicePort, community),
        snmpWalk(ip, CDP_OIDS.cdpCachePlatform, community),
        snmpWalk(ip, CDP_OIDS.cdpCacheAddress, community),
      ]);

      const buildIdx = (rows) => {
        const map = {};
        for (const r of rows) {
          const parts = r.oid.split('.');
          const key = parts.slice(-2).join('.');
          map[key] = r.value;
        }
        return map;
      };

      const idMap = buildIdx(devIds);
      const portMap = buildIdx(devPorts);
      const platMap = buildIdx(platforms);
      const addrMap = buildIdx(addrs);

      for (const key of Object.keys(idMap)) {
        const localPort = key.split('.')[0];
        const addrHex = addrMap[key];
        let remoteIp = null;
        if (addrHex && addrHex.length >= 8) {
          const bytes = addrHex.match(/.{2}/g).map(b => parseInt(b, 16));
          if (bytes.length >= 4) remoteIp = bytes.slice(-4).join('.');
        }
        neighbors.push({
          source_protocol: 'cdp',
          local_port: localPort,
          remote_chassis_id: bufferHexToString(idMap[key]),
          remote_port_id: bufferHexToString(portMap[key]),
          remote_platform: bufferHexToString(platMap[key]),
          remote_ip: remoteIp,
        });
      }
    } catch {
      /* no CDP */
    }
  }

  return {
    source_ip: ip,
    discovered_at: new Date().toISOString(),
    neighbors,
    neighbor_count: neighbors.length,
  };
}

/**
 * Esegue discovery topologia su lista di IP candidati (switch/router noti).
 */
async function buildTopologySnapshot(ips, community = 'public') {
  const nodes = [];
  const edges = [];

  for (const ip of ips) {
    try {
      const result = await discoverNeighbors(ip, community);
      if (result.neighbor_count === 0) continue;
      nodes.push({ id: ip, type: 'switch', label: ip });
      for (const n of result.neighbors) {
        const target = n.remote_ip || n.remote_chassis_id || n.remote_system_name;
        if (!target) continue;
        nodes.push({
          id: target,
          type: n.remote_platform ? 'switch' : 'device',
          label: n.remote_system_name || target,
        });
        edges.push({
          source: ip,
          source_port: n.local_port,
          target,
          target_port: n.remote_port_id,
          protocol: n.source_protocol,
        });
      }
    } catch { /* skip */ }
  }

  // Dedup nodi
  const uniqueNodes = Array.from(new Map(nodes.map(n => [n.id, n])).values());
  return {
    captured_at: new Date().toISOString(),
    nodes: uniqueNodes,
    edges,
    node_count: uniqueNodes.length,
    edge_count: edges.length,
  };
}

module.exports = { discoverNeighbors, buildTopologySnapshot };
