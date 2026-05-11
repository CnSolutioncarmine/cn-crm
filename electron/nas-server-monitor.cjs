/**
 * NAS Server Monitor — Synology DSM, QNAP, TrueNAS API + SMB share enumeration
 * Esegue probe HTTP non autenticato per identificare il sistema operativo del NAS.
 */
const http = require('http');
const https = require('https');

function httpProbe(ip, port = 5000, path = '/', protocol = 'http', timeout = 4000) {
  return new Promise((resolve) => {
    const lib = protocol === 'https' ? https : http;
    const req = lib.request({
      host: ip, port, path, method: 'GET', timeout,
      rejectUnauthorized: false,
      headers: { 'User-Agent': 'CN-Agent/4.7.0 NAS-Probe' },
    }, (res) => {
      let data = '';
      let bytes = 0;
      res.on('data', (chunk) => {
        bytes += chunk.length;
        if (bytes < 16384) data += chunk.toString('utf8');
      });
      res.on('end', () => resolve({
        status: res.statusCode,
        headers: res.headers,
        body_preview: data.slice(0, 4096),
      }));
    });
    req.on('error', () => resolve(null));
    req.on('timeout', () => { req.destroy(); resolve(null); });
    req.end();
  });
}

function detectNasType(probe) {
  if (!probe) return null;
  const headers = probe.headers || {};
  const body = (probe.body_preview || '').toLowerCase();
  const server = (headers.server || '').toLowerCase();

  if (server.includes('synology') || body.includes('synology') || body.includes('dsm')) {
    return { brand: 'Synology', os: 'DSM' };
  }
  if (server.includes('qnap') || body.includes('qnap') || body.includes('qts ')) {
    return { brand: 'QNAP', os: 'QTS' };
  }
  if (body.includes('truenas') || body.includes('freenas')) {
    return { brand: 'iXsystems', os: 'TrueNAS' };
  }
  if (server.includes('netatalk') || body.includes('asustor')) {
    return { brand: 'ASUSTOR', os: 'ADM' };
  }
  if (body.includes('western digital') || body.includes('wd my cloud')) {
    return { brand: 'WD', os: 'My Cloud OS' };
  }
  if (body.includes('terramaster') || body.includes('tos ')) {
    return { brand: 'TerraMaster', os: 'TOS' };
  }
  return null;
}

async function probeNasOnIp(ip) {
  const candidates = [
    { port: 5000, proto: 'http', path: '/' },        // Synology DSM
    { port: 5001, proto: 'https', path: '/' },       // Synology DSM HTTPS
    { port: 8080, proto: 'http', path: '/cgi-bin/' },// QNAP
    { port: 443,  proto: 'https', path: '/' },       // generic
    { port: 80,   proto: 'http', path: '/' },        // TrueNAS web
  ];
  for (const c of candidates) {
    const probe = await httpProbe(ip, c.port, c.path, c.proto);
    if (!probe) continue;
    const detection = detectNasType(probe);
    if (detection) {
      // Try Synology DSM info endpoint
      let extra = {};
      if (detection.brand === 'Synology') {
        const info = await httpProbe(ip, c.port, '/webapi/query.cgi?api=SYNO.API.Info&version=1&method=query', c.proto);
        if (info && info.body_preview) {
          extra.api_responsive = info.status === 200;
        }
      }
      return {
        ip,
        port: c.port,
        protocol: c.proto,
        ...detection,
        http_status: probe.status,
        server_header: probe.headers.server || null,
        ...extra,
      };
    }
  }
  return null;
}

class NasServerMonitor {
  async scanRange(ips = []) {
    const found = [];
    for (const ip of ips) {
      try {
        const r = await probeNasOnIp(ip);
        if (r) found.push(r);
      } catch {}
    }
    return {
      devices: found,
      scanned_ips: ips.length,
      scanned_at: new Date().toISOString(),
    };
  }
}

module.exports = { NasServerMonitor, probeNasOnIp };
