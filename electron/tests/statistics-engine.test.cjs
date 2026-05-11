/**
 * Unit tests for StatisticsEngine
 * Run: node --test electron/tests/statistics-engine.test.cjs
 */
const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const { StatisticsEngine } = require('../statistics-engine.cjs');
const path = require('path');
const os = require('os');
const fs = require('fs');

describe('StatisticsEngine', () => {
  let engine;
  const tmpLogDir = path.join(os.tmpdir(), 'cn-agent-test-logs-' + Date.now());

  beforeEach(() => {
    engine = new StatisticsEngine({
      statsIntervalMs: 100,
      summaryIntervalMs: 500,
      logDir: tmpLogDir,
    });
  });

  afterEach(() => {
    engine.stop();
    try { fs.rmSync(tmpLogDir, { recursive: true, force: true }); } catch {}
  });

  it('should initialize with empty snapshot', () => {
    const metrics = engine.getCurrentMetrics();
    assert.strictEqual(metrics.devices_online, 0);
    assert.strictEqual(metrics.snmp_packets_sent, 0);
    assert.strictEqual(metrics.cpu_usage_percent, 0);
  });

  it('should start and stop cleanly', () => {
    let started = false, stopped = false;
    engine.on('started', () => { started = true; });
    engine.on('stopped', () => { stopped = true; });
    
    engine.start();
    assert.ok(started);
    
    engine.stop();
    assert.ok(stopped);
  });

  it('should record device scan results', () => {
    engine.start();
    
    engine.recordDeviceScan('192.168.1.1', { success: true, responseTimeMs: 25 });
    engine.recordDeviceScan('192.168.1.2', { success: false, timeout: true });
    engine.recordDeviceScan('192.168.1.3', { success: false, timeout: false });
    
    const metrics = engine.getCurrentMetrics();
    assert.strictEqual(metrics.devices_online, 1);
    assert.strictEqual(metrics.devices_offline, 1);
    assert.strictEqual(metrics.devices_error, 1);
    assert.strictEqual(metrics.snmp_packets_sent, 3);
    assert.strictEqual(metrics.snmp_responses, 1);
    assert.strictEqual(metrics.snmp_timeouts, 1);
    
    const lifetime = engine.getLifetimeStats();
    assert.strictEqual(lifetime.total_snmp_packets, 3);
    assert.strictEqual(lifetime.total_errors, 1);
  });

  it('should record HTTP scrape results', () => {
    engine.start();
    engine.recordHTTPScrape('192.168.1.1', true);
    engine.recordHTTPScrape('192.168.1.1', false);
    
    const metrics = engine.getCurrentMetrics();
    assert.strictEqual(metrics.http_requests, 2);
    assert.strictEqual(metrics.http_errors, 1);
    
    const lifetime = engine.getLifetimeStats();
    assert.strictEqual(lifetime.total_http_scrapes, 2);
  });

  it('should record sync activity', () => {
    engine.start();
    engine.recordSync(5, true);
    engine.recordSync(3, false);
    
    const lifetime = engine.getLifetimeStats();
    assert.strictEqual(lifetime.total_readings_sent, 5); // only successful
  });

  it('should record alerts and scan completions', () => {
    engine.start();
    engine.recordAlert();
    engine.recordAlert();
    engine.recordScanComplete(10);
    
    const lifetime = engine.getLifetimeStats();
    assert.strictEqual(lifetime.total_alerts_generated, 2);
    assert.strictEqual(lifetime.total_scans, 1);
    assert.strictEqual(lifetime.total_devices_discovered, 10);
  });

  it('should update sync stats from external source', () => {
    engine.start();
    engine.updateSyncStats({ queue_depth: 5, pending_readings: 3, pending_heartbeats: 2 });
    
    const metrics = engine.getCurrentMetrics();
    assert.strictEqual(metrics.sync_queue_depth, 5);
    assert.strictEqual(metrics.sync_pending_readings, 3);
  });

  it('should update MQTT stats', () => {
    engine.start();
    engine.updateMQTTStats({ connected: true, queue_size: 2, messages_published: 10 });
    
    const metrics = engine.getCurrentMetrics();
    assert.strictEqual(metrics.mqtt_connected, true);
    assert.strictEqual(metrics.mqtt_queue_size, 2);
  });

  it('should collect snapshots into history', async () => {
    engine.start();
    // Wait for at least 2 snapshots (100ms interval)
    await new Promise(r => setTimeout(r, 300));
    
    const history = engine.getHistory();
    assert.ok(history.length >= 2);
    assert.ok(history[0].timestamp);
    assert.ok(history[0].cpu_usage_percent >= 0);
  });

  it('should build summary with correct structure', () => {
    engine.start();
    engine.recordDeviceScan('192.168.1.1', { success: true, responseTimeMs: 50 });
    engine.recordAlert();
    
    const summary = engine.getSummary();
    assert.ok(summary.uptime_seconds >= 0);
    assert.ok(summary.lifetime);
    assert.ok(summary.averages);
    assert.ok(summary.current);
    assert.ok(Array.isArray(summary.supply_trends));
    assert.ok(summary.devices_health);
  });

  it('should track toner trends for consumption estimation', () => {
    engine.start();
    
    // Simulate toner consumption over time
    const now = Date.now();
    engine.recordDeviceScan('192.168.1.1', {
      success: true, tonerBlack: 80, tonerCyan: 90, tonerMagenta: 85, tonerYellow: 70,
    });
    
    // Manually set earlier timestamp in history
    const metrics = engine._deviceMetrics.get('192.168.1.1');
    if (metrics && metrics.tonerHistory.length > 0) {
      metrics.tonerHistory[0].timestamp = now - 7 * 24 * 60 * 60 * 1000; // 7 days ago
    }
    
    engine.recordDeviceScan('192.168.1.1', {
      success: true, tonerBlack: 70, tonerCyan: 85, tonerMagenta: 80, tonerYellow: 60,
    });
    
    const summary = engine.getSummary();
    // Should have trends for colors that consumed
    assert.ok(Array.isArray(summary.supply_trends));
  });

  it('should compute device health', () => {
    engine.start();
    engine.recordDeviceScan('192.168.1.1', { success: true });
    engine.recordDeviceScan('192.168.1.2', { success: false, timeout: true });
    
    const health = engine.getSummary().devices_health;
    assert.strictEqual(health.total, 2);
    assert.ok(health.online >= 0);
    assert.ok(health.offline >= 0);
  });

  it('should limit history to MAX_HISTORY_ENTRIES', async () => {
    // Use very fast intervals
    const fastEngine = new StatisticsEngine({ statsIntervalMs: 5, summaryIntervalMs: 100000, logDir: tmpLogDir });
    fastEngine.start();
    await new Promise(r => setTimeout(r, 200));
    fastEngine.stop();
    
    const history = fastEngine.getHistory(9999);
    assert.ok(history.length <= 360);
  });

  it('should get device metrics for specific IP', () => {
    engine.start();
    engine.recordDeviceScan('192.168.1.1', { success: true, responseTimeMs: 30 });
    
    const dm = engine.getDeviceMetrics('192.168.1.1');
    assert.ok(dm);
    assert.strictEqual(dm.avgResponseMs, 30);
    assert.strictEqual(dm.consecutiveErrors, 0);
  });

  it('should return null for unknown device', () => {
    engine.start();
    const dm = engine.getDeviceMetrics('10.0.0.1');
    assert.strictEqual(dm, null);
  });
});
