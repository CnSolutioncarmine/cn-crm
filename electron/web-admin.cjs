/**
 * CN Agent — Headless Web Admin Server v1.0
 *
 * Serves a local web UI on http://localhost:17001 for activation, status
 * monitoring, log viewing and diagnostic commands. Replaces the Electron
 * renderer in headless service mode.
 *
 * Security:
 *  - Bind ONLY to 127.0.0.1 (loopback) — never exposed to LAN
 *  - Optional shared-secret token (header X-Admin-Token) for additional CSRF
 *    protection. Token is auto-generated on first start and written to
 *    logs/admin-token.txt (root only readable by the service account).
 */
const http = require('http');
const url = require('url');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { exec } = require('child_process');

const ADMIN_PORT = 17001;
const ADMIN_HOST = '127.0.0.1';
const TOKEN_FILE = path.join(__dirname, 'logs', 'admin-token.txt');
const SERVICE_NAME = 'CN Agent Service';
const LAST_RESTART_FILE = path.join(__dirname, 'logs', 'last-restart.json');

function readLastRestart() {
  try {
    if (!fs.existsSync(LAST_RESTART_FILE)) return null;
    const raw = fs.readFileSync(LAST_RESTART_FILE, 'utf8');
    return JSON.parse(raw);
  } catch { return null; }
}
function writeLastRestart(info) {
  try {
    if (!fs.existsSync(path.dirname(LAST_RESTART_FILE))) {
      fs.mkdirSync(path.dirname(LAST_RESTART_FILE), { recursive: true });
    }
    fs.writeFileSync(LAST_RESTART_FILE, JSON.stringify(info, null, 2));
  } catch { /* best effort */ }
}

// Esegue un comando shell con timeout. Risolve sempre con { code, stdout, stderr }.
function runCmd(cmd, timeoutMs = 5000) {
  return new Promise((resolve) => {
    exec(cmd, { timeout: timeoutMs, windowsHide: true }, (err, stdout, stderr) => {
      resolve({
        code: err ? (err.code ?? 1) : 0,
        stdout: (stdout || '').toString(),
        stderr: (stderr || '').toString(),
        error: err ? err.message : null,
      });
    });
  });
}

// Rileva se l'agent gira sotto il servizio Windows NSSM "CN Agent Service".
// Restituisce { installed, state, managed_pid, current_pid, is_supervised, can_sc_restart }
async function detectSupervisor() {
  const info = {
    platform: process.platform,
    current_pid: process.pid,
    installed: false,
    state: 'unknown',           // RUNNING | STOPPED | NOT_INSTALLED | unknown
    managed_pid: null,
    is_supervised: false,       // true se il processo corrente è quello gestito dal servizio
    can_sc_restart: false,      // true se possiamo usare "sc stop/start" per riavvio vero
    notes: '',
  };
  if (process.platform !== 'win32') {
    info.notes = 'Supervisione NSSM disponibile solo su Windows.';
    return info;
  }
  // Stato del servizio
  const q = await runCmd(`sc query "${SERVICE_NAME}"`, 4000);
  if (q.code !== 0 || /does not exist|FAILED 1060/i.test(q.stdout + q.stderr)) {
    info.state = 'NOT_INSTALLED';
    info.notes = 'Servizio Windows non installato. Esegui repair-service.bat (richiede privilegi admin).';
    return info;
  }
  info.installed = true;
  if (/STATE\s*:\s*\d+\s+RUNNING/i.test(q.stdout)) info.state = 'RUNNING';
  else if (/STATE\s*:\s*\d+\s+STOPPED/i.test(q.stdout)) info.state = 'STOPPED';
  else {
    const m = q.stdout.match(/STATE\s*:\s*\d+\s+(\w+)/i);
    if (m) info.state = m[1].toUpperCase();
  }
  // PID gestito dal servizio (queryex)
  const qx = await runCmd(`sc queryex "${SERVICE_NAME}"`, 4000);
  const pidMatch = qx.stdout.match(/PID\s*:\s*(\d+)/i);
  if (pidMatch) {
    const pid = parseInt(pidMatch[1], 10);
    info.managed_pid = pid > 0 ? pid : null;
  }
  // È supervisato se il PID corrente coincide con quello del servizio.
  if (info.managed_pid && info.managed_pid === process.pid) {
    info.is_supervised = true;
    info.can_sc_restart = true;
    info.notes = 'Processo gestito dal servizio Windows. Il riavvio è automatico.';
  } else if (info.installed && info.state === 'RUNNING' && info.managed_pid && info.managed_pid !== process.pid) {
    info.notes = `Attenzione: questo processo (PID ${process.pid}) NON è quello gestito dal servizio (PID ${info.managed_pid}). Probabilmente è stato avviato manualmente. Termina questo processo per lasciare attivo solo quello del servizio.`;
  } else if (info.installed && info.state !== 'RUNNING') {
    info.notes = 'Servizio installato ma non in esecuzione. Avvialo con "net start \\"CN Agent Service\\"" o esegui repair-service.bat.';
  }
  return info;
}

// Cerca web-admin-static in più posizioni:
//  1) Accanto al .cjs (sviluppo: electron/web-admin-static)
//  2) Cartella padre (installer headless: app/ + web-admin-static/ siblings)
//  3) Due livelli sopra (fallback)
function resolveStaticDir() {
  const candidates = [
    path.join(__dirname, 'web-admin-static'),
    path.join(__dirname, '..', 'web-admin-static'),
    path.join(__dirname, '..', '..', 'web-admin-static'),
  ];
  for (const dir of candidates) {
    try {
      if (fs.existsSync(path.join(dir, 'index.html'))) return dir;
    } catch { /* ignore */ }
  }
  return candidates[0]; // default fallback (404 se non trovato)
}
const STATIC_DIR = resolveStaticDir();
console.log('[WebAdmin] STATIC_DIR =', STATIC_DIR);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function ensureToken() {
  try {
    if (fs.existsSync(TOKEN_FILE)) {
      const t = fs.readFileSync(TOKEN_FILE, 'utf8').trim();
      if (t && t.length >= 32) return t;
    }
  } catch { /* fall through */ }
  const t = crypto.randomBytes(24).toString('hex');
  try {
    if (!fs.existsSync(path.dirname(TOKEN_FILE))) fs.mkdirSync(path.dirname(TOKEN_FILE), { recursive: true });
    fs.writeFileSync(TOKEN_FILE, t, { mode: 0o600 });
  } catch { /* best effort */ }
  return t;
}

function send(res, status, body, headers = {}) {
  const buf = typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  const isJson = typeof body !== 'string' && !Buffer.isBuffer(body);
  res.writeHead(status, {
    'Content-Type': isJson ? 'application/json; charset=utf-8' : (headers['Content-Type'] || 'text/plain; charset=utf-8'),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    ...headers,
  });
  res.end(buf);
}

function readBody(req, max = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (c) => {
      total += c.length;
      if (total > max) { req.destroy(); reject(new Error('body too large')); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      try { resolve(raw ? JSON.parse(raw) : {}); } catch { resolve({}); }
    });
    req.on('error', reject);
  });
}

class WebAdminServer {
  constructor({ service, getLogs, getKnownDevices, runScan, logout }) {
    this.service = service;
    this.getLogs = getLogs || (() => []);
    this.getKnownDevices = getKnownDevices || (() => []);
    this.runScan = runScan || (() => Promise.resolve());
    this.logout = logout || (() => {});
    this.token = ensureToken();
    this.server = null;
  }

  start() {
    this.server = http.createServer((req, res) => this._handle(req, res));
    this.server.on('error', (err) => {
      console.error('[WebAdmin] server error:', err.message);
    });
    this.server.listen(ADMIN_PORT, ADMIN_HOST, () => {
      console.log(`[WebAdmin] http://${ADMIN_HOST}:${ADMIN_PORT}  (token in ${TOKEN_FILE})`);
    });
  }

  stop() { try { this.server && this.server.close(); } catch { /* ignore */ } }

  _checkAuth(req) {
    // For browser navigations to GET / (HTML), token is not strictly required,
    // because the loopback bind already isolates traffic. For mutating endpoints
    // we still check the header to mitigate browser-driven CSRF from other tabs.
    const tok = req.headers['x-admin-token'];
    return tok && tok === this.token;
  }

  async _handle(req, res) {
    try {
      const u = url.parse(req.url, true);
      const pathname = u.pathname || '/';

      // ---------- Static UI ----------
      if (req.method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
        return this._serveStatic(res, 'index.html', 'text/html; charset=utf-8');
      }
      if (req.method === 'GET' && pathname.startsWith('/static/')) {
        const rel = pathname.replace(/^\/static\//, '').replace(/\.\.+/g, '');
        const file = path.join(STATIC_DIR, rel);
        if (!file.startsWith(STATIC_DIR)) return send(res, 403, 'forbidden');
        return this._serveFileIfExists(res, file);
      }

      // ---------- Public endpoints (no token) ----------
      if (req.method === 'GET' && pathname === '/api/token') {
        // The HTML page calls this once at boot to learn the token. Loopback-only,
        // so it cannot be reached from another host.
        return send(res, 200, { token: this.token });
      }
      if (req.method === 'GET' && pathname === '/api/health') {
        // Public, loopback-only health probe used by the installer to know
        // when the service is ready to receive activation traffic and by the
        // local web admin to decide whether to render the activation panel.
        let connected = false;
        let awaitingActivation = true;
        try {
          const st = this.service ? this.service.getStatus() : {};
          connected = !!st.connected;
          awaitingActivation = st.awaiting_activation !== undefined
            ? !!st.awaiting_activation
            : !st.agent_id;
        } catch { /* ignore */ }
        return send(res, 200, {
          ok: true,
          version: this._safeVersion(),
          connected,
          awaiting_activation: awaitingActivation,
        });
      }

      // ---------- Authenticated endpoints ----------
      if (!this._checkAuth(req)) return send(res, 401, { ok: false, error: 'unauthorized' });

      if (req.method === 'GET' && pathname === '/api/status') {
        const status = this.service ? this.service.getStatus() : {};
        return send(res, 200, {
          ...status,
          memory_mb: Math.round(process.memoryUsage().rss / 1024 / 1024),
          pid: process.pid,
          mode: 'headless',
        });
      }
      if (req.method === 'GET' && pathname === '/api/logs') {
        return send(res, 200, { logs: this.getLogs() });
      }
      if (req.method === 'GET' && pathname === '/api/devices') {
        return send(res, 200, { devices: this.getKnownDevices() });
      }
      if (req.method === 'POST' && pathname === '/api/activate') {
        const body = await readBody(req);
        const code = (body.code || '').toString().trim();
        if (!code || code.length < 4) return send(res, 400, { ok: false, error: 'invalid_code' });
        try {
          const result = await this.service.activate(code);
          // service.activate ritorna { success, error, agent_id } — NON lancia eccezioni
          if (!result || result.success === false) {
            return send(res, 400, { ok: false, error: (result && result.error) || 'activation_failed' });
          }
          return send(res, 200, { ok: true, result });
        } catch (e) {
          return send(res, 400, { ok: false, error: e.message });
        }
      }
      if (req.method === 'POST' && pathname === '/api/scan') {
        const body = await readBody(req).catch(() => ({}));
        const mode = body.mode === 'incremental' ? 'incremental' : 'full';
        this.runScan(mode).catch((e) => console.error('[WebAdmin] scan error:', e.message));
        return send(res, 202, { ok: true, mode });
      }
      if (req.method === 'POST' && pathname === '/api/logout') {
        try { this.logout(); } catch { /* ignore */ }
        return send(res, 200, { ok: true });
      }

      // ---------- Supervisor diagnostics ----------
      if (req.method === 'GET' && pathname === '/api/supervisor') {
        const info = await detectSupervisor();
        return send(res, 200, { ...info, last_restart: readLastRestart() });
      }

      // ---------- Restart agent (graceful exit, supervisor will respawn) ----------
      if (req.method === 'POST' && pathname === '/api/restart') {
        const body = await readBody(req).catch(() => ({}));
        const sup = await detectSupervisor();
        const useScRestart = sup.is_supervised && sup.can_sc_restart;

        // Persisti info sull'ultimo riavvio così la UI può mostrarle anche
        // dopo che il processo è stato sostituito.
        const restartInfo = {
          requested_at: new Date().toISOString(),
          previous_pid: process.pid,
          mode: useScRestart ? 'sc-restart' : 'exit',
          requested_by: (body && body.requested_by) ? String(body.requested_by).slice(0, 64) : 'web-admin',
          remote_addr: (req.socket && req.socket.remoteAddress) || 'unknown',
          user_agent: (req.headers['user-agent'] || '').toString().slice(0, 200),
          expected_downtime_seconds: useScRestart ? 12 : 8,
        };
        writeLastRestart(restartInfo);

        send(res, 200, {
          ok: true,
          message: useScRestart
            ? 'Riavvio servizio Windows in corso…'
            : 'Agent in arresto. Il supervisor lo rilancerà automaticamente se configurato.',
          pid: process.pid,
          mode: useScRestart ? 'sc-restart' : 'exit',
          supervisor: sup,
          restart_info: restartInfo,
        });
        try { console.log(`[WebAdmin] Restart richiesto via API — mode=${useScRestart ? 'sc-restart' : 'exit'}`); } catch { /* ignore */ }
        setTimeout(() => {
          try { this.stop(); } catch { /* ignore */ }
          if (useScRestart && process.platform === 'win32') {
            // Usa "cmd /c start" per staccare il comando dal processo che sta
            // per terminare. NSSM rileverà lo stop e ripartirà con AppExit Restart;
            // in più forziamo "sc start" come fallback dopo 6s.
            try {
              const cmd = `cmd /c start "" /B cmd /c "timeout /t 1 >nul & sc stop \"${SERVICE_NAME}\" & timeout /t 6 >nul & sc start \"${SERVICE_NAME}\""`;
              exec(cmd, { windowsHide: true, detached: true });
            } catch (e) {
              try { console.error('[WebAdmin] sc-restart spawn error:', e.message); } catch { /* ignore */ }
            }
          }
          // In entrambi i casi usciamo: se siamo supervisati, NSSM ci rilancia.
          process.exit(0);
        }, 500);
        return;
      }

      return send(res, 404, { ok: false, error: 'not_found' });
    } catch (err) {
      console.error('[WebAdmin] handler error:', err.message);
      return send(res, 500, { ok: false, error: err.message });
    }
  }

  _serveStatic(res, name, ct) {
    const file = path.join(STATIC_DIR, name);
    fs.readFile(file, (err, data) => {
      if (err) return send(res, 404, 'not found');
      send(res, 200, data, { 'Content-Type': ct });
    });
  }

  _serveFileIfExists(res, file) {
    fs.readFile(file, (err, data) => {
      if (err) return send(res, 404, 'not found');
      const ext = path.extname(file).toLowerCase();
      send(res, 200, data, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    });
  }

  _safeVersion() {
    try { return require('./version.cjs').APP_VERSION; } catch { return 'unknown'; }
  }
}

module.exports = { WebAdminServer, ADMIN_PORT, ADMIN_HOST };
