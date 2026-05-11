/**
 * Local Database — SQLite wrapper per persistenza locale e sync queue
 * Usa sql.js (pure JavaScript SQLite) — nessuna compilazione nativa richiesta.
 * Fallback a JSON file se sql.js non disponibile.
 * v4.0.0: Migrated from better-sqlite3 to sql.js for portable deployment
 */

const path = require('path');
const fs = require('fs');

class LocalDB {
  constructor(dbPath) {
    this.dbPath = dbPath || path.join(this._getDataDir(), 'cn-agent.db');
    this.db = null;
    this.useFallback = false;
    this.fallbackData = {};
    this.fallbackPath = this.dbPath.replace('.db', '-fallback.json');
    this._saveTimer = null;
    this._dirty = false;
  }

  _getDataDir() {
    try {
      const { app } = require('electron');
      return app.getPath('userData');
    } catch {
      return process.env.APPDATA || process.env.HOME || '.';
    }
  }

  async init() {
    try {
      const initSqlJs = require('sql.js');
      const SQL = await initSqlJs();

      // Load existing DB file if present
      let fileBuffer = null;
      try {
        if (fs.existsSync(this.dbPath)) {
          fileBuffer = fs.readFileSync(this.dbPath);
        }
      } catch {}

      this.db = fileBuffer ? new SQL.Database(fileBuffer) : new SQL.Database();
      this._createTables();
      this._persistToDisk();
      
      // Auto-save every 30 seconds if dirty
      this._saveTimer = setInterval(() => {
        if (this._dirty) this._persistToDisk();
      }, 30000);

      console.log('[LocalDB] sql.js initialized at', this.dbPath);
    } catch (err) {
      console.warn('[LocalDB] sql.js not available, using JSON fallback:', err.message);
      this.useFallback = true;
      this._loadFallback();
    }
  }

  _persistToDisk() {
    if (!this.db) return;
    try {
      const data = this.db.export();
      const buffer = Buffer.from(data);
      const dir = path.dirname(this.dbPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(this.dbPath, buffer);
      this._dirty = false;
    } catch (err) {
      console.error('[LocalDB] Persist error:', err.message);
    }
  }

  _run(sql, params = []) {
    this.db.run(sql, params);
    this._dirty = true;
  }

  _get(sql, params = []) {
    const stmt = this.db.prepare(sql);
    stmt.bind(params);
    if (stmt.step()) {
      const row = stmt.getAsObject();
      stmt.free();
      return row;
    }
    stmt.free();
    return null;
  }

  _all(sql, params = []) {
    const stmt = this.db.prepare(sql);
    if (params.length > 0) stmt.bind(params);
    const rows = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject());
    }
    stmt.free();
    return rows;
  }

  _createTables() {
    this.db.run(`
      CREATE TABLE IF NOT EXISTS local_config (
        key TEXT PRIMARY KEY,
        value TEXT,
        updated_at TEXT DEFAULT (datetime('now'))
      )
    `);
    this.db.run(`
      CREATE TABLE IF NOT EXISTS local_devices (
        ip TEXT PRIMARY KEY,
        serial TEXT,
        brand TEXT,
        model TEXT,
        hostname TEXT,
        mac_address TEXT,
        device_fingerprint TEXT,
        last_seen_at TEXT,
        first_seen_at TEXT DEFAULT (datetime('now')),
        retry_count INTEGER DEFAULT 0,
        retry_backoff_until TEXT,
        data_json TEXT
      )
    `);
    this.db.run(`
      CREATE TABLE IF NOT EXISTS local_readings_queue (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        agent_id TEXT NOT NULL,
        reading_json TEXT NOT NULL,
        scan_session_id TEXT,
        created_at TEXT DEFAULT (datetime('now')),
        synced_at TEXT,
        retry_count INTEGER DEFAULT 0,
        last_error TEXT
      )
    `);
    this.db.run(`
      CREATE TABLE IF NOT EXISTS local_heartbeats_queue (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        agent_id TEXT NOT NULL,
        heartbeat_json TEXT NOT NULL,
        created_at TEXT DEFAULT (datetime('now')),
        synced_at TEXT
      )
    `);
    this.db.run(`
      CREATE TABLE IF NOT EXISTS local_scan_sessions (
        id TEXT PRIMARY KEY,
        agent_id TEXT NOT NULL,
        scan_mode TEXT DEFAULT 'full',
        started_at TEXT,
        ended_at TEXT,
        subnets TEXT,
        ips_attempted INTEGER DEFAULT 0,
        ips_responded INTEGER DEFAULT 0,
        printers_found INTEGER DEFAULT 0,
        snmp_timeouts INTEGER DEFAULT 0,
        http_errors INTEGER DEFAULT 0,
        duration_ms INTEGER,
        status TEXT DEFAULT 'running',
        error_message TEXT,
        config_version TEXT,
        synced_at TEXT
      )
    `);
    this.db.run(`
      CREATE TABLE IF NOT EXISTS local_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        level TEXT DEFAULT 'info',
        module TEXT,
        message TEXT,
        details TEXT,
        created_at TEXT DEFAULT (datetime('now'))
      )
    `);
    this.db.run(`
      CREATE TABLE IF NOT EXISTS alert_cooldowns (
        alert_key TEXT PRIMARY KEY,
        last_fired_at TEXT NOT NULL,
        count INTEGER DEFAULT 1
      )
    `);
    this.db.run(`CREATE INDEX IF NOT EXISTS idx_readings_unsynced ON local_readings_queue(synced_at) WHERE synced_at IS NULL`);
    this.db.run(`CREATE INDEX IF NOT EXISTS idx_heartbeats_unsynced ON local_heartbeats_queue(synced_at) WHERE synced_at IS NULL`);
    this.db.run(`CREATE INDEX IF NOT EXISTS idx_sessions_unsynced ON local_scan_sessions(synced_at) WHERE synced_at IS NULL`);
  }

  // === CONFIG ===
  getConfig(key) {
    if (this.useFallback) return this.fallbackData.config?.[key] ?? null;
    const row = this._get('SELECT value FROM local_config WHERE key = ?', [key]);
    return row ? JSON.parse(row.value) : null;
  }

  setConfig(key, value) {
    if (this.useFallback) {
      if (!this.fallbackData.config) this.fallbackData.config = {};
      this.fallbackData.config[key] = value;
      this._saveFallback();
      return;
    }
    this._run(
      `INSERT INTO local_config (key, value, updated_at) VALUES (?, ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
      [key, JSON.stringify(value)]
    );
  }

  // === DEVICES ===
  upsertDevice(device) {
    if (this.useFallback) {
      if (!this.fallbackData.devices) this.fallbackData.devices = {};
      this.fallbackData.devices[device.ip] = { ...device, last_seen_at: new Date().toISOString() };
      this._saveFallback();
      return;
    }
    this._run(
      `INSERT INTO local_devices (ip, serial, brand, model, hostname, mac_address, device_fingerprint, last_seen_at, data_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'), ?)
       ON CONFLICT(ip) DO UPDATE SET
         serial = excluded.serial, brand = excluded.brand, model = excluded.model,
         hostname = excluded.hostname, mac_address = excluded.mac_address,
         device_fingerprint = excluded.device_fingerprint,
         last_seen_at = datetime('now'), data_json = excluded.data_json, retry_count = 0, retry_backoff_until = NULL`,
      [device.ip, device.serial || null, device.brand || null, device.model || null,
       device.hostname || null, device.macAddress || null, device.fingerprint || null,
       JSON.stringify(device)]
    );
  }

  getKnownDevices() {
    if (this.useFallback) return Object.values(this.fallbackData.devices || {});
    return this._all('SELECT * FROM local_devices ORDER BY last_seen_at DESC')
      .map(r => ({ ...r, data: r.data_json ? JSON.parse(r.data_json) : null }));
  }

  getKnownIPs() {
    if (this.useFallback) return Object.keys(this.fallbackData.devices || {});
    return this._all('SELECT ip FROM local_devices').map(r => r.ip);
  }

  markDeviceOffline(ip) {
    if (this.useFallback) return;
    const device = this._get('SELECT retry_count FROM local_devices WHERE ip = ?', [ip]);
    if (!device) return;
    const newCount = (device.retry_count || 0) + 1;
    const backoffMinutes = [1, 5, 15, 60, 240][Math.min(newCount - 1, 4)];
    const backoffUntil = new Date(Date.now() + backoffMinutes * 60000).toISOString();
    this._run('UPDATE local_devices SET retry_count = ?, retry_backoff_until = ? WHERE ip = ?',
      [newCount, backoffUntil, ip]);
  }

  getDevicesForRetry(maxRetries = 20) {
    if (this.useFallback) return [];
    const now = new Date().toISOString();
    return this._all(
      'SELECT ip FROM local_devices WHERE retry_count > 0 AND retry_count <= ? AND (retry_backoff_until IS NULL OR retry_backoff_until <= ?)',
      [maxRetries, now]
    ).map(r => r.ip);
  }

  purgeDeadDevices(maxRetries = 20) {
    if (this.useFallback) return 0;
    this._run('DELETE FROM local_devices WHERE retry_count > ?', [maxRetries]);
    // sql.js doesn't expose changes directly, return 0
    return 0;
  }

  // === READINGS QUEUE ===
  enqueueReading(agentId, reading, scanSessionId) {
    if (this.useFallback) {
      if (!this.fallbackData.readingsQueue) this.fallbackData.readingsQueue = [];
      if (!this.fallbackData._readingIdCounter) this.fallbackData._readingIdCounter = 0;
      this.fallbackData._readingIdCounter++;
      this.fallbackData.readingsQueue.push({
        id: this.fallbackData._readingIdCounter,
        agentId, reading, scanSessionId,
        created_at: new Date().toISOString(), synced: false,
      });
      this._saveFallback();
      return;
    }
    this._run(
      'INSERT INTO local_readings_queue (agent_id, reading_json, scan_session_id) VALUES (?, ?, ?)',
      [agentId, JSON.stringify(reading), scanSessionId || null]
    );
  }

  getUnsyncedReadings(limit = 50) {
    if (this.useFallback) {
      return (this.fallbackData.readingsQueue || [])
        .filter(r => !r.synced).slice(0, limit)
        .map(r => ({ id: r.id, reading: r.reading }));
    }
    return this._all(
      'SELECT * FROM local_readings_queue WHERE synced_at IS NULL ORDER BY id LIMIT ?', [limit]
    ).map(r => ({ ...r, reading: JSON.parse(r.reading_json) }));
  }

  markReadingsSynced(ids) {
    if (this.useFallback) {
      const idSet = new Set(ids);
      (this.fallbackData.readingsQueue || []).forEach(r => { if (idSet.has(r.id)) r.synced = true; });
      this.fallbackData.readingsQueue = (this.fallbackData.readingsQueue || []).filter(r => !r.synced);
      this._saveFallback();
      return;
    }
    const placeholders = ids.map(() => '?').join(',');
    this._run(`UPDATE local_readings_queue SET synced_at = datetime('now') WHERE id IN (${placeholders})`, ids);
  }

  markReadingError(id, error) {
    if (this.useFallback) return;
    this._run('UPDATE local_readings_queue SET retry_count = retry_count + 1, last_error = ? WHERE id = ?', [error, id]);
  }

  // === HEARTBEAT QUEUE ===
  enqueueHeartbeat(agentId, data) {
    if (this.useFallback) {
      if (!this.fallbackData.heartbeatsQueue) this.fallbackData.heartbeatsQueue = [];
      if (!this.fallbackData._heartbeatIdCounter) this.fallbackData._heartbeatIdCounter = 0;
      this.fallbackData._heartbeatIdCounter++;
      this.fallbackData.heartbeatsQueue.push({
        id: this.fallbackData._heartbeatIdCounter,
        agentId, data,
        created_at: new Date().toISOString(), synced: false,
      });
      this._saveFallback();
      return;
    }
    this._run(
      'INSERT INTO local_heartbeats_queue (agent_id, heartbeat_json) VALUES (?, ?)',
      [agentId, JSON.stringify(data)]
    );
  }

  getUnsyncedHeartbeats(limit = 10) {
    if (this.useFallback) {
      return (this.fallbackData.heartbeatsQueue || [])
        .filter(h => !h.synced).slice(0, limit)
        .map(h => ({ id: h.id, data: h.data }));
    }
    return this._all(
      'SELECT * FROM local_heartbeats_queue WHERE synced_at IS NULL ORDER BY id LIMIT ?', [limit]
    ).map(r => ({ ...r, data: JSON.parse(r.heartbeat_json) }));
  }

  markHeartbeatsSynced(ids) {
    if (this.useFallback) {
      const idSet = new Set(ids);
      this.fallbackData.heartbeatsQueue = (this.fallbackData.heartbeatsQueue || []).filter(h => !idSet.has(h.id));
      this._saveFallback();
      return;
    }
    const placeholders = ids.map(() => '?').join(',');
    this._run(`UPDATE local_heartbeats_queue SET synced_at = datetime('now') WHERE id IN (${placeholders})`, ids);
  }

  // === SCAN SESSIONS ===
  createScanSession(session) {
    if (this.useFallback) {
      if (!this.fallbackData.scanSessions) this.fallbackData.scanSessions = {};
      this.fallbackData.scanSessions[session.id] = {
        id: session.id, agent_id: session.agent_id, scan_mode: session.scan_mode,
        started_at: session.started_at, subnets: JSON.stringify(session.subnets || []),
        config_version: session.config_version || null, status: 'running', synced: false,
      };
      this._saveFallback();
      return;
    }
    this._run(
      `INSERT INTO local_scan_sessions (id, agent_id, scan_mode, started_at, subnets, config_version, status)
       VALUES (?, ?, ?, ?, ?, ?, 'running')`,
      [session.id, session.agent_id, session.scan_mode, session.started_at, JSON.stringify(session.subnets || []), session.config_version || null]
    );
  }

  updateScanSession(id, updates) {
    if (this.useFallback) {
      if (this.fallbackData.scanSessions?.[id]) {
        Object.assign(this.fallbackData.scanSessions[id], updates);
        this._saveFallback();
      }
      return;
    }
    const fields = [];
    const values = [];
    for (const [key, val] of Object.entries(updates)) {
      fields.push(`${key} = ?`);
      values.push(val);
    }
    values.push(id);
    this._run(`UPDATE local_scan_sessions SET ${fields.join(', ')} WHERE id = ?`, values);
  }

  recoverStuckScanSessions() {
    if (this.useFallback) return;
    try {
      const stuck = this._all("SELECT id FROM local_scan_sessions WHERE status = 'running'");
      if (stuck.length > 0) {
        this._run(
          "UPDATE local_scan_sessions SET status = 'interrupted', error_message = 'Agent crashed during scan', ended_at = datetime('now') WHERE status = 'running'"
        );
        console.log(`[LocalDB] Recovered ${stuck.length} stuck scan sessions`);
      }
    } catch (err) {
      console.error('[LocalDB] Recovery error:', err.message);
    }
  }

  getUnsyncedScanSessions(limit = 10) {
    if (this.useFallback) {
      return Object.values(this.fallbackData.scanSessions || {})
        .filter(s => !s.synced && s.status !== 'running').slice(0, limit);
    }
    return this._all(
      "SELECT * FROM local_scan_sessions WHERE synced_at IS NULL AND status != 'running' ORDER BY started_at LIMIT ?", [limit]
    );
  }

  markScanSessionsSynced(ids) {
    if (this.useFallback) {
      const idSet = new Set(ids);
      for (const [key, s] of Object.entries(this.fallbackData.scanSessions || {})) {
        if (idSet.has(s.id)) delete this.fallbackData.scanSessions[key];
      }
      this._saveFallback();
      return;
    }
    const placeholders = ids.map(() => '?').join(',');
    this._run(`UPDATE local_scan_sessions SET synced_at = datetime('now') WHERE id IN (${placeholders})`, ids);
  }

  // === ALERT COOLDOWNS ===
  isAlertInCooldown(alertKey, cooldownMinutes = 60) {
    if (this.useFallback) return false;
    const row = this._get('SELECT last_fired_at FROM alert_cooldowns WHERE alert_key = ?', [alertKey]);
    if (!row) return false;
    const elapsed = (Date.now() - new Date(row.last_fired_at).getTime()) / 60000;
    return elapsed < cooldownMinutes;
  }

  recordAlertFired(alertKey) {
    if (this.useFallback) return;
    this._run(
      `INSERT INTO alert_cooldowns (alert_key, last_fired_at, count) VALUES (?, datetime('now'), 1)
       ON CONFLICT(alert_key) DO UPDATE SET last_fired_at = datetime('now'), count = count + 1`,
      [alertKey]
    );
  }

  // === PENDING COUNTS ===
  getPendingCount(type) {
    if (this.useFallback) {
      if (type === 'readings') return (this.fallbackData.readingsQueue || []).filter(r => !r.synced).length;
      if (type === 'heartbeats') return (this.fallbackData.heartbeatsQueue || []).filter(h => !h.synced).length;
      if (type === 'sessions') return Object.values(this.fallbackData.scanSessions || {}).filter(s => !s.synced).length;
      return 0;
    }
    try {
      if (type === 'readings') return this._get('SELECT COUNT(*) as c FROM local_readings_queue WHERE synced_at IS NULL').c;
      if (type === 'heartbeats') return this._get('SELECT COUNT(*) as c FROM local_heartbeats_queue WHERE synced_at IS NULL').c;
      if (type === 'sessions') return this._get("SELECT COUNT(*) as c FROM local_scan_sessions WHERE synced_at IS NULL AND status != 'running'").c;
    } catch { /* ignore */ }
    return 0;
  }

  // === DB SIZE ===
  getDbSizeKB() {
    try {
      if (this.useFallback) {
        const stats = fs.statSync(this.fallbackPath);
        return Math.round(stats.size / 1024);
      }
      const stats = fs.statSync(this.dbPath);
      return Math.round(stats.size / 1024);
    } catch { return 0; }
  }

  // === CLEANUP ===
  cleanup() {
    if (this.useFallback) return;
    try {
      this._run("DELETE FROM local_readings_queue WHERE synced_at IS NOT NULL AND synced_at < datetime('now', '-7 days')");
      this._run("DELETE FROM local_heartbeats_queue WHERE synced_at IS NOT NULL AND synced_at < datetime('now', '-7 days')");
      this._run("DELETE FROM local_scan_sessions WHERE synced_at IS NOT NULL AND synced_at < datetime('now', '-30 days')");
      this._run('DELETE FROM local_logs WHERE id NOT IN (SELECT id FROM local_logs ORDER BY id DESC LIMIT 2000)');
      this.purgeDeadDevices(20);
      this._run("DELETE FROM alert_cooldowns WHERE last_fired_at < datetime('now', '-1 day')");
      this._persistToDisk();
      console.log('[LocalDB] Cleanup done');
    } catch (err) {
      console.error('[LocalDB] Cleanup error:', err.message);
    }
  }

  // === LOGS ===
  log(level, module, message, details) {
    if (this.useFallback) return;
    try {
      this._run(
        'INSERT INTO local_logs (level, module, message, details) VALUES (?, ?, ?, ?)',
        [level, module, message, details ? JSON.stringify(details) : null]
      );
    } catch { /* non-critical */ }
  }

  getRecentLogs(limit = 100) {
    if (this.useFallback) return [];
    return this._all('SELECT * FROM local_logs ORDER BY id DESC LIMIT ?', [limit]);
  }

  // === FALLBACK (JSON) ===
  _loadFallback() {
    try {
      if (fs.existsSync(this.fallbackPath)) {
        this.fallbackData = JSON.parse(fs.readFileSync(this.fallbackPath, 'utf8'));
      }
    } catch { this.fallbackData = {}; }
  }

  _saveFallback() {
    try {
      fs.writeFileSync(this.fallbackPath, JSON.stringify(this.fallbackData, null, 2));
    } catch (e) { console.error('[LocalDB] Fallback save error:', e.message); }
  }

  close() {
    if (this._saveTimer) clearInterval(this._saveTimer);
    if (this.db) {
      try {
        this._persistToDisk();
        this.db.close();
      } catch {}
    }
  }
}

module.exports = { LocalDB };
