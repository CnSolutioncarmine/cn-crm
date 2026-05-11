/**
 * Statistics Engine v1.0 — MPS Monitor-style telemetry logging
 * 
 * Inspired by MPS Monitor's 10-second statistics cycle:
 * - Continuous telemetry collection
 * - Rolling averages and trend detection
 * - Periodic summary logging
 * - Export-ready metrics for dashboard
 * 
 * Metrics tracked:
 * - Device health (online/offline/error counts)
 * - Network performance (SNMP response times, timeouts)
 * - Sync performance (queue depth, latency)
 * - System resources (CPU, memory, disk)
 * - Supply trends (toner consumption rates)
 */

const os = require('os');
const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');

const DEFAULT_STATS_INTERVAL_MS = 10 * 1000;  // 10s like MPS Monitor
const DEFAULT_SUMMARY_INTERVAL_MS = 5 * 60 * 1000; // 5min summary
const MAX_HISTORY_ENTRIES = 360; // 1 hour of 10s snapshots

class StatisticsEngine extends EventEmitter {
  constructor(options = {}) {
    super();
    this.statsIntervalMs = options.statsIntervalMs || DEFAULT_STATS_INTERVAL_MS;
    this.summaryIntervalMs = options.summaryIntervalMs || DEFAULT_SUMMARY_INTERVAL_MS;
    this.logDir = options.logDir || path.join(__dirname, 'logs');

    this._statsTimer = null;
    this._summaryTimer = null;
    this._running = false;
    this._startedAt = null;

    // Current snapshot
    this._current = this._emptySnapshot();

    // Rolling history for trend detection
    this._history = [];

    // Accumulative counters (never reset)
    this._lifetime = {
      total_scans: 0,
      total_devices_discovered: 0,
      total_readings_sent: 0,
      total_alerts_generated: 0,
      total_errors: 0,
      total_snmp_packets: 0,
      total_http_scrapes: 0,
      total_bytes_synced: 0,
      started_at: null,
    };

    // Per-device tracking
    this._deviceMetrics = new Map(); // ip -> { lastSeen, responseTimeMs, consecutiveErrors, tonerTrend }
  }

  _emptySnapshot() {
    return {
      timestamp: null,
      // Device counts
      devices_online: 0,
      devices_offline: 0,
      devices_error: 0,
      devices_total: 0,
      // Network
      snmp_packets_sent: 0,
      snmp_responses: 0,
      snmp_timeouts: 0,
      snmp_avg_response_ms: 0,
      http_requests: 0,
      http_errors: 0,
      // Sync
      sync_queue_depth: 0,
      sync_pending_readings: 0,
      sync_pending_heartbeats: 0,
      sync_last_success_ago_ms: 0,
      // System
      cpu_usage_percent: 0,
      memory_rss_mb: 0,
      memory_heap_mb: 0,
      memory_heap_percent: 0,
      // MQTT
      mqtt_connected: false,
      mqtt_queue_size: 0,
      mqtt_messages_sent: 0,
      // Discovery
      discovery_running: false,
      discovery_last_quick_ms: 0,
      discovery_last_full_ms: 0,
    };
  }

  /**
   * Start the statistics collection loop
   */
  start() {
    if (this._running) return;
    this._running = true;
    this._startedAt = Date.now();
    this._lifetime.started_at = new Date().toISOString();

    // Ensure log dir exists
    try {
      if (!fs.existsSync(this.logDir)) fs.mkdirSync(this.logDir, { recursive: true });
    } catch { /* ok */ }

    // Stats collection every 10s
    this._statsTimer = setInterval(() => this._collectSnapshot(), this.statsIntervalMs);

    // Summary log every 5min
    this._summaryTimer = setInterval(() => this._writeSummary(), this.summaryIntervalMs);

    // First collection after 2s
    setTimeout(() => this._collectSnapshot(), 2000);

    this.emit('started');
  }

  /**
   * Stop statistics collection
   */
  stop() {
    this._running = false;
    if (this._statsTimer) { clearInterval(this._statsTimer); this._statsTimer = null; }
    if (this._summaryTimer) { clearInterval(this._summaryTimer); this._summaryTimer = null; }
    
    // Write final summary
    this._writeSummary();
    this.emit('stopped');
  }

  // ==================== DATA FEEDING ====================

  /**
   * Record a device scan result
   */
  recordDeviceScan(ip, result) {
    this._current.snmp_packets_sent++;
    this._lifetime.total_snmp_packets++;

    let metrics = this._deviceMetrics.get(ip);
    if (!metrics) {
      metrics = { lastSeen: null, responseTimeMs: [], consecutiveErrors: 0, tonerHistory: [] };
      this._deviceMetrics.set(ip, metrics);
    }

    if (result.success) {
      this._current.snmp_responses++;
      this._current.devices_online++;
      metrics.lastSeen = Date.now();
      metrics.consecutiveErrors = 0;
      if (result.responseTimeMs) {
        metrics.responseTimeMs.push(result.responseTimeMs);
        if (metrics.responseTimeMs.length > 60) metrics.responseTimeMs.shift();
      }

      // Track toner levels for trend analysis
      if (result.tonerBlack != null) {
        metrics.tonerHistory.push({
          timestamp: Date.now(),
          black: result.tonerBlack,
          cyan: result.tonerCyan,
          magenta: result.tonerMagenta,
          yellow: result.tonerYellow,
        });
        if (metrics.tonerHistory.length > 288) metrics.tonerHistory.shift(); // 24h at 5min intervals
      }
    } else if (result.timeout) {
      this._current.snmp_timeouts++;
      this._current.devices_offline++;
      metrics.consecutiveErrors++;
    } else {
      this._current.devices_error++;
      this._lifetime.total_errors++;
      metrics.consecutiveErrors++;
    }
  }

  /**
   * Record an HTTP scrape attempt
   */
  recordHTTPScrape(ip, success) {
    this._current.http_requests++;
    this._lifetime.total_http_scrapes++;
    if (!success) {
      this._current.http_errors++;
    }
  }

  /**
   * Record sync activity
   */
  recordSync(readingsSent, success) {
    if (success) {
      this._lifetime.total_readings_sent += readingsSent;
    }
  }

  /**
   * Record an alert
   */
  recordAlert() {
    this._lifetime.total_alerts_generated++;
  }

  /**
   * Record scan completion
   */
  recordScanComplete(devicesFound) {
    this._lifetime.total_scans++;
    this._lifetime.total_devices_discovered += devicesFound;
  }

  /**
   * Update sync queue info (called by external modules)
   */
  updateSyncStats(stats) {
    this._current.sync_queue_depth = stats.queue_depth || 0;
    this._current.sync_pending_readings = stats.pending_readings || 0;
    this._current.sync_pending_heartbeats = stats.pending_heartbeats || 0;
  }

  /**
   * Update MQTT stats
   */
  updateMQTTStats(stats) {
    this._current.mqtt_connected = stats.connected || false;
    this._current.mqtt_queue_size = stats.queue_size || 0;
    this._current.mqtt_messages_sent = stats.messages_published || 0;
  }

  /**
   * Update discovery stats
   */
  updateDiscoveryStats(stats) {
    this._current.discovery_running = stats.running || false;
    this._current.discovery_last_quick_ms = stats.last_quick_duration_ms || 0;
    this._current.discovery_last_full_ms = stats.last_full_duration_ms || 0;
  }

  // ==================== COLLECTION ====================

  _collectSnapshot() {
    const mem = process.memoryUsage();
    const cpus = os.cpus();
    
    // Calculate CPU usage (simple average of all cores)
    let cpuIdle = 0, cpuTotal = 0;
    for (const cpu of cpus) {
      for (const type in cpu.times) {
        cpuTotal += cpu.times[type];
      }
      cpuIdle += cpu.times.idle;
    }
    const cpuPercent = cpuTotal > 0 ? Math.round((1 - cpuIdle / cpuTotal) * 100) : 0;

    // Update system metrics in current snapshot
    this._current.timestamp = new Date().toISOString();
    this._current.cpu_usage_percent = cpuPercent;
    this._current.memory_rss_mb = Math.round(mem.rss / 1024 / 1024);
    this._current.memory_heap_mb = Math.round(mem.heapUsed / 1024 / 1024);
    this._current.memory_heap_percent = mem.heapTotal > 0 ? Math.round((mem.heapUsed / mem.heapTotal) * 100) : 0;

    // Calculate SNMP avg response time
    let totalResponseTime = 0, responseCount = 0;
    for (const [, metrics] of this._deviceMetrics) {
      if (metrics.responseTimeMs.length > 0) {
        const avg = metrics.responseTimeMs.reduce((a, b) => a + b, 0) / metrics.responseTimeMs.length;
        totalResponseTime += avg;
        responseCount++;
      }
    }
    this._current.snmp_avg_response_ms = responseCount > 0 ? Math.round(totalResponseTime / responseCount) : 0;
    this._current.devices_total = this._deviceMetrics.size;

    // Save snapshot to history
    const snapshot = { ...this._current };
    this._history.push(snapshot);
    if (this._history.length > MAX_HISTORY_ENTRIES) {
      this._history.shift();
    }

    this.emit('snapshot', snapshot);

    // Reset per-interval counters
    this._current.snmp_packets_sent = 0;
    this._current.snmp_responses = 0;
    this._current.snmp_timeouts = 0;
    this._current.http_requests = 0;
    this._current.http_errors = 0;
    this._current.devices_online = 0;
    this._current.devices_offline = 0;
    this._current.devices_error = 0;
  }

  // ==================== REPORTING ====================

  _writeSummary() {
    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
    const logFile = path.join(this.logDir, `Statistics${dateStr}.log`);

    const summary = this._buildSummary();
    const line = `[${now.toISOString()}] ${JSON.stringify(summary)}\n`;

    try {
      fs.appendFileSync(logFile, line);
    } catch { /* ok */ }

    this.emit('summary', summary);
  }

  _buildSummary() {
    const uptimeMs = this._startedAt ? Date.now() - this._startedAt : 0;
    
    // Compute trends from history
    const recent = this._history.slice(-30); // last 5 min of 10s snapshots
    const avgMemory = recent.length > 0 
      ? Math.round(recent.reduce((s, h) => s + h.memory_rss_mb, 0) / recent.length)
      : 0;
    const avgCPU = recent.length > 0
      ? Math.round(recent.reduce((s, h) => s + h.cpu_usage_percent, 0) / recent.length)
      : 0;

    // Supply trends
    const supplyTrends = this._computeSupplyTrends();

    return {
      uptime_seconds: Math.floor(uptimeMs / 1000),
      uptime_human: this._formatDuration(uptimeMs),
      lifetime: { ...this._lifetime },
      averages: {
        memory_rss_mb: avgMemory,
        cpu_percent: avgCPU,
        snmp_response_ms: this._current.snmp_avg_response_ms,
      },
      current: {
        devices_total: this._deviceMetrics.size,
        mqtt_connected: this._current.mqtt_connected,
        mqtt_queue: this._current.mqtt_queue_size,
        discovery_running: this._current.discovery_running,
        sync_pending: this._current.sync_pending_readings,
      },
      supply_trends: supplyTrends,
      devices_health: this._computeDeviceHealth(),
    };
  }

  /**
   * Compute toner consumption trends (days remaining estimate)
   */
  _computeSupplyTrends() {
    const trends = [];
    for (const [ip, metrics] of this._deviceMetrics) {
      if (metrics.tonerHistory.length < 2) continue;

      const first = metrics.tonerHistory[0];
      const last = metrics.tonerHistory[metrics.tonerHistory.length - 1];
      const timeDiffMs = last.timestamp - first.timestamp;
      if (timeDiffMs < 60000) continue; // need at least 1 min of data

      const timeDiffDays = timeDiffMs / (1000 * 60 * 60 * 24);
      
      for (const color of ['black', 'cyan', 'magenta', 'yellow']) {
        if (first[color] == null || last[color] == null) continue;
        const consumed = first[color] - last[color];
        if (consumed <= 0) continue; // no consumption or refilled

        const ratePerDay = consumed / timeDiffDays;
        const remaining = last[color];
        const daysRemaining = ratePerDay > 0 ? Math.round(remaining / ratePerDay) : null;

        if (daysRemaining !== null && daysRemaining < 90) {
          trends.push({
            ip,
            color,
            current_level: remaining,
            consumption_rate_per_day: Math.round(ratePerDay * 100) / 100,
            estimated_days_remaining: daysRemaining,
          });
        }
      }
    }
    return trends.sort((a, b) => (a.estimated_days_remaining || 999) - (b.estimated_days_remaining || 999));
  }

  /**
   * Compute device health overview
   */
  _computeDeviceHealth() {
    let online = 0, offline = 0, error = 0;
    const now = Date.now();

    for (const [, metrics] of this._deviceMetrics) {
      if (!metrics.lastSeen) {
        offline++;
      } else if (now - metrics.lastSeen > 10 * 60 * 1000) {
        offline++; // not seen in 10 minutes
      } else if (metrics.consecutiveErrors > 3) {
        error++;
      } else {
        online++;
      }
    }

    return { online, offline, error, total: this._deviceMetrics.size };
  }

  _formatDuration(ms) {
    const s = Math.floor(ms / 1000);
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    if (d > 0) return `${d}d ${h}h ${m}m`;
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m`;
  }

  // ==================== PUBLIC API ====================

  /**
   * Get current real-time metrics
   */
  getCurrentMetrics() {
    return { ...this._current };
  }

  /**
   * Get historical snapshots
   */
  getHistory(limit = 60) {
    return this._history.slice(-limit);
  }

  /**
   * Get full summary report
   */
  getSummary() {
    return this._buildSummary();
  }

  /**
   * Get lifetime stats
   */
  getLifetimeStats() {
    return { ...this._lifetime };
  }

  /**
   * Get per-device metrics
   */
  getDeviceMetrics(ip) {
    if (ip) {
      const m = this._deviceMetrics.get(ip);
      return m ? { ...m, avgResponseMs: m.responseTimeMs.length > 0 ? Math.round(m.responseTimeMs.reduce((a, b) => a + b, 0) / m.responseTimeMs.length) : null } : null;
    }
    const result = {};
    for (const [deviceIp, m] of this._deviceMetrics) {
      result[deviceIp] = {
        lastSeen: m.lastSeen ? new Date(m.lastSeen).toISOString() : null,
        avgResponseMs: m.responseTimeMs.length > 0 ? Math.round(m.responseTimeMs.reduce((a, b) => a + b, 0) / m.responseTimeMs.length) : null,
        consecutiveErrors: m.consecutiveErrors,
        tonerDataPoints: m.tonerHistory.length,
      };
    }
    return result;
  }
}

module.exports = { StatisticsEngine };
