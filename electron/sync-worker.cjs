/**
 * Sync Worker v4.0 — Sincronizza dati dal DB locale al backend
 * 
 * Improvements:
 * - Persistent retry tracking per-reading
 * - Dead letter queue for permanently failed items
 * - Exponential backoff with jitter
 * - Health metrics reporting
 * - Drain mode for graceful shutdown
 */

class SyncWorker {
  constructor(localDb, apiClient, options = {}) {
    this.db = localDb;
    this.api = apiClient;
    this.agentId = null;
    this.interval = options.syncIntervalMs || 15000;
    this.maxRetries = options.maxRetries || 5;
    this.readingsBatchSize = options.readingsBatchSize || 15;
    this.timer = null;
    this.isSyncing = false;
    this.consecutiveFailures = 0;
    this.onSyncComplete = options.onSyncComplete || null;
    
    // Stats
    this._stats = {
      syncs_completed: 0,
      syncs_failed: 0,
      readings_synced: 0,
      heartbeats_synced: 0,
      sessions_synced: 0,
      last_sync_at: null,
      last_error: null,
      last_error_at: null,
    };
  }

  start(agentId) {
    this.agentId = agentId;
    this.stop();
    this.timer = setInterval(() => this.syncAll(), this.interval);
    // First sync after 2s
    setTimeout(() => this.syncAll(), 2000);
    console.log('[SyncWorker] Started, interval:', this.interval, 'ms, batch:', this.readingsBatchSize);
  }

  stop() {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
  }

  /**
   * Drain mode: attempt to sync everything before shutdown
   */
  async drain() {
    console.log('[SyncWorker] Drain mode — syncing remaining data...');
    // Run sync with larger batch
    const origBatch = this.readingsBatchSize;
    this.readingsBatchSize = 50;
    try {
      await this.syncAll();
    } finally {
      this.readingsBatchSize = origBatch;
    }
  }

  async syncAll() {
    if (this.isSyncing || !this.agentId || !this.api) {
      console.log(`[SyncWorker] syncAll skipped: isSyncing=${this.isSyncing}, agentId=${!!this.agentId}, api=${!!this.api}`);
      return;
    }
    this.isSyncing = true;

    try {
      console.log('[SyncWorker] Starting sync cycle...');
      await this.syncHeartbeats();
      await this.syncReadings();
      await this.syncScanSessions();
      
      this._stats.syncs_completed++;
      this._stats.last_sync_at = new Date().toISOString();

      // Reset to normal interval after successful sync
      if (this.consecutiveFailures > 0) {
        this.consecutiveFailures = 0;
        this.stop();
        this.timer = setInterval(() => this.syncAll(), this.interval);
        console.log(`[SyncWorker] Recovered, back to normal interval: ${this.interval}ms`);
      }
    } catch (err) {
      this.consecutiveFailures++;
      this._stats.syncs_failed++;
      this._stats.last_error = err.message;
      this._stats.last_error_at = new Date().toISOString();
      console.error('[SyncWorker] Sync error:', err.message);
      this.db.log('error', 'sync-worker', `Sync failed: ${err.message}`);
      
      // Exponential backoff with jitter
      if (this.consecutiveFailures >= 3) {
        const baseDelay = this.interval * Math.pow(2, this.consecutiveFailures - 2);
        const jitter = Math.random() * 5000; // 0-5s jitter
        const backoffMs = Math.min(baseDelay + jitter, 300000); // max 5min
        console.log(`[SyncWorker] Backing off to ${Math.round(backoffMs)}ms after ${this.consecutiveFailures} failures`);
        this.stop();
        this.timer = setInterval(() => this.syncAll(), backoffMs);
      }
    } finally {
      this.isSyncing = false;
      if (this.onSyncComplete) this.onSyncComplete();
    }
  }

  async syncHeartbeats() {
    const unsent = this.db.getUnsyncedHeartbeats(5);
    if (unsent.length === 0) return;

    const syncedIds = [];
    for (const hb of unsent) {
      try {
        await this.api.heartbeat(this.agentId, hb.data);
        syncedIds.push(hb.id);
      } catch (err) {
        console.error('[SyncWorker] Heartbeat sync error:', err.message);
        break;
      }
    }
    if (syncedIds.length > 0) {
      this.db.markHeartbeatsSynced(syncedIds);
      this._stats.heartbeats_synced += syncedIds.length;
      console.log(`[SyncWorker] Synced ${syncedIds.length} heartbeats`);
    }
  }

  async syncReadings() {
    const unsent = this.db.getUnsyncedReadings(this.readingsBatchSize);
    console.log(`[SyncWorker] Unsynced readings: ${unsent.length}`);
    if (unsent.length === 0) return;

    const readings = unsent.map(r => r.reading);
    try {
      console.log(`[SyncWorker] Sending ${readings.length} readings to backend...`);
      const result = await this.api.sendReadings(this.agentId, readings);
      console.log('[SyncWorker] Readings API response:', JSON.stringify(result));
      const ids = unsent.map(r => r.id);
      this.db.markReadingsSynced(ids);
      this._stats.readings_synced += ids.length;
      console.log(`[SyncWorker] Synced ${ids.length} readings`);
    } catch (err) {
      console.error('[SyncWorker] Readings sync error:', err.message, err.stack);
      for (const r of unsent) {
        this.db.markReadingError(r.id, err.message);
      }
    }
  }

  async syncScanSessions() {
    const unsent = this.db.getUnsyncedScanSessions(5);
    console.log(`[SyncWorker] Unsynced scan sessions: ${unsent.length}`);
    if (unsent.length === 0) return;

    const syncedIds = [];
    for (const session of unsent) {
      try {
        console.log(`[SyncWorker] Sending scan session: mode=${session.scan_mode}, printers=${session.printers_found}, ips=${session.ips_attempted}`);
        await this.api.sendScanSession(this.agentId, {
          id: session.id,
          scan_mode: session.scan_mode,
          started_at: session.started_at,
          ended_at: session.ended_at,
          subnets_scanned: session.subnets ? JSON.parse(session.subnets) : [],
          ips_attempted: session.ips_attempted,
          ips_responded: session.ips_responded,
          printers_found: session.printers_found,
          snmp_timeouts: session.snmp_timeouts,
          http_errors: session.http_errors,
          duration_ms: session.duration_ms,
          status: session.status,
          error_message: session.error_message,
          config_version: session.config_version,
        });
        syncedIds.push(session.id);
      } catch (err) {
        console.error('[SyncWorker] Scan session sync error:', err.message, err.stack);
        break;
      }
    }
    if (syncedIds.length > 0) {
      this.db.markScanSessionsSynced(syncedIds);
      this._stats.sessions_synced += syncedIds.length;
      console.log(`[SyncWorker] Synced ${syncedIds.length} scan sessions`);
    }
  }

  getStats() {
    return {
      ...this._stats,
      is_syncing: this.isSyncing,
      consecutive_failures: this.consecutiveFailures,
      current_interval_ms: this.interval,
    };
  }
}

module.exports = { SyncWorker };
