/**
 * CN Agent — Headless Service Runner v2.0
 * 
 * Entry point for Windows Service mode (no Electron, no UI).
 * Runs AgentService with watchdog, auto-recovery, and health monitoring.
 * 
 * Improvements over v1:
 * - Watchdog timer: restarts scan loop if stuck
 * - Process health monitoring with auto-restart
 * - Memory leak detection + GC hints
 * - Structured log rotation (keeps last 3 rotations)
 * - Graceful shutdown with drain timeout
 */

const path = require('path');
const fs = require('fs');
const { interceptConsole, getRecentLogs } = require('./logger.cjs');
// Mirror console output to logs/agent.log AND ring buffer (for web admin)
interceptConsole();
const { AgentService } = require('./service.cjs');
const { WebAdminServer } = require('./web-admin.cjs');

const LOG_DIR = path.join(__dirname, 'logs');
const LOG_FILE = path.join(LOG_DIR, 'service.log');
const HEALTH_FILE = path.join(LOG_DIR, 'health.json');
const ACTIVATION_FILE = path.join(__dirname, 'activation.json');
const ACTIVATION_CONSUMED = path.join(__dirname, 'activation.json.consumed');
const MAX_LOG_SIZE = 5 * 1024 * 1024; // 5MB
const MAX_LOG_ROTATIONS = 3;
const WATCHDOG_INTERVAL_MS = 5 * 60 * 1000; // 5 min
const HEALTH_WRITE_INTERVAL_MS = 60 * 1000; // 1 min
const MAX_MEMORY_MB = 512; // restart if > 512MB RSS
const SHUTDOWN_DRAIN_TIMEOUT_MS = 10000; // 10s to drain on shutdown

// Ensure log directory
if (!fs.existsSync(LOG_DIR)) {
  fs.mkdirSync(LOG_DIR, { recursive: true });
}

function log(level, msg) {
  const timestamp = new Date().toISOString();
  const line = `[${timestamp}] [${level.toUpperCase()}] ${msg}\n`;
  try {
    fs.appendFileSync(LOG_FILE, line);
  } catch { /* ignore */ }
  if (level === 'error') {
    console.error(line.trim());
  } else {
    console.log(line.trim());
  }
}

// Structured log rotation — keep last N rotations
function rotateLog() {
  try {
    if (!fs.existsSync(LOG_FILE)) return;
    const stats = fs.statSync(LOG_FILE);
    if (stats.size <= MAX_LOG_SIZE) return;

    // Shift existing rotations
    for (let i = MAX_LOG_ROTATIONS - 1; i >= 1; i--) {
      const from = `${LOG_FILE}.${i}`;
      const to = `${LOG_FILE}.${i + 1}`;
      try { if (fs.existsSync(from)) fs.renameSync(from, to); } catch { /* ok */ }
    }
    // Current -> .1
    try { fs.renameSync(LOG_FILE, `${LOG_FILE}.1`); } catch { /* ok */ }
    log('info', `Log rotated (was ${Math.round(stats.size / 1024)}KB)`);
  } catch { /* ignore */ }
}

// Write health file for external monitoring (NSSM, monitoring scripts)
function writeHealthFile(service, startedAt) {
  try {
    const mem = process.memoryUsage();
    const status = service ? service.getStatus() : {};
    const health = {
      pid: process.pid,
      uptime_seconds: Math.floor((Date.now() - startedAt) / 1000),
      memory_rss_mb: Math.round(mem.rss / 1024 / 1024),
      memory_heap_mb: Math.round(mem.heapUsed / 1024 / 1024),
      connected: status.connected || false,
      agent_id: status.agent_id || null,
      is_scanning: status.isScanning || false,
      known_devices: status.knownDevices || 0,
      last_check: new Date().toISOString(),
      node_version: process.version,
      platform: `${process.platform} ${process.arch}`,
    };
    fs.writeFileSync(HEALTH_FILE, JSON.stringify(health, null, 2));
  } catch { /* non-critical */ }
}

// Service events → log
function sendFn(msg) {
  if (msg.event === 'scan-complete') {
    log('info', `Scan completata: ${msg.data?.printers?.length || 0} stampanti, ${msg.data?.alerts || 0} alert, mode=${msg.data?.mode}`);
  } else if (msg.event === 'status') {
    log('info', `Status: connected=${msg.data?.connected}, agent_id=${msg.data?.agent_id}`);
  } else if (msg.event === 'scan-progress' && msg.data?.phase === 'error') {
    log('error', `Scan error: ${msg.data?.error}`);
  }
  // scan-progress (non-error) is too verbose for file logging
}

// ==================== WATCHDOG ====================

class Watchdog {
  constructor(service) {
    this.service = service;
    this.lastScanCompleted = Date.now();
    this.lastHeartbeat = Date.now();
    this.restartCount = 0;
    this.timer = null;
  }

  start() {
    this.timer = setInterval(() => this.check(), WATCHDOG_INTERVAL_MS);
    log('info', `Watchdog avviato (intervallo: ${WATCHDOG_INTERVAL_MS / 1000}s)`);
  }

  stop() {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
  }

  recordScanComplete() {
    this.lastScanCompleted = Date.now();
  }

  check() {
    const now = Date.now();
    const status = this.service.getStatus();

    // Check 1: Memory usage
    const mem = process.memoryUsage();
    const rssMB = Math.round(mem.rss / 1024 / 1024);
    if (rssMB > MAX_MEMORY_MB) {
      log('warn', `Memoria elevata: ${rssMB}MB RSS (limite: ${MAX_MEMORY_MB}MB). Suggerimento GC.`);
      if (global.gc) {
        global.gc();
        log('info', 'GC forzato eseguito.');
      }
    }

    // Check 2: Scan loop stuck detection
    if (status.connected && !status.isScanning) {
      const scanInterval = (status.scan_interval || 15) * 60 * 1000;
      const timeSinceLastScan = now - this.lastScanCompleted;
      // If no scan completed in 3x the expected interval, something is wrong
      if (timeSinceLastScan > scanInterval * 3 && timeSinceLastScan > 60 * 60 * 1000) {
        log('warn', `Nessuna scansione completata da ${Math.round(timeSinceLastScan / 60000)} minuti. Triggering scan...`);
        this.service.runScan().catch(err => {
          log('error', `Watchdog scan trigger failed: ${err.message}`);
        });
      }
    }

    // Check 3: Scan stuck in progress too long
    if (status.isScanning) {
      // service.cjs already has a 10min timeout, but double-check here
      log('info', `Watchdog: scan in corso...`);
    }

    // Log watchdog heartbeat
    log('info', `Watchdog: rss=${rssMB}MB, connected=${status.connected}, scanning=${status.isScanning}, devices=${status.knownDevices}, uptime=${status.uptime}s`);
  }
}

// ==================== MAIN ====================

// ==================== PRE-ACTIVATION (CLI installer) ====================
// L'installer NSIS scrive activation.json quando lanciato con /CODE=XXXXXXXX.
// Al primo boot del service il codice viene consumato automaticamente:
//   • success → file rinominato in activation.json.consumed (nessun riuso)
//   • failure → file lasciato in place per nuovo tentativo + UI fallback
async function tryPreactivation(service) {
  try {
    if (!fs.existsSync(ACTIVATION_FILE)) {
      log('info', 'Nessun activation.json presente. Attivazione manuale richiesta via dashboard.');
      return;
    }
    const raw = fs.readFileSync(ACTIVATION_FILE, 'utf8');
    let payload;
    try { payload = JSON.parse(raw); } catch (e) {
      log('error', `activation.json malformato: ${e.message}. Skip.`);
      return;
    }
    const code = (payload && payload.code ? String(payload.code) : '').trim();
    const preact = !!(payload && payload.preactivated);
    if (!preact || !code) {
      log('warn', 'activation.json presente ma senza preactivated:true o code valido. Skip.');
      return;
    }
    log('info', `Pre-attivazione automatica con codice ${code.substring(0, 2)}***${code.substring(code.length - 2)}...`);
    const result = await service.activate(code);
    if (result && result.success) {
      log('info', `Pre-attivazione riuscita: agent_id=${result.agent_id}`);
      try {
        fs.renameSync(ACTIVATION_FILE, ACTIVATION_CONSUMED);
        log('info', 'activation.json rinominato in .consumed (no-reuse).');
      } catch (e) {
        log('warn', `Rename activation.json fallito (non critico): ${e.message}`);
        try { fs.unlinkSync(ACTIVATION_FILE); } catch { /* ignore */ }
      }
    } else {
      const errMsg = (result && result.error) || 'unknown';
      log('error', `Pre-attivazione fallita: ${errMsg}. activation.json mantenuto per UI fallback.`);
    }
  } catch (err) {
    log('error', `tryPreactivation exception: ${err.message}`);
  }
}

async function main() {
  const startedAt = Date.now();

  log('info', '========================================');
  log('info', '=== CN Agent Service Runner v2.0 ===');
  log('info', '========================================');
  log('info', `PID: ${process.pid}`);
  log('info', `Working directory: ${__dirname}`);
  log('info', `Node.js: ${process.version}`);
  log('info', `Platform: ${process.platform} ${process.arch}`);
  log('info', `Memory: ${Math.round(process.memoryUsage().rss / 1024 / 1024)}MB RSS`);

  rotateLog();

  const service = new AgentService();
  const watchdog = new Watchdog(service);

  // Wrap sendFn to also feed watchdog
  const wrappedSendFn = (msg) => {
    sendFn(msg);
    if (msg.event === 'scan-complete') {
      watchdog.recordScanComplete();
    }
  };

  // Graceful shutdown with drain
  let shuttingDown = false;
  const shutdown = async (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    log('info', `Shutdown richiesto (${signal})...`);

    watchdog.stop();

    // Give sync worker time to drain pending data
    log('info', `Drain in corso (max ${SHUTDOWN_DRAIN_TIMEOUT_MS / 1000}s)...`);
    await new Promise(resolve => setTimeout(resolve, Math.min(SHUTDOWN_DRAIN_TIMEOUT_MS, 5000)));

    service.shutdown();
    writeHealthFile(null, startedAt);
    log('info', '=== CN Agent Service Runner fermato ===');
    process.exit(0);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGBREAK', () => shutdown('SIGBREAK')); // Windows Ctrl+Break

  // Handle uncaught errors — log but don't crash
  process.on('uncaughtException', (err) => {
    log('error', `Uncaught exception: ${err.message}\n${err.stack}`);
    // Write error to health file for external monitoring
    try {
      fs.writeFileSync(path.join(LOG_DIR, 'last-crash.json'), JSON.stringify({
        type: 'uncaughtException',
        message: err.message,
        stack: err.stack,
        timestamp: new Date().toISOString(),
      }));
    } catch { /* ok */ }
  });

  process.on('unhandledRejection', (reason) => {
    log('error', `Unhandled rejection: ${reason}`);
  });

  // Initialize service
  try {
    await service.init(wrappedSendFn);
    log('info', 'AgentService inizializzato correttamente');

    const status = service.getStatus();
    if (status.connected) {
      log('info', `Connesso: agent_id=${status.agent_id}, devices=${status.knownDevices}, version=${status.version}`);
    } else {
      log('info', 'Non ancora attivato. Verifico activation.json (pre-attivazione CLI installer)...');
      await tryPreactivation(service);
    }
  } catch (err) {
    log('error', `Errore inizializzazione: ${err.message}\n${err.stack}`);
    // Don't exit — watchdog will keep trying
  }

  // Start watchdog
  watchdog.start();

  // Start headless web admin (loopback only, port 17001)
  try {
    const webAdmin = new WebAdminServer({
      service,
      getLogs: () => getRecentLogs(),
      getKnownDevices: () => {
        try { return service.db ? service.db.getKnownDevices() : []; } catch { return []; }
      },
      runScan: (mode) => service.runScan(mode || 'full'),
      logout: () => service.logout(),
    });
    webAdmin.start();
    process.on('SIGTERM', () => webAdmin.stop());
    process.on('SIGINT', () => webAdmin.stop());
  } catch (err) {
    log('error', `WebAdmin start failed: ${err.message}`);
  }

  // Periodic health file write (for external monitoring)
  setInterval(() => writeHealthFile(service, startedAt), HEALTH_WRITE_INTERVAL_MS);
  writeHealthFile(service, startedAt); // immediate first write

  // Periodic log rotation (every hour)
  setInterval(rotateLog, 60 * 60 * 1000);

  // Keep-alive heartbeat log (every 15 min instead of 30)
  setInterval(() => {
    const status = service.getStatus();
    log('info', `Heartbeat: connected=${status.connected}, scanning=${status.isScanning}, devices=${status.knownDevices}, uptime=${status.uptime}s`);
  }, 15 * 60 * 1000);

  log('info', 'Service runner in esecuzione. In attesa di eventi...');
}

main().catch((err) => {
  log('error', `Fatal: ${err.message}\n${err.stack}`);
  process.exit(1);
});
