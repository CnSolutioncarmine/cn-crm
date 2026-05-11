/**
 * Scan Scheduler — Per-category scan scheduling inspired by MPS Monitor
 * 
 * MPS Monitor runs separate scan cycles for each category:
 * - Discovery: find new devices (every 15-60 min)
 * - Meters: page counters (every 60 min)
 * - Supplies: toner/drum levels (every 120 min)  
 * - Errors: panel messages (every 30 min)
 * - Attributes: serial, firmware (every 1440 min / 24h)
 * 
 * Each category tracks its own last_scan_at independently.
 */

const { EventEmitter } = require('events');

const DEFAULT_SCHEDULES = {
  discovery: { interval_minutes: 15, is_active: true },
  meters: { interval_minutes: 60, is_active: true },
  supplies: { interval_minutes: 120, is_active: true },
  errors: { interval_minutes: 30, is_active: true },
  attributes: { interval_minutes: 1440, is_active: true },
};

class ScanScheduler extends EventEmitter {
  constructor(localDb) {
    super();
    this.db = localDb;
    this._schedules = {};
    this._timers = {};
    this._lastScans = {};
    this._running = false;
  }

  /**
   * Initialize with schedules from backend or defaults
   */
  init(remoteSchedules = null) {
    // Start with defaults
    this._schedules = { ...DEFAULT_SCHEDULES };

    // Override with remote schedules if available
    if (remoteSchedules && Array.isArray(remoteSchedules)) {
      for (const s of remoteSchedules) {
        if (s.scan_category && this._schedules[s.scan_category]) {
          this._schedules[s.scan_category] = {
            interval_minutes: s.interval_minutes || DEFAULT_SCHEDULES[s.scan_category]?.interval_minutes || 60,
            is_active: s.is_active !== false,
          };
        }
      }
    }

    // Load last scan times from local DB
    for (const cat of Object.keys(this._schedules)) {
      const lastScan = this.db.getConfig(`last_scan_${cat}`);
      this._lastScans[cat] = lastScan ? new Date(lastScan).getTime() : 0;
    }

    console.log('[ScanScheduler] Initialized with schedules:', 
      Object.entries(this._schedules).map(([k, v]) => `${k}=${v.interval_minutes}min`).join(', '));
  }

  /**
   * Start all category timers
   */
  start() {
    if (this._running) return;
    this._running = true;

    for (const [category, schedule] of Object.entries(this._schedules)) {
      if (!schedule.is_active) continue;

      const intervalMs = schedule.interval_minutes * 60 * 1000;
      
      // Check if this category is due now
      const timeSinceLastScan = Date.now() - (this._lastScans[category] || 0);
      const initialDelay = Math.max(0, intervalMs - timeSinceLastScan);

      // First check after initial delay, then repeat
      this._timers[category] = setTimeout(() => {
        this._emitScanDue(category);
        this._timers[category] = setInterval(() => {
          this._emitScanDue(category);
        }, intervalMs);
      }, Math.min(initialDelay, 30000)); // Cap initial delay at 30s for first run
    }

    console.log('[ScanScheduler] Started');
  }

  /**
   * Stop all timers
   */
  stop() {
    this._running = false;
    for (const timer of Object.values(this._timers)) {
      clearTimeout(timer);
      clearInterval(timer);
    }
    this._timers = {};
  }

  /**
   * Mark a category scan as completed
   */
  markCompleted(category) {
    const now = Date.now();
    this._lastScans[category] = now;
    this.db.setConfig(`last_scan_${category}`, new Date(now).toISOString());
  }

  /**
   * Check which categories are due for scanning
   */
  getDueCategories() {
    const due = [];
    const now = Date.now();
    
    for (const [category, schedule] of Object.entries(this._schedules)) {
      if (!schedule.is_active) continue;
      const lastScan = this._lastScans[category] || 0;
      const intervalMs = schedule.interval_minutes * 60 * 1000;
      if ((now - lastScan) >= intervalMs) {
        due.push(category);
      }
    }
    
    return due;
  }

  /**
   * Update schedules from remote config
   */
  updateSchedules(remoteSchedules) {
    if (!remoteSchedules || !Array.isArray(remoteSchedules)) return;
    
    const wasRunning = this._running;
    if (wasRunning) this.stop();
    
    for (const s of remoteSchedules) {
      if (s.scan_category && this._schedules[s.scan_category]) {
        this._schedules[s.scan_category] = {
          interval_minutes: s.interval_minutes || DEFAULT_SCHEDULES[s.scan_category]?.interval_minutes || 60,
          is_active: s.is_active !== false,
        };
      }
    }
    
    if (wasRunning) this.start();
  }

  _emitScanDue(category) {
    if (!this._running) return;
    this.emit('scan-due', { category });
  }

  /**
   * Get current schedule status
   */
  getStatus() {
    const status = {};
    for (const [category, schedule] of Object.entries(this._schedules)) {
      status[category] = {
        interval_minutes: schedule.interval_minutes,
        is_active: schedule.is_active,
        last_scan_at: this._lastScans[category] ? new Date(this._lastScans[category]).toISOString() : null,
        next_scan_in_minutes: schedule.is_active
          ? Math.max(0, Math.round((schedule.interval_minutes * 60 * 1000 - (Date.now() - (this._lastScans[category] || 0))) / 60000))
          : null,
      };
    }
    return status;
  }
}

module.exports = { ScanScheduler, DEFAULT_SCHEDULES };
