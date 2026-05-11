/**
 * CN Agent — Centralized File Logger
 * 
 * Writes logs to {installDir}/logs/agent.log with rotation.
 * Used by both Electron main process and service-runner.
 */

const path = require('path');
const fs = require('fs');

const LOG_DIR = path.join(__dirname, 'logs');
const LOG_FILE = path.join(LOG_DIR, 'agent.log');
const MAX_LOG_SIZE = 5 * 1024 * 1024; // 5MB
const MAX_ROTATIONS = 3;

// Ensure log directory
try {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
} catch { /* ignore */ }

function rotateLog() {
  try {
    if (!fs.existsSync(LOG_FILE)) return;
    const stats = fs.statSync(LOG_FILE);
    if (stats.size <= MAX_LOG_SIZE) return;

    // Shift existing rotations
    for (let i = MAX_ROTATIONS; i >= 1; i--) {
      const older = `${LOG_FILE}.${i}`;
      const newer = i === 1 ? LOG_FILE : `${LOG_FILE}.${i - 1}`;
      try { if (i < MAX_ROTATIONS && fs.existsSync(older)) fs.unlinkSync(older); } catch {}
      try { if (fs.existsSync(newer)) fs.renameSync(newer, `${LOG_FILE}.${i}`); } catch {}
    }
  } catch { /* ignore */ }
}

let _writing = false;

// In-memory ring buffer (used by headless web admin /api/logs)
const RING_BUFFER_SIZE = 500;
const _ringBuffer = [];

function _pushRing(line) {
  _ringBuffer.push(line.trimEnd());
  if (_ringBuffer.length > RING_BUFFER_SIZE) _ringBuffer.shift();
}

function getRecentLogs() {
  return _ringBuffer.slice();
}

function log(level, msg) {
  if (_writing) return; // prevent recursion
  _writing = true;
  const timestamp = new Date().toISOString();
  const line = `[${timestamp}] [${level.toUpperCase()}] ${msg}\n`;
  try {
    rotateLog();
    fs.appendFileSync(LOG_FILE, line);
  } catch { /* ignore */ }
  try { _pushRing(line); } catch { /* ignore */ }
  _writing = false;
}

function info(msg) { log('info', msg); }
function warn(msg) { log('warn', msg); }
function error(msg) { log('error', msg); }
function debug(msg) { log('debug', msg); }

/**
 * Intercept all console.log/error/warn calls and mirror them to the log file.
 * Call once at startup.
 */
function interceptConsole() {
  const origLog = console.log;
  const origError = console.error;
  const origWarn = console.warn;

  console.log = (...args) => {
    origLog.apply(console, args);
    try {
      const msg = args.map(a => typeof a === 'string' ? a : JSON.stringify(a)).join(' ');
      log('info', msg);
    } catch {}
  };

  console.error = (...args) => {
    origError.apply(console, args);
    try {
      const msg = args.map(a => typeof a === 'string' ? a : (a?.stack || JSON.stringify(a))).join(' ');
      log('error', msg);
    } catch {}
  };

  console.warn = (...args) => {
    origWarn.apply(console, args);
    try {
      const msg = args.map(a => typeof a === 'string' ? a : JSON.stringify(a)).join(' ');
      log('warn', msg);
    } catch {}
  };
}

module.exports = { log, info, warn, error, debug, interceptConsole, getRecentLogs, LOG_DIR, LOG_FILE };
