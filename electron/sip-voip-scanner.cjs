/**
 * SIP/VoIP Scanner — SIP OPTIONS probe + brand detection (Yealink, Snom, Grandstream, 3CX, Wildix)
 */
const dgram = require('dgram');
const net = require('net');

const SIP_PORTS = [5060, 5061, 5062, 5080];

function buildSipOptions(targetIp, port) {
  const branch = `z9hG4bK${Math.random().toString(36).slice(2, 10)}`;
  const callId = `${Math.random().toString(36).slice(2)}@cnagent`;
  return [
    `OPTIONS sip:${targetIp} SIP/2.0`,
    `Via: SIP/2.0/UDP 0.0.0.0:5060;branch=${branch}`,
    `Max-Forwards: 70`,
    `From: <sip:cnagent@0.0.0.0>;tag=cn${Date.now()}`,
    `To: <sip:${targetIp}>`,
    `Call-ID: ${callId}`,
    `CSeq: 1 OPTIONS`,
    `Contact: <sip:cnagent@0.0.0.0>`,
    `Accept: application/sdp`,
    `Content-Length: 0`,
    '', ''
  ].join('\r\n');
}

function detectBrandFromBanner(banner) {
  const b = (banner || '').toLowerCase();
  if (b.includes('yealink')) return 'Yealink';
  if (b.includes('snom')) return 'Snom';
  if (b.includes('grandstream')) return 'Grandstream';
  if (b.includes('3cx')) return '3CX';
  if (b.includes('wildix')) return 'Wildix';
  if (b.includes('asterisk')) return 'Asterisk';
  if (b.includes('freepbx')) return 'FreePBX';
  if (b.includes('cisco')) return 'Cisco';
  if (b.includes('polycom') || b.includes('poly')) return 'Polycom';
  if (b.includes('panasonic')) return 'Panasonic';
  if (b.includes('avaya')) return 'Avaya';
  if (b.includes('mitel')) return 'Mitel';
  return null;
}

async function probeSipUdp(ip, port = 5060, timeout = 2500) {
  return new Promise((resolve) => {
    const socket = dgram.createSocket('udp4');
    let done = false;
    const finish = (result) => {
      if (done) return;
      done = true;
      try { socket.close(); } catch {}
      resolve(result);
    };
    const timer = setTimeout(() => finish(null), timeout);

    socket.on('message', (msg) => {
      clearTimeout(timer);
      const text = msg.toString('utf8');
      const userAgent = (text.match(/User-Agent:\s*(.+)/i) || [])[1] || (text.match(/Server:\s*(.+)/i) || [])[1] || '';
      finish({
        ip, port, protocol: 'sip-udp',
        responsive: true,
        user_agent: userAgent.trim(),
        brand: detectBrandFromBanner(userAgent + ' ' + text),
        first_line: text.split('\r\n')[0] || '',
      });
    });

    socket.on('error', () => finish(null));

    const msg = Buffer.from(buildSipOptions(ip, port));
    socket.send(msg, 0, msg.length, port, ip, (err) => {
      if (err) finish(null);
    });
  });
}

async function probeSipTcp(ip, port = 5060, timeout = 2000) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let buffer = '';
    let done = false;
    const finish = (result) => {
      if (done) return;
      done = true;
      try { socket.destroy(); } catch {}
      resolve(result);
    };
    socket.setTimeout(timeout);
    socket.on('data', (data) => {
      buffer += data.toString('utf8');
      if (buffer.includes('\r\n\r\n')) {
        const userAgent = (buffer.match(/User-Agent:\s*(.+)/i) || [])[1] || '';
        finish({
          ip, port, protocol: 'sip-tcp',
          responsive: true,
          user_agent: userAgent.trim(),
          brand: detectBrandFromBanner(userAgent + ' ' + buffer),
        });
      }
    });
    socket.on('timeout', () => finish(null));
    socket.on('error', () => finish(null));
    socket.connect(port, ip, () => {
      socket.write(buildSipOptions(ip, port));
    });
  });
}

class SipVoipScanner {
  async scanRange(ips = [], { ports = SIP_PORTS } = {}) {
    const found = [];
    for (const ip of ips) {
      for (const port of ports) {
        const result = await probeSipUdp(ip, port);
        if (result) {
          found.push(result);
          break; // device replied, skip other ports on same IP
        }
      }
    }
    return {
      devices: found,
      scanned_ips: ips.length,
      scanned_at: new Date().toISOString(),
    };
  }
}

module.exports = { SipVoipScanner, probeSipUdp, probeSipTcp };
