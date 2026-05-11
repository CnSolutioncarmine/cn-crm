/**
 * ONVIF Discovery — WS-Discovery multicast su 239.255.255.250:3702
 * Identifica camere IP (Hikvision, Dahua, Axis, Reolink, etc.)
 */
const dgram = require('dgram');

const ONVIF_MULTICAST = '239.255.255.250';
const ONVIF_PORT = 3702;

const PROBE_MESSAGE = `<?xml version="1.0" encoding="UTF-8"?>
<e:Envelope xmlns:e="http://www.w3.org/2003/05/soap-envelope"
            xmlns:w="http://schemas.xmlsoap.org/ws/2004/08/addressing"
            xmlns:d="http://schemas.xmlsoap.org/ws/2005/04/discovery"
            xmlns:dn="http://www.onvif.org/ver10/network/wsdl">
  <e:Header>
    <w:MessageID>uuid:${cryptoRandomUuid()}</w:MessageID>
    <w:To>urn:schemas-xmlsoap-org:ws:2005:04:discovery</w:To>
    <w:Action>http://schemas.xmlsoap.org/ws/2005/04/discovery/Probe</w:Action>
  </e:Header>
  <e:Body>
    <d:Probe><d:Types>dn:NetworkVideoTransmitter</d:Types></d:Probe>
  </e:Body>
</e:Envelope>`;

function cryptoRandomUuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function parseOnvifResponse(xml, sourceIp) {
  const xaddrMatch = xml.match(/<[^>]*XAddrs[^>]*>([^<]+)<\/[^>]*XAddrs[^>]*>/i);
  const typesMatch = xml.match(/<[^>]*Types[^>]*>([^<]+)<\/[^>]*Types[^>]*>/i);
  const scopesMatch = xml.match(/<[^>]*Scopes[^>]*>([^<]+)<\/[^>]*Scopes[^>]*>/i);
  const xaddrs = xaddrMatch ? xaddrMatch[1].trim().split(/\s+/) : [];
  const scopes = scopesMatch ? scopesMatch[1].trim().split(/\s+/) : [];
  const info = { ip: sourceIp, xaddrs, types: typesMatch ? typesMatch[1].trim() : null };
  for (const sc of scopes) {
    if (sc.includes('name/')) info.name = decodeURIComponent(sc.split('name/')[1] || '');
    if (sc.includes('hardware/')) info.hardware = decodeURIComponent(sc.split('hardware/')[1] || '');
    if (sc.includes('location/')) info.location = decodeURIComponent(sc.split('location/')[1] || '');
    if (sc.includes('mac/')) info.mac = sc.split('mac/')[1] || '';
  }
  // Detect brand from hardware/name
  const hay = `${info.name || ''} ${info.hardware || ''}`.toLowerCase();
  if (hay.includes('hikvision') || hay.includes('hik')) info.brand = 'Hikvision';
  else if (hay.includes('dahua')) info.brand = 'Dahua';
  else if (hay.includes('axis')) info.brand = 'Axis';
  else if (hay.includes('reolink')) info.brand = 'Reolink';
  else if (hay.includes('foscam')) info.brand = 'Foscam';
  else if (hay.includes('tplink') || hay.includes('tp-link')) info.brand = 'TP-Link';
  else info.brand = 'Unknown';
  return info;
}

class OnvifDiscovery {
  constructor() {
    this._results = new Map();
  }

  async discover({ timeout_ms = 5000 } = {}) {
    return new Promise((resolve) => {
      const socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
      const found = new Map();

      socket.on('message', (msg, rinfo) => {
        const xml = msg.toString('utf8');
        if (!xml.includes('ProbeMatch')) return;
        const parsed = parseOnvifResponse(xml, rinfo.address);
        if (!found.has(rinfo.address)) found.set(rinfo.address, parsed);
      });

      socket.on('error', () => {
        try { socket.close(); } catch {}
        resolve({ devices: [], error: 'socket_error' });
      });

      socket.bind(0, () => {
        try {
          socket.setBroadcast(true);
          socket.setMulticastTTL(2);
        } catch {}
        const buf = Buffer.from(PROBE_MESSAGE, 'utf8');
        socket.send(buf, 0, buf.length, ONVIF_PORT, ONVIF_MULTICAST);
      });

      setTimeout(() => {
        try { socket.close(); } catch {}
        const list = Array.from(found.values());
        this._results = found;
        resolve({
          devices: list,
          discovered_at: new Date().toISOString(),
          count: list.length,
        });
      }, timeout_ms);
    });
  }
}

module.exports = { OnvifDiscovery };
