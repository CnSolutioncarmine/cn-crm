/**
 * Discovery Engine — Continuous device discovery loop
 * 
 * Inspired by MPS Monitor's continuous polling approach:
 * - Quick stats loop: every 60s for known devices (counters, toner levels)
 * - Full discovery: every 4-24h (configurable) scans entire subnet
 * - Smart retry: exponential backoff for offline devices
 * 
 * This module decouples discovery logic from the main service,
 * allowing independent tuning of scan frequency vs resource usage.
 */

const { EventEmitter } = require('events');

const DEFAULT_QUICK_INTERVAL_MS = 60 * 1000;     // 60s for known devices
const DEFAULT_FULL_INTERVAL_HOURS = 24;            // 24h for full subnet scan
const MIN_QUICK_INTERVAL_MS = 30 * 1000;           // min 30s
const MAX_QUICK_INTERVAL_MS = 5 * 60 * 1000;       // max 5min
const SEQUENTIAL_DELAY_MS = 200;                    // delay between sequential device scans

class DiscoveryEngine extends EventEmitter {
  constructor(options = {}) {
    super();
    this.quickIntervalMs = options.quickIntervalMs || DEFAULT_QUICK_INTERVAL_MS;
    this.fullIntervalHours = options.fullIntervalHours || DEFAULT_FULL_INTERVAL_HOURS;
    this.maxConcurrent = options.maxConcurrent || 1; // sequential by default (low CPU)
    
    this._quickTimer = null;
    this._fullTimer = null;
    this._isQuickScanning = false;
    this._isFullScanning = false;
    this._lastQuickScan = null;
    this._lastFullScan = null;
    this._stats = {
      quick_scans: 0,
      full_scans: 0,
      total_devices_found: 0,
      total_errors: 0,
      last_quick_duration_ms: 0,
      last_full_duration_ms: 0,
    };
    this._running = false;
  }

  /**
   * Start the continuous discovery loop
   */
  start() {
    if (this._running) return;
    this._running = true;

    // Quick scan loop for known devices
    this._quickTimer = setInterval(() => {
      this.emit('quick-scan-due');
    }, this.quickIntervalMs);

    // Full discovery loop
    const fullMs = this.fullIntervalHours * 60 * 60 * 1000;
    this._fullTimer = setInterval(() => {
      this.emit('full-scan-due');
    }, fullMs);

    // Trigger first quick scan after a short delay
    setTimeout(() => this.emit('quick-scan-due'), 5000);

    this.emit('started', {
      quickIntervalMs: this.quickIntervalMs,
      fullIntervalHours: this.fullIntervalHours,
    });
  }

  /**
   * Stop the discovery loop
   */
  stop() {
    this._running = false;
    if (this._quickTimer) { clearInterval(this._quickTimer); this._quickTimer = null; }
    if (this._fullTimer) { clearInterval(this._fullTimer); this._fullTimer = null; }
    this.emit('stopped');
  }

  /**
   * Execute a quick scan of known devices
   * @param {Function} scanFn - async function(ip) => deviceData | null
   * @param {string[]} ips - list of known IPs to scan
   */
  async runQuickScan(scanFn, ips) {
    if (this._isQuickScanning || !this._running) return null;
    if (!ips || ips.length === 0) return { devices: [], duration_ms: 0 };

    this._isQuickScanning = true;
    const startTime = Date.now();
    const results = [];
    let errors = 0;

    this.emit('quick-scan-start', { total: ips.length });

    try {
      for (let i = 0; i < ips.length; i++) {
        const ip = ips[i];
        try {
          const device = await scanFn(ip);
          if (device) {
            results.push(device);
          }
        } catch (err) {
          errors++;
          this.emit('device-error', { ip, error: err.message });
        }

        // Small delay between scans to avoid CPU spikes
        if (i < ips.length - 1) {
          await new Promise(r => setTimeout(r, SEQUENTIAL_DELAY_MS));
        }

        // Progress
        this.emit('quick-scan-progress', {
          current: i + 1,
          total: ips.length,
          found: results.length,
          ip,
        });
      }
    } finally {
      this._isQuickScanning = false;
    }

    const duration = Date.now() - startTime;
    this._lastQuickScan = new Date().toISOString();
    this._stats.quick_scans++;
    this._stats.total_devices_found += results.length;
    this._stats.total_errors += errors;
    this._stats.last_quick_duration_ms = duration;

    const result = {
      devices: results,
      total_scanned: ips.length,
      errors,
      duration_ms: duration,
    };

    this.emit('quick-scan-complete', result);
    return result;
  }

  /**
   * Update quick scan interval dynamically
   * (e.g., slow down if many devices, speed up if few)
   */
  setQuickInterval(ms) {
    const clamped = Math.max(MIN_QUICK_INTERVAL_MS, Math.min(ms, MAX_QUICK_INTERVAL_MS));
    if (clamped === this.quickIntervalMs) return;
    
    this.quickIntervalMs = clamped;
    if (this._quickTimer && this._running) {
      clearInterval(this._quickTimer);
      this._quickTimer = setInterval(() => this.emit('quick-scan-due'), this.quickIntervalMs);
    }
    this.emit('interval-changed', { quickIntervalMs: this.quickIntervalMs });
  }

  /**
   * Adaptive interval: adjust based on device count
   * Fewer devices → faster polling, more devices → slower polling
   */
  adaptInterval(deviceCount) {
    if (deviceCount <= 5) {
      this.setQuickInterval(30 * 1000);  // 30s for small networks
    } else if (deviceCount <= 20) {
      this.setQuickInterval(60 * 1000);  // 60s for medium
    } else if (deviceCount <= 50) {
      this.setQuickInterval(120 * 1000); // 2min for large
    } else {
      this.setQuickInterval(300 * 1000); // 5min for very large
    }
  }

  getStats() {
    return {
      ...this._stats,
      running: this._running,
      is_quick_scanning: this._isQuickScanning,
      is_full_scanning: this._isFullScanning,
      last_quick_scan: this._lastQuickScan,
      last_full_scan: this._lastFullScan,
      quick_interval_ms: this.quickIntervalMs,
      full_interval_hours: this.fullIntervalHours,
    };
  }
}

module.exports = { DiscoveryEngine };
