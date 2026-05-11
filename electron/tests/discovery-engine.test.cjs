/**
 * Unit tests for DiscoveryEngine
 * Run: node --test electron/tests/discovery-engine.test.cjs
 */
const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const { DiscoveryEngine } = require('../discovery-engine.cjs');

describe('DiscoveryEngine', () => {
  let engine;

  beforeEach(() => {
    engine = new DiscoveryEngine({ quickIntervalMs: 100, fullIntervalHours: 1 });
  });

  afterEach(() => {
    if (engine && engine._running) engine.stop();
  });

  it('should initialize with default stats', () => {
    const stats = engine.getStats();
    assert.strictEqual(stats.running, false);
    assert.strictEqual(stats.quick_scans, 0);
    assert.strictEqual(stats.full_scans, 0);
    assert.strictEqual(stats.is_quick_scanning, false);
  });

  it('should start and emit started event', (t, done) => {
    engine.on('started', (cfg) => {
      assert.strictEqual(cfg.quickIntervalMs, 100);
      assert.strictEqual(cfg.fullIntervalHours, 1);
      assert.strictEqual(engine.getStats().running, true);
      done();
    });
    engine.start();
  });

  it('should stop and emit stopped event', (t, done) => {
    engine.start();
    engine.on('stopped', () => {
      assert.strictEqual(engine.getStats().running, false);
      done();
    });
    engine.stop();
  });

  it('should not start twice', () => {
    engine.start();
    engine.start(); // should be no-op
    assert.strictEqual(engine.getStats().running, true);
  });

  it('should run quick scan successfully', async () => {
    engine.start();
    const mockScanFn = async (ip) => ({ ip, model: 'TestPrinter' });
    const result = await engine.runQuickScan(mockScanFn, ['192.168.1.1', '192.168.1.2']);
    
    assert.strictEqual(result.devices.length, 2);
    assert.strictEqual(result.total_scanned, 2);
    assert.strictEqual(result.errors, 0);
    assert.ok(result.duration_ms >= 0);
    
    const stats = engine.getStats();
    assert.strictEqual(stats.quick_scans, 1);
    assert.strictEqual(stats.total_devices_found, 2);
  });

  it('should handle scan function errors gracefully', async () => {
    engine.start();
    const mockScanFn = async (ip) => {
      if (ip === '192.168.1.2') throw new Error('SNMP timeout');
      return { ip, model: 'TestPrinter' };
    };
    
    const result = await engine.runQuickScan(mockScanFn, ['192.168.1.1', '192.168.1.2']);
    assert.strictEqual(result.devices.length, 1);
    assert.strictEqual(result.errors, 1);
  });

  it('should return empty result for empty IP list', async () => {
    engine.start();
    const result = await engine.runQuickScan(async () => null, []);
    assert.strictEqual(result.devices.length, 0);
    assert.strictEqual(result.duration_ms, 0);
  });

  it('should not run quick scan when stopped', async () => {
    const result = await engine.runQuickScan(async () => ({}), ['192.168.1.1']);
    assert.strictEqual(result, null);
  });

  it('should prevent concurrent quick scans', async () => {
    engine.start();
    const slowScan = async () => {
      await new Promise(r => setTimeout(r, 50));
      return { ip: 'x' };
    };
    
    const [r1, r2] = await Promise.all([
      engine.runQuickScan(slowScan, ['192.168.1.1']),
      engine.runQuickScan(slowScan, ['192.168.1.2']),
    ]);
    
    assert.ok(r1 !== null || r2 !== null);
    assert.ok(r1 === null || r2 === null); // one should be skipped
  });

  it('should adapt interval based on device count', () => {
    engine.start();
    engine.adaptInterval(3);
    assert.strictEqual(engine.quickIntervalMs, 30000);
    
    engine.adaptInterval(10);
    assert.strictEqual(engine.quickIntervalMs, 60000);
    
    engine.adaptInterval(30);
    assert.strictEqual(engine.quickIntervalMs, 120000);
    
    engine.adaptInterval(100);
    assert.strictEqual(engine.quickIntervalMs, 300000);
  });

  it('should clamp interval to min/max', () => {
    engine.start();
    engine.setQuickInterval(1000); // too low
    assert.strictEqual(engine.quickIntervalMs, 30000);
    
    engine.setQuickInterval(10 * 60 * 1000); // too high
    assert.strictEqual(engine.quickIntervalMs, 300000);
  });

  it('should emit quick-scan-due periodically', async () => {
    const fastEngine = new DiscoveryEngine({ quickIntervalMs: 50, fullIntervalHours: 1000 });
    let count = 0;
    await new Promise((resolve) => {
      fastEngine.on('quick-scan-due', () => {
        count++;
        if (count >= 2) {
          fastEngine.stop();
          resolve();
        }
      });
      fastEngine.start();
    });
    assert.ok(count >= 2);
  });
});
