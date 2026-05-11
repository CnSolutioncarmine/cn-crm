/**
 * MQTT Client v2.0 — Real MQTT Protocol + HTTP Fallback
 * 
 * Supports two modes:
 * 1. REAL MQTT: Connects to external broker (HiveMQ Cloud, Mosquitto, EMQX)
 *    via the `mqtt` npm package with TLS support.
 * 2. HTTP FALLBACK: Uses Supabase API polling (original behavior).
 *
 * The mode is selected automatically based on agent config:
 *   config.mqtt.broker_url → real MQTT
 *   empty broker_url       → HTTP fallback
 *
 * Topics structure (real MQTT):
 *   cn-agent/{agentId}/readings       → publish device readings
 *   cn-agent/{agentId}/heartbeat      → publish heartbeats
 *   cn-agent/{agentId}/alerts         → publish alerts
 *   cn-agent/{agentId}/scan-session   → publish scan results
 *   cn-agent/{agentId}/device-status  → publish device status
 *   cn-agent/{agentId}/commands       → subscribe for remote commands
 *   cn-agent/{agentId}/config         → subscribe for config updates
 */

const { EventEmitter } = require('events');

const RECONNECT_BASE_MS = 5000;
const RECONNECT_MAX_MS = 300000; // 5 min
const HEARTBEAT_INTERVAL_MS = 60000; // 1 min
const COMMAND_POLL_INTERVAL_MS = 10000; // 10s

class MQTTClient extends EventEmitter {
  constructor(apiClient, options = {}) {
    super();
    this.api = apiClient;
    this.agentId = null;
    this.connected = false;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = options.maxReconnectAttempts || 50;

    // MQTT broker config (set via configure())
    this._brokerConfig = null;
    this._mqttClient = null; // real mqtt.Client instance
    this._useRealMqtt = false;

    // Timers
    this._heartbeatTimer = null;
    this._commandPollTimer = null;
    this._reconnectTimer = null;

    // Message queue for offline buffering
    this._messageQueue = [];
    this._maxQueueSize = options.maxQueueSize || 100;

    // Stats
    this._stats = {
      messages_published: 0,
      messages_received: 0,
      commands_processed: 0,
      reconnections: 0,
      last_publish_at: null,
      last_command_at: null,
      queue_size: 0,
      mode: 'http', // 'mqtt' | 'http'
    };

    // Command handlers
    this._commandHandlers = new Map();
  }

  /**
   * Configure the broker. Call before connect().
   * @param {object} mqttConfig - from agent_instances.config.mqtt
   */
  configure(mqttConfig) {
    if (!mqttConfig || !mqttConfig.enabled) {
      this._brokerConfig = null;
      this._useRealMqtt = false;
      return;
    }

    if (mqttConfig.broker_url) {
      this._brokerConfig = {
        broker_url: mqttConfig.broker_url,
        broker_port: mqttConfig.broker_port || 8883,
        username: mqttConfig.username || '',
        password: mqttConfig.password || '',
        use_tls: mqttConfig.use_tls !== false,
        qos: mqttConfig.qos ?? 1,
        keep_alive: mqttConfig.keep_alive_seconds ?? 60,
      };
      this._useRealMqtt = true;
      console.log(`[MQTT] Configured for real broker: ${this._brokerConfig.broker_url}:${this._brokerConfig.broker_port}`);
    } else {
      this._brokerConfig = null;
      this._useRealMqtt = false;
      console.log('[MQTT] No broker URL — using HTTP fallback');
    }
  }

  /**
   * Connect to the backend (real MQTT or HTTP fallback)
   */
  async connect(agentId) {
    this.agentId = agentId;

    if (this._useRealMqtt) {
      return this._connectRealMqtt(agentId);
    } else {
      return this._connectHttpFallback(agentId);
    }
  }

  // ==================== REAL MQTT ====================

  async _connectRealMqtt(agentId) {
    let mqtt;
    try {
      mqtt = require('mqtt');
    } catch (e) {
      console.error('[MQTT] mqtt package not installed. Run: npm install mqtt');
      console.log('[MQTT] Falling back to HTTP mode');
      this._useRealMqtt = false;
      return this._connectHttpFallback(agentId);
    }

    const cfg = this._brokerConfig;
    const protocol = cfg.use_tls ? 'mqtts' : 'mqtt';
    const brokerUrl = `${protocol}://${cfg.broker_url}:${cfg.broker_port}`;

    console.log(`[MQTT] Connecting to ${brokerUrl}...`);

    return new Promise((resolve) => {
      try {
        this._mqttClient = mqtt.connect(brokerUrl, {
          clientId: `cn-agent-${agentId}-${Date.now()}`,
          username: cfg.username || undefined,
          password: cfg.password || undefined,
          keepalive: cfg.keep_alive,
          clean: true,
          reconnectPeriod: 0, // We handle reconnect ourselves
          connectTimeout: 15000,
          rejectUnauthorized: cfg.use_tls, // Verify TLS cert
        });

        const connectTimeout = setTimeout(() => {
          console.error('[MQTT] Connection timeout (15s)');
          if (this._mqttClient) {
            this._mqttClient.end(true);
            this._mqttClient = null;
          }
          this._scheduleReconnect();
          resolve(false);
        }, 16000);

        this._mqttClient.on('connect', () => {
          clearTimeout(connectTimeout);
          this.connected = true;
          this.reconnectAttempts = 0;
          this._stats.mode = 'mqtt';

          console.log(`[MQTT] ✓ Connected to ${brokerUrl}`);

          // Subscribe to command and config topics
          const commandTopic = `cn-agent/${agentId}/commands`;
          const configTopic = `cn-agent/${agentId}/config`;
          this._mqttClient.subscribe([commandTopic, configTopic], { qos: cfg.qos }, (err) => {
            if (err) {
              console.error(`[MQTT] Subscribe error: ${err.message}`);
            } else {
              console.log(`[MQTT] Subscribed to: ${commandTopic}, ${configTopic}`);
            }
          });

          // Start heartbeat (also via MQTT + HTTP for dashboard)
          this._heartbeatTimer = setInterval(() => this._publishHeartbeat(), HEARTBEAT_INTERVAL_MS);

          // Flush queued messages
          this._flushQueue();

          this.emit('connected', { agentId, mode: 'mqtt', broker: brokerUrl });
          resolve(true);
        });

        this._mqttClient.on('message', (topic, message) => {
          this._handleMqttMessage(topic, message);
        });

        this._mqttClient.on('error', (err) => {
          console.error(`[MQTT] Broker error: ${err.message}`);
          this.emit('error', err);
        });

        this._mqttClient.on('close', () => {
          if (this.connected) {
            console.warn('[MQTT] Connection closed unexpectedly');
            this.connected = false;
            this.emit('disconnected', { reason: 'broker_closed' });
            this._scheduleReconnect();
          }
        });

        this._mqttClient.on('offline', () => {
          console.warn('[MQTT] Client went offline');
          this.connected = false;
        });

      } catch (err) {
        console.error(`[MQTT] Connection setup error: ${err.message}`);
        this._scheduleReconnect();
        resolve(false);
      }
    });
  }

  _handleMqttMessage(topic, message) {
    try {
      const payload = JSON.parse(message.toString());
      this._stats.messages_received++;

      const topicParts = topic.split('/');
      const channel = topicParts[topicParts.length - 1]; // 'commands' or 'config'

      if (channel === 'commands' && payload.type) {
        console.log(`[MQTT] Command received via broker: ${payload.type}`);
        this._processCommand(payload);
      } else if (channel === 'config') {
        console.log('[MQTT] Config update received via broker');
        this.emit('config-update', payload);
      }
    } catch (err) {
      console.error(`[MQTT] Failed to parse message on ${topic}: ${err.message}`);
    }
  }

  // ==================== HTTP FALLBACK ====================

  async _connectHttpFallback(agentId) {
    try {
      // Direct heartbeat call (not wrapped in _publishHeartbeat which swallows errors)
      await this.api.heartbeat(agentId, { mqtt_connected: false, mqtt_mode: 'http' });
      this.connected = true;
      this.reconnectAttempts = 0;
      this._stats.mode = 'http';

      this._heartbeatTimer = setInterval(() => this._publishHeartbeat(), HEARTBEAT_INTERVAL_MS);
      this._commandPollTimer = setInterval(() => this._pollCommands(), COMMAND_POLL_INTERVAL_MS);

      await this._flushQueue();

      this.emit('connected', { agentId, mode: 'http' });
      console.log(`[MQTT] Connected via HTTP fallback for agent ${agentId}`);
      return true;
    } catch (err) {
      console.error(`[MQTT] HTTP fallback connection failed: ${err.message}`);
      this._scheduleReconnect();
      return false;
    }
  }

  // ==================== PUBLIC API ====================

  disconnect() {
    this.connected = false;

    if (this._mqttClient) {
      try { this._mqttClient.end(true); } catch (_) {}
      this._mqttClient = null;
    }

    if (this._heartbeatTimer) { clearInterval(this._heartbeatTimer); this._heartbeatTimer = null; }
    if (this._commandPollTimer) { clearInterval(this._commandPollTimer); this._commandPollTimer = null; }
    if (this._reconnectTimer) { clearTimeout(this._reconnectTimer); this._reconnectTimer = null; }

    this.emit('disconnected');
    console.log('[MQTT] Disconnected');
  }

  onCommand(commandType, handler) {
    this._commandHandlers.set(commandType, handler);
  }

  async publishReadings(readings) {
    return this._publish('readings', { readings });
  }

  async publishAlerts(alerts) {
    if (!alerts || alerts.length === 0) return;
    return this._publish('alerts', { alerts });
  }

  async publishScanSession(session) {
    return this._publish('scan-session', session);
  }

  async publishDeviceStatus(deviceId, status, details) {
    return this._publish('device-status', {
      device_id: deviceId, status, details,
      timestamp: new Date().toISOString(),
    });
  }

  // ==================== INTERNAL ====================

  async _publish(topic, payload) {
    const fullTopic = `cn-agent/${this.agentId}/${topic}`;
    const message = { topic: fullTopic, payload, timestamp: new Date().toISOString(), agent_id: this.agentId };

    if (!this.connected) {
      this._enqueue(message);
      return false;
    }

    try {
      if (this._useRealMqtt && this._mqttClient && this._mqttClient.connected) {
        // Publish via real MQTT broker
        const qos = this._brokerConfig?.qos ?? 1;
        await new Promise((resolve, reject) => {
          this._mqttClient.publish(fullTopic, JSON.stringify(payload), { qos }, (err) => {
            if (err) reject(err); else resolve();
          });
        });

        // Also send critical data via HTTP for persistence in the database
        if (topic === 'readings' || topic === 'scan-session') {
          try {
            if (topic === 'readings') {
              await this.api.sendReadings(this.agentId, payload.readings);
            } else {
              await this.api.sendScanSession(this.agentId, payload);
            }
          } catch (httpErr) {
            // HTTP persistence failure is non-fatal when MQTT succeeds
            console.warn(`[MQTT] HTTP persistence failed for ${topic}: ${httpErr.message}`);
          }
        }
      } else {
        // HTTP fallback
        switch (topic) {
          case 'readings':
            await this.api.sendReadings(this.agentId, payload.readings);
            break;
          case 'alerts':
            await this.api.heartbeat(this.agentId, { alerts: payload.alerts });
            break;
          case 'scan-session':
            await this.api.sendScanSession(this.agentId, payload);
            break;
          case 'device-status':
            await this.api.heartbeat(this.agentId, { device_status_update: payload });
            break;
          default:
            console.warn(`[MQTT] Unknown topic: ${topic}`);
            return false;
        }
      }

      this._stats.messages_published++;
      this._stats.last_publish_at = new Date().toISOString();
      this.emit('published', { topic, success: true });
      return true;
    } catch (err) {
      console.error(`[MQTT] Publish failed (${topic}): ${err.message}`);
      this._enqueue(message);
      this._handleConnectionError(err);
      return false;
    }
  }

  async _publishHeartbeat() {
    if (!this.agentId || !this.api) return;
    try {
      const os = require('os');
      const { APP_VERSION } = require('./version.cjs');
      const heartbeatData = {
        hostname: os.hostname(),
        os_info: `${os.platform()} ${os.release()}`,
        agent_version: APP_VERSION,
        mqtt_connected: this.connected,
        mqtt_mode: this._stats.mode,
        mqtt_broker: this._brokerConfig?.broker_url || null,
        queue_size: this._messageQueue.length,
      };

      // Always send heartbeat via HTTP (for dashboard visibility)
      await this.api.heartbeat(this.agentId, heartbeatData);

      // Also publish via MQTT if connected to a real broker
      if (this._useRealMqtt && this._mqttClient && this._mqttClient.connected) {
        const topic = `cn-agent/${this.agentId}/heartbeat`;
        this._mqttClient.publish(topic, JSON.stringify(heartbeatData), { qos: 0 });
      }

      this._stats.last_publish_at = new Date().toISOString();
    } catch (err) {
      console.error(`[MQTT] Heartbeat failed: ${err.message}`);
      this._handleConnectionError(err);
    }
  }

  async _pollCommands() {
    if (!this.agentId || !this.api || !this.connected) return;
    // In real MQTT mode, commands come via subscription — no need to poll
    if (this._useRealMqtt && this._mqttClient && this._mqttClient.connected) return;

    try {
      const config = await this.api.getConfig(this.agentId);
      if (config && config.pending_commands) {
        for (const cmd of config.pending_commands) {
          await this._processCommand(cmd);
        }
      }
      if (config && config.config_version) {
        this.emit('config-update', config);
      }
      this._stats.messages_received++;
    } catch (err) {
      if (!err.message.includes('Rate limit')) {
        console.error(`[MQTT] Command poll error: ${err.message}`);
      }
    }
  }

  async _processCommand(command) {
    const { type, payload, id } = command;
    console.log(`[MQTT] Command received: ${type} (id: ${id})`);

    const handler = this._commandHandlers.get(type);
    if (handler) {
      try {
        await handler(payload);
        this._stats.commands_processed++;
        this._stats.last_command_at = new Date().toISOString();
        this.emit('command-executed', { type, id, success: true });
      } catch (err) {
        console.error(`[MQTT] Command handler error (${type}): ${err.message}`);
        this.emit('command-executed', { type, id, success: false, error: err.message });
      }
    } else {
      console.warn(`[MQTT] No handler for command: ${type}`);
    }
  }

  _enqueue(message) {
    if (this._messageQueue.length >= this._maxQueueSize) {
      this._messageQueue.shift();
    }
    this._messageQueue.push(message);
    this._stats.queue_size = this._messageQueue.length;
  }

  async _flushQueue() {
    if (this._messageQueue.length === 0) return;
    console.log(`[MQTT] Flushing ${this._messageQueue.length} queued messages...`);
    const queue = [...this._messageQueue];
    this._messageQueue = [];

    for (const msg of queue) {
      const topic = msg.topic.split('/').pop();
      try {
        await this._publish(topic, msg.payload);
      } catch (err) {
        console.error(`[MQTT] Flush failed for ${topic}: ${err.message}`);
        this._enqueue(msg);
        break;
      }
    }
    this._stats.queue_size = this._messageQueue.length;
  }

  _handleConnectionError(err) {
    if (err.message.includes('ECONNREFUSED') ||
        err.message.includes('ETIMEDOUT') ||
        err.message.includes('fetch failed') ||
        err.message.includes('network') ||
        err.message.includes('ENOTFOUND')) {
      if (this.connected) {
        this.connected = false;
        this.emit('disconnected', { error: err.message });
        this._scheduleReconnect();
      }
    }
  }

  _scheduleReconnect() {
    if (this._reconnectTimer) return;
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error(`[MQTT] Max reconnection attempts (${this.maxReconnectAttempts}) reached.`);
      this.emit('max-reconnect-reached');
      return;
    }

    this.reconnectAttempts++;
    const jitter = Math.random() * 5000;
    const delay = Math.min(
      RECONNECT_BASE_MS * Math.pow(2, this.reconnectAttempts - 1) + jitter,
      RECONNECT_MAX_MS
    );

    console.log(`[MQTT] Reconnecting in ${Math.round(delay / 1000)}s (attempt ${this.reconnectAttempts})...`);

    this._reconnectTimer = setTimeout(async () => {
      this._reconnectTimer = null;
      this._stats.reconnections++;
      await this.connect(this.agentId);
    }, delay);
  }

  /**
   * Test broker connectivity without starting full session.
   * Returns { success, latency_ms, error }
   */
  async testConnection(brokerConfig) {
    let mqtt;
    try {
      mqtt = require('mqtt');
    } catch (e) {
      return { success: false, error: 'mqtt package not installed' };
    }

    const protocol = brokerConfig.use_tls !== false ? 'mqtts' : 'mqtt';
    const port = brokerConfig.broker_port || 8883;
    const url = `${protocol}://${brokerConfig.broker_url}:${port}`;

    return new Promise((resolve) => {
      const start = Date.now();
      const timeout = setTimeout(() => {
        client.end(true);
        resolve({ success: false, error: 'Connection timeout (10s)', url });
      }, 10000);

      const client = mqtt.connect(url, {
        clientId: `cn-agent-test-${Date.now()}`,
        username: brokerConfig.username || undefined,
        password: brokerConfig.password || undefined,
        keepalive: 30,
        clean: true,
        connectTimeout: 10000,
        reconnectPeriod: 0,
        rejectUnauthorized: brokerConfig.use_tls !== false,
      });

      client.on('connect', () => {
        clearTimeout(timeout);
        const latency = Date.now() - start;
        client.end(true);
        resolve({ success: true, latency_ms: latency, url });
      });

      client.on('error', (err) => {
        clearTimeout(timeout);
        client.end(true);
        resolve({ success: false, error: err.message, url });
      });
    });
  }

  getStats() {
    return {
      ...this._stats,
      connected: this.connected,
      agent_id: this.agentId,
      reconnect_attempts: this.reconnectAttempts,
      queue_size: this._messageQueue.length,
      mode: this._stats.mode,
      broker: this._brokerConfig?.broker_url || null,
    };
  }
}

module.exports = { MQTTClient };
