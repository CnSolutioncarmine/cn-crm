/**
 * Network Test Handler — ping / traceroute / port scan
 * Usa exec come fallback portabile (Windows/Linux/macOS).
 */
const { exec } = require('child_process');
const net = require('net');
const os = require('os');

function execAsync(cmd, timeoutMs = 30000) {
  return new Promise((resolve) => {
    exec(cmd, { timeout: timeoutMs, maxBuffer: 1024 * 1024 }, (err, stdout, stderr) => {
      resolve({ ok: !err, stdout: stdout || '', stderr: stderr || '', error: err ? err.message : null });
    });
  });
}

function isValidIp(target) {
  if (!target || typeof target !== 'string') return false;
  // Permette anche hostname semplici (alfanumerici con -, .)
  return /^[a-zA-Z0-9._-]{1,253}$/.test(target);
}

async function ping(target, options = {}) {
  if (!isValidIp(target)) throw new Error('Invalid target');
  const count = Math.min(options.count || 4, 20);
  const isWin = os.platform() === 'win32';
  const cmd = isWin
    ? `ping -n ${count} -w 2000 ${target}`
    : `ping -c ${count} -W 2 ${target}`;

  const result = await execAsync(cmd, 30000);
  // Parsing minimale latenza media
  const match = result.stdout.match(/(?:Average|avg|rtt[^=]+=)[^\d]*([\d.]+)/i);
  const lossMatch = result.stdout.match(/(\d+)% (?:packet )?loss/i);

  return {
    target,
    success: result.ok,
    avg_latency_ms: match ? parseFloat(match[1]) : null,
    packet_loss_pct: lossMatch ? parseInt(lossMatch[1], 10) : null,
    raw_output: result.stdout.substring(0, 4000),
    error: result.error,
  };
}

async function traceroute(target, options = {}) {
  if (!isValidIp(target)) throw new Error('Invalid target');
  const maxHops = Math.min(options.maxHops || 20, 30);
  const isWin = os.platform() === 'win32';
  const cmd = isWin
    ? `tracert -h ${maxHops} -w 2000 ${target}`
    : `traceroute -m ${maxHops} -w 2 ${target}`;

  const result = await execAsync(cmd, 60000);

  // Parsing hops minimale
  const lines = result.stdout.split(/\r?\n/);
  const hops = [];
  for (const line of lines) {
    const m = line.match(/^\s*(\d+)\s+(.+)/);
    if (m) {
      hops.push({ hop: parseInt(m[1], 10), info: m[2].trim().substring(0, 200) });
    }
  }

  return {
    target,
    success: result.ok,
    hops,
    hop_count: hops.length,
    raw_output: result.stdout.substring(0, 8000),
    error: result.error,
  };
}

async function portScan(target, options = {}) {
  if (!isValidIp(target)) throw new Error('Invalid target');
  const ports = (options.ports && Array.isArray(options.ports))
    ? options.ports.slice(0, 50)
    : [21, 22, 23, 25, 53, 80, 110, 139, 143, 161, 443, 445, 515, 631, 9100, 8080, 8443];
  const timeoutMs = Math.min(options.timeoutMs || 1500, 5000);

  const results = await Promise.all(ports.map((port) => new Promise((resolve) => {
    const socket = new net.Socket();
    let done = false;
    const finish = (status) => {
      if (done) return;
      done = true;
      try { socket.destroy(); } catch {}
      resolve({ port, status });
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish('open'));
    socket.once('timeout', () => finish('filtered'));
    socket.once('error', () => finish('closed'));
    socket.connect(port, target);
  })));

  return {
    target,
    scanned: ports.length,
    open_ports: results.filter(r => r.status === 'open').map(r => r.port),
    filtered_ports: results.filter(r => r.status === 'filtered').map(r => r.port),
    results,
  };
}

async function runNetworkTest(payload) {
  const { type, target, options = {} } = payload || {};
  if (!type || !target) throw new Error('type and target required');

  switch (type) {
    case 'ping': return await ping(target, options);
    case 'traceroute': return await traceroute(target, options);
    case 'portscan':
    case 'port_scan':
    case 'port-scan': return await portScan(target, options);
    default: throw new Error(`Unsupported test type: ${type}`);
  }
}

module.exports = { ping, traceroute, portScan, runNetworkTest };
