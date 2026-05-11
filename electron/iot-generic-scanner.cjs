/**
 * IoT Generic Scanner — Zebra/Datamax printers, OPC-UA discovery, generic IoT bonjour-like probes
 */
const net = require('net');
const dgram = require('dgram');

function tcpProbe(ip, port, timeout = 1500) {
  return new Promise((resolve) => {
    const s = new net.Socket();
    let done = false;
    const finish = (open) => { if (done) return; done = true; try { s.destroy(); } catch {} resolve(open); };
    s.setTimeout(timeout);
    s.on('connect', () => finish(true));
    s.on('timeout', () => finish(false));
    s.on('error', () => finish(false));
    s.connect(port, ip);
  });
}

async function probeZebra(ip) {
  // Zebra ZPL printers usually expose 9100 (raw), 80 (web), 9200 (status)
  const has9100 = await tcpProbe(ip, 9100);
  const has80 = await tcpProbe(ip, 80);
  if (!has9100) return null;
  return { ip, type: 'label_printer', brand_guess: 'Zebra/Datamax', ports: { raw: 9100, web: has80 ? 80 : null } };
}

async function probeOpcUa(ip) {
  const ports = [4840, 4843];
  for (const port of ports) {
    if (await tcpProbe(ip, port)) {
      return { ip, type: 'industrial', protocol: 'opc-ua', port };
    }
  }
  return null;
}

async function probeModbus(ip) {
  if (await tcpProbe(ip, 502)) {
    return { ip, type: 'industrial', protocol: 'modbus-tcp', port: 502 };
  }
  return null;
}

async function probeMqttBroker(ip) {
  if (await tcpProbe(ip, 1883)) {
    return { ip, type: 'iot-broker', protocol: 'mqtt', port: 1883 };
  }
  return null;
}

class IotGenericScanner {
  async scanRange(ips = []) {
    const found = [];
    for (const ip of ips) {
      try {
        const checks = await Promise.all([
          probeZebra(ip),
          probeOpcUa(ip),
          probeModbus(ip),
          probeMqttBroker(ip),
        ]);
        for (const c of checks) if (c) found.push(c);
      } catch {}
    }
    return {
      devices: found,
      scanned_ips: ips.length,
      scanned_at: new Date().toISOString(),
    };
  }
}

module.exports = { IotGenericScanner };
