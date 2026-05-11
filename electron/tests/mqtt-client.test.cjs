/**
 * Unit tests for MQTTClient v2.0
 * Run: node --test electron/tests/mqtt-client.test.cjs
 */
const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const { MQTTClient } = require('../mqtt-client.cjs');

// Mock API client
function createMockApi(opts = {}) {
  return {
    heartbeat: opts.heartbeat || (async () => ({})),
    sendReadings: opts.sendReadings || (async () => ({})),
    sendScanSession: opts.sendScanSession || (async () => ({})),
    getConfig: opts.getConfig || (async () => ({})),
  };
}

describe('MQTTClient v2', () => {
  let client;

  afterEach(() => {
    if (client) client.disconnect();
  });

  it('should initialize with default stats and http mode', () => {
    client = new MQTTClient(createMockApi());
    const stats = client.getStats();
    assert.strictEqual(stats.connected, false);
    assert.strictEqual(stats.messages_published, 0);
    assert.strictEqual(stats.queue_size, 0);
    assert.strictEqual(stats.mode, 'http');
  });

  it('should connect via HTTP fallback by default', async () => {
    client = new MQTTClient(createMockApi());
    const result = await client.connect('test-agent-id');
    assert.strictEqual(result, true);
    assert.strictEqual(client.connected, true);
    assert.strictEqual(client.getStats().mode, 'http');
  });

  it('should configure for real MQTT when broker_url is set', () => {
    client = new MQTTClient(createMockApi());
    client.configure({
      enabled: true,
      broker_url: 'test.hivemq.cloud',
      broker_port: 8883,
      use_tls: true,
    });
    assert.strictEqual(client._useRealMqtt, true);
    assert.strictEqual(client._brokerConfig.broker_url, 'test.hivemq.cloud');
  });

  it('should stay in HTTP mode when no broker_url', () => {
    client = new MQTTClient(createMockApi());
    client.configure({ enabled: true, broker_url: '' });
    assert.strictEqual(client._useRealMqtt, false);
  });

  it('should stay in HTTP mode when disabled', () => {
    client = new MQTTClient(createMockApi());
    client.configure({ enabled: false, broker_url: 'test.hivemq.cloud' });
    assert.strictEqual(client._useRealMqtt, false);
  });

  it('should handle connection failure', async () => {
    const failApi = createMockApi({
      heartbeat: async () => { throw new Error('ECONNREFUSED'); },
    });
    client = new MQTTClient(failApi, { maxReconnectAttempts: 0 });
    const result = await client.connect('test-agent-id');
    assert.strictEqual(result, false);
  });

  it('should disconnect cleanly', async () => {
    client = new MQTTClient(createMockApi());
    await client.connect('test-agent-id');
    
    let disconnected = false;
    client.on('disconnected', () => { disconnected = true; });
    client.disconnect();
    
    assert.strictEqual(client.connected, false);
    assert.strictEqual(disconnected, true);
  });

  it('should register and track command handlers', () => {
    client = new MQTTClient(createMockApi());
    client.onCommand('scan-now', async () => {});
    assert.ok(client._commandHandlers.has('scan-now'));
  });

  it('should buffer messages when offline', async () => {
    client = new MQTTClient(createMockApi());
    const result = await client.publishReadings([{ ip: '192.168.1.1' }]);
    assert.strictEqual(result, false);
    assert.strictEqual(client._messageQueue.length, 1);
  });

  it('should respect max queue size', async () => {
    client = new MQTTClient(createMockApi(), { maxQueueSize: 3 });
    for (let i = 0; i < 5; i++) {
      await client.publishReadings([{ ip: `192.168.1.${i}` }]);
    }
    assert.strictEqual(client._messageQueue.length, 3);
  });

  it('should publish readings when connected via HTTP', async () => {
    let sentData = null;
    const api = createMockApi({
      sendReadings: async (id, readings) => { sentData = { id, readings }; },
    });
    
    client = new MQTTClient(api);
    await client.connect('test-agent');
    const result = await client.publishReadings([{ ip: '192.168.1.1' }]);
    
    assert.strictEqual(result, true);
    assert.ok(sentData);
    assert.strictEqual(sentData.id, 'test-agent');
    assert.strictEqual(client.getStats().messages_published, 1);
  });

  it('should track stats correctly', async () => {
    client = new MQTTClient(createMockApi());
    await client.connect('test-agent');
    
    await client.publishReadings([{ ip: '1' }]);
    await client.publishAlerts([{ type: 'toner_low' }]);
    
    const stats = client.getStats();
    assert.strictEqual(stats.connected, true);
    assert.strictEqual(stats.agent_id, 'test-agent');
    assert.ok(stats.messages_published >= 1);
    assert.strictEqual(stats.mode, 'http');
  });

  it('should fall back to HTTP when mqtt package not available', async () => {
    client = new MQTTClient(createMockApi());
    client.configure({
      enabled: true,
      broker_url: 'test.hivemq.cloud',
      broker_port: 8883,
    });
    // mqtt package isn't installed in test env → should fallback
    const result = await client.connect('test-agent');
    assert.strictEqual(result, true);
    assert.strictEqual(client.getStats().mode, 'http');
  });
});
