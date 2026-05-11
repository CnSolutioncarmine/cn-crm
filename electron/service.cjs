/**
 * CN Agent Service — Background worker v4.0.0
 * 
 * Architecture redesign inspired by MPS Monitor DCA 4:
 * - DiscoveryEngine: continuous scan loop (quick 60s, full 24h)
 * - MQTTClient: real-time push communication (replaces HTTP polling for data)
 * - Separation of concerns: discovery, sync, proxy, config are independent
 * - Watchdog-friendly health reporting
 * - Graceful shutdown with data drain
 */

const os = require('os');
const crypto = require('crypto');
const { SNMPScanner } = require('./snmp-scanner.cjs');
const { TopAccessScraper } = require('./topaccess-scraper.cjs');
const { ApiClient } = require('./api-client.cjs');
const { LocalDB } = require('./local-db.cjs');
const { SyncWorker } = require('./sync-worker.cjs');
const { DeviceFingerprint } = require('./device-fingerprint.cjs');
const { AlertEngine } = require('./alert-engine.cjs');
const { UpdateChecker } = require('./update-checker.cjs');
const { SecurityManager } = require('./security.cjs');
const { DiscoveryEngine } = require('./discovery-engine.cjs');
const { MQTTClient } = require('./mqtt-client.cjs');
const { ProxyModule } = require('./proxy-module.cjs');
const { StatisticsEngine } = require('./statistics-engine.cjs');
const { APP_VERSION } = require('./version.cjs');
const { OIDRegistry } = require('./oid-registry.cjs');
const { ScanScheduler } = require('./scan-scheduler.cjs');
const { RemoteCommandsHandler } = require('./remote-commands.cjs');
const { WhitelistEnforcer } = require('./whitelist-enforcer.cjs');
const { LogStreamer } = require('./log-stream.cjs');
const { TrafficAnomalyDetector } = require('./traffic-anomaly-detector.cjs');
const { buildTopologySnapshot } = require('./topology-discovery.cjs');
const { convertFromHexToString, applyModelDirective } = require('./hex-encoding.cjs');
// v4.9.0 hardening modules
const { ResourceThrottler } = require('./resource-throttler.cjs');
const { SecureMemory } = require('./secure-memory.cjs');
const { AntiTampering } = require('./anti-tampering.cjs');
const { BridgeTokenManager } = require('./bridge-token-manager.cjs');
const { SecurityReporter } = require('./security-reporter.cjs');

let getParser;
try {
  ({ getParser } = require('./snmp-parsers/index.cjs'));
} catch {
  getParser = () => ({ getEnterpriseOIDs: () => ({}), parseEnterpriseData: () => ({ readings: [], confidence: 50 }), getCommunities: () => ['public'], confidence: 50 });
}

const PROXY_PATH_WHITELIST = ['/', '/index.html', '/status.html', '/status.htm',
  '/PRESENTATION/', '/TopAccess/', '/web/', '/startwlm/', '/hp/device/',
  '/general/', '/cgi-bin/', '/rps/', '/timg.cgi/', '/DevMgmt/', '/webconfig/'];
const MAX_DEVICE_RETRIES = 20;
const DB_CLEANUP_INTERVAL_HOURS = 6;

class AgentService {
  constructor() {
    this.db = new LocalDB();
    this.security = new SecurityManager();
    this.api = new ApiClient(this.security);
    this.scanner = null; // initialized after oidRegistry
    this.scraper = new TopAccessScraper();
    // v5.5.0 — wiring credenziali admin device (vault on-demand)
    this.scraper.setCredentialResolver(async (ip, serial, brand, model) => {
      if (!this.agentId) return null;
      try {
        return await this.api.getPrinterCredential(this.agentId, { ip_address: ip, serial_number: serial });
      } catch (e) {
        console.warn('[Service] credential resolver error:', e.message);
        return null;
      }
    });
    this.scraper.setCredentialRequester(async (payload) => {
      if (!this.agentId) return;
      try {
        await this.api.createPrinterCredentialRequest(this.agentId, payload);
      } catch (e) {
        console.warn('[Service] credential request error:', e.message);
      }
    });
    this.scraper.setCredentialResultReporter(async (credentialId, success) => {
      if (!this.agentId) return;
      try {
        await this.api.reportPrinterCredentialResult(this.agentId, credentialId, success);
      } catch (_) { /* noop */ }
    });
    this.alertEngine = null;
    this.syncWorker = null;
    this.updateChecker = null;
    this.discoveryEngine = null;
    this.mqttClient = null;
    this.proxyModule = null;
    this.statsEngine = null;
    this.oidRegistry = null;
    this.scanScheduler = null;
    this.remoteCommands = null;
    this.whitelist = null;
    this.logStreamer = null;
    this.trafficDetector = null;
    this.agentId = null;
    this.companyId = null;
    this.config = { scan_interval_minutes: 15, manual_ips: [], subnets: [], ip_blacklist: [], ip_whitelist: [], communities: ['public'], update_channel: 'stable' };
    this.configVersion = '1.0';

    this.isScanning = false;
    this.scanStartedAt = null;
    this.scanTimeoutMs = 10 * 60 * 1000;
    this.scanTimer = null;
    this.heartbeatTimer = null;
    this.proxyTimer = null;
    this.remoteCommandsTimer = null;
    this.topologyTimer = null;
    this.configReloadTimer = null;
    this.dbCleanupTimer = null;
    this.lastFullScan = null;
    this.fullScanIntervalHours = 24;
    this.startedAt = Date.now();

    this._proxyEmptyPolls = 0;
    this._proxyPollInterval = 5000;
    this._sendToConsole = null;

    // v4.9.0 — hardening singletons (init in init())
    this.throttler = null;
    this.secureMemory = null;
    this.antiTampering = null;
    this.bridgeTokens = null;
    this.securityReporter = null;
  }

  async init(sendFn) {
    this._sendToConsole = sendFn || ((msg) => { if (process.send) process.send(msg); });
    await this.db.init();

    // v4.9.0 — hardening init (PRIMA di tutto il resto)
    this._initHardening();

    this.alertEngine = new AlertEngine(this.db);
    this.oidRegistry = new OIDRegistry(this.db);
    this.scanner = new SNMPScanner(this.config.communities?.[0] || 'public', 5000, this.oidRegistry);

    this.db.recoverStuckScanSessions();

    const savedAgentId = this.db.getConfig('agent_id');
    if (savedAgentId) {
      this.agentId = savedAgentId;
      this.api.useActivation = true;
      this.companyId = this.db.getConfig('company_id');
      this.lastFullScan = this.db.getConfig('last_full_scan');
      // If no known devices exist, force a full scan regardless of lastFullScan
      const knownDevices = this.db.getKnownIPs();
      if (knownDevices.length === 0) {
        this.lastFullScan = null;
        this.db.setConfig('last_full_scan', null);
        this.db.log('info', 'service', 'No known devices, forcing full scan on reconnect');
      }

      const hmacSecret = this.db.getConfig('hmac_secret');
      if (hmacSecret) this.security.init(hmacSecret);

      await this._loadRemoteConfig();
      await this.oidRegistry.init();
      this._startAll();
      this._send('status', { connected: true, agent_id: this.agentId });
      this.db.log('info', 'service', 'Auto-reconnected', { agent_id: this.agentId });
    }
  }

  async activate(code) {
    try {
      const result = await this.api.activate(code);
      this.agentId = result.agent_id;
      this.companyId = result.company_id || null;
      this.config.scan_interval_minutes = result.scan_interval_minutes || 15;
      this.config.manual_ips = result.manual_ips || [];
      this.db.setConfig('agent_id', this.agentId);
      this.db.setConfig('company_id', this.companyId);
      // Reset full scan state to force a fresh full scan after activation
      this.lastFullScan = null;
      this.db.setConfig('last_full_scan', null);

      if (this.security.hmacSecret) {
        this.db.setConfig('hmac_secret', this.security.hmacSecret);
      }

      this.db.log('info', 'service', 'Activated', { agent_id: this.agentId });
      this._startAll();
      return { success: true, agent_id: this.agentId };
    } catch (err) {
      this.db.log('error', 'service', `Activation failed: ${err.message}`);
      return { success: false, error: err.message };
    }
  }

  logout() {
    this._stopAll();
    this.agentId = null;
    this.companyId = null;
    this.lastFullScan = null;
    this.db.setConfig('agent_id', null);
    this.db.setConfig('company_id', null);
    this.db.setConfig('hmac_secret', null);
    this.db.setConfig('last_full_scan', null);
    // Reset auth state nel client API per evitare richieste con credenziali stantie
    try {
      this.api.useActivation = false;
      if (this.security && typeof this.security.reset === 'function') this.security.reset();
      else if (this.security) this.security.hmacSecret = null;
    } catch { /* ignore */ }
    this.db.log('info', 'service', 'Logged out');
    return { success: true };
  }

  getStatus() {
    return {
      connected: !!this.agentId,
      awaiting_activation: !this.agentId,
      agent_id: this.agentId,
      company_id: this.companyId,
      scan_interval: this.config.scan_interval_minutes,
      manual_ips: this.config.manual_ips || [],
      isScanning: this.isScanning,
      version: APP_VERSION,
      knownDevices: this.db.db ? this.db.getKnownIPs().length : 0,
      lastFullScan: this.lastFullScan,
      updateChannel: this.config.update_channel || 'stable',
      updateAvailable: this.updateChecker ? null : false,
      uptime: Math.floor((Date.now() - this.startedAt) / 1000),
      mqtt: this.mqttClient ? this.mqttClient.getStats() : null,
      discovery: this.discoveryEngine ? this.discoveryEngine.getStats() : null,
      proxy: this.proxyModule ? this.proxyModule.getStats() : null,
      statistics: this.statsEngine ? this.statsEngine.getSummary() : null,
      oidRegistry: this.oidRegistry ? this.oidRegistry.getStats() : null,
      scanScheduler: this.scanScheduler ? this.scanScheduler.getStatus() : null,
      remoteCommands: this.remoteCommands ? this.remoteCommands.getAvailableCommands() : [],
    };
  }

  // ==================== DISCOVERY ENGINE INTEGRATION ====================

  _initDiscoveryEngine() {
    this.discoveryEngine = new DiscoveryEngine({
      quickIntervalMs: 60 * 1000,  // 60s quick scans for known devices
      fullIntervalHours: this.fullScanIntervalHours,
    });

    // When quick scan is due, run incremental scan on known devices
    this.discoveryEngine.on('quick-scan-due', async () => {
      if (this.isScanning) return;
      
      let knownIPs = this.db.getKnownIPs();
      if (this.whitelist) knownIPs = this.whitelist.filterIps(knownIPs, 'quick-scan');
      if (knownIPs.length === 0) return;

      const result = await this.discoveryEngine.runQuickScan(
        async (ip) => {
          try {
            const printer = await this.scanner.scanSingleDevice(ip);
            if (printer) {
              // Process and store immediately
              await this._processDiscoveredDevice(printer);
              return printer;
            } else {
              this.db.markDeviceOffline(ip);
              return null;
            }
          } catch {
            this.db.markDeviceOffline(ip);
            return null;
          }
        },
        knownIPs
      );

      if (result && result.devices.length > 0) {
        const readings = result.devices.map(p => this._buildReading(p));
        // ALWAYS enqueue for sync worker (reliable delivery)
        for (const reading of readings) {
          this.db.enqueueReading(this.agentId, reading, null);
        }
        // Also try MQTT for faster delivery (best-effort)
        if (this.mqttClient && this.mqttClient.connected) {
          this.mqttClient.publishReadings(readings).catch(() => {});
        }

        this._send('quick-scan-complete', { 
          devices: result.devices.length, 
          duration_ms: result.duration_ms 
        });
      }
    });

    // When full scan is due, run complete network discovery
    this.discoveryEngine.on('full-scan-due', () => {
      this.runScan('full');
    });

    // Adapt scan interval based on device count
    const deviceCount = this.db.getKnownIPs().length;
    this.discoveryEngine.adaptInterval(deviceCount);

    // Log engine events
    this.discoveryEngine.on('started', (cfg) => {
      this.db.log('info', 'discovery', `Engine started: quick=${cfg.quickIntervalMs}ms, full=${cfg.fullIntervalHours}h`);
    });
    this.discoveryEngine.on('quick-scan-complete', (result) => {
      this.db.log('info', 'discovery', `Quick scan: ${result.devices.length} devices in ${result.duration_ms}ms`);
    });
    this.discoveryEngine.on('device-error', ({ ip, error }) => {
      this.db.log('warn', 'discovery', `Device error ${ip}: ${error}`);
    });
    this.discoveryEngine.on('interval-changed', ({ quickIntervalMs }) => {
      this.db.log('info', 'discovery', `Scan interval adapted: ${quickIntervalMs}ms`);
    });

    this.discoveryEngine.start();
  }

  // ==================== MQTT CLIENT INTEGRATION ====================

  async _initMQTTClient() {
    this.mqttClient = new MQTTClient(this.api);

    // Configure MQTT broker from agent config BEFORE connecting
    const mqttConfig = this.config.mqtt || this._getRawConfig()?.mqtt;
    if (mqttConfig) {
      this.mqttClient.configure(mqttConfig);
    }

    // Register remote command handlers (MPS Monitor style - 18 command types)
    this.remoteCommands = new RemoteCommandsHandler(this);
    
    this.mqttClient.onCommand('scan-now', async (payload) => {
      const mode = payload?.mode || 'full';
      this.db.log('info', 'mqtt', `Remote scan command received: mode=${mode}`);
      await this.runScan(mode);
    });

    this.mqttClient.onCommand('config-update', async (payload) => {
      this.db.log('info', 'mqtt', 'Remote config update received');
      await this._loadRemoteConfig();
    });

    this.mqttClient.onCommand('restart-discovery', async () => {
      this.db.log('info', 'mqtt', 'Remote discovery restart command');
      if (this.discoveryEngine) {
        this.discoveryEngine.stop();
        this.discoveryEngine.start();
      }
    });

    // Generic remote command handler (MPS Monitor RemoteCommandsHandlerActor equivalent)
    this.mqttClient.onCommand('remote-command', async (payload) => {
      const { commandType, params, commandId } = payload || {};
      if (!commandType) return;
      this.db.log('info', 'mqtt', `Remote command: ${commandType}`, params);
      await this.remoteCommands.execute(commandType, params, commandId);
    });

    // Listen for config updates from polling
    this.mqttClient.on('config-update', (config) => {
      if (config.config_version && config.config_version !== this.configVersion) {
        this.db.log('info', 'mqtt', `Config version changed: ${this.configVersion} -> ${config.config_version}`);
        this._applyConfig(config);
      }
    });

    this.mqttClient.on('connected', () => {
      this.db.log('info', 'mqtt', 'MQTT connected');
      this._send('mqtt-status', { connected: true });
    });

    this.mqttClient.on('disconnected', (info) => {
      this.db.log('warn', 'mqtt', `MQTT disconnected: ${info?.error || 'unknown'}`);
      this._send('mqtt-status', { connected: false });
    });

    // Connect
    await this.mqttClient.connect(this.agentId);
  }

  // ==================== DEVICE PROCESSING ====================

  async _processDiscoveredDevice(printer) {
    // MAC prefix brand detection (MPS Monitor style - faster than SNMP)
    if (this.oidRegistry && printer.macAddress) {
      const macBrand = this.oidRegistry.detectBrandByMAC(printer.macAddress);
      if (macBrand && !printer.brand) {
        printer.brand = macBrand;
        printer.brand_detection = 'mac_prefix';
      }
    }

    // HTTP scraping for additional telemetry (with 15s overall timeout)
    try {
      const scrapePromise = this.scraper.scrape(printer.ip, printer.brand, {
        serial: printer.serialNumber || printer.serial_number || null,
        model: printer.model || null,
      });
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Scrape timeout')), 15000)
      );
      const telemetry = await Promise.race([scrapePromise, timeoutPromise]);
      if (telemetry) {
        printer.extended_telemetry = telemetry;
        printer.http_confidence = 70;
        printer.snmp_confidence = printer.tonerBlack != null ? 50 : 0;
        
        if (telemetry.real_mono > 0 && (!printer.counterMono || printer.snmp_confidence < 70)) {
          printer.counterMono = telemetry.real_mono;
          printer.data_source = 'http_scraping';
        }
        if (telemetry.real_color > 0 && (!printer.counterColor || printer.snmp_confidence < 70)) {
          printer.counterColor = telemetry.real_color;
        }
        if (telemetry.total_pages > 0 && !printer.counterTotal) {
          printer.counterTotal = telemetry.total_pages;
        }

        // v5.2.0 — Toshiba: se SNMP enterprise non ha popolato mono/color
        // separati, prendi i contatori dallo scraping TopAccess (Counter.htm).
        // Per Toshiba la fonte HTTP è SEMPRE più attendibile della
        // sola riga prtMarkerLifeCount esposta dallo Standard MIB.
        const isToshiba = (printer.brand || '').toLowerCase().includes('toshiba')
          || (printer.model || '').toLowerCase().includes('e-studio');
        if (isToshiba) {
          if (telemetry.real_mono != null && telemetry.real_mono >= 0) {
            printer.counterMono = telemetry.real_mono;
            printer.data_source = 'topaccess_scraper';
          }
          if (telemetry.real_color != null && telemetry.real_color >= 0) {
            printer.counterColor = telemetry.real_color;
          }
          if (printer.counterMono != null && printer.counterColor != null) {
            printer.counterTotal = printer.counterMono + printer.counterColor;
          } else if (telemetry.total_pages != null) {
            printer.counterTotal = telemetry.total_pages;
          }
        }
      }
      if (this.statsEngine) this.statsEngine.recordHTTPScrape(printer.ip, !!telemetry);
    } catch {
      if (this.statsEngine) this.statsEngine.recordHTTPScrape(printer.ip, false);
    }

    // Fingerprinting
    const fp = DeviceFingerprint.resolve(this.agentId, printer);
    printer.deviceId = fp.deviceId;
    printer.fingerprint = fp.fingerprint;
    printer.matchingConfidence = fp.confidence;
    printer.identificationSource = fp.source;
    this.db.upsertDevice(printer);

    // Alert evaluation
    const prevDevices = this.db.getKnownDevices().filter(d => d.ip === printer.ip);
    const previousReading = prevDevices.length > 0 ? prevDevices[0].data : null;

    const reading = {
      ip_address: printer.ip,
      serial_number: printer.serial,
      model: printer.model,
      toner_black: printer.tonerBlack,
      toner_black_2: printer.tonerBlack2 ?? null,
      toner_cyan: printer.tonerCyan,
      toner_magenta: printer.tonerMagenta,
      toner_yellow: printer.tonerYellow,
      waste_toner: printer.wasteToner,
      drum_black: printer.drumBlack,
      drum_cyan: printer.drumCyan,
      drum_magenta: printer.drumMagenta,
      drum_yellow: printer.drumYellow,
      counter_mono: printer.counterMono,
      counter_color: printer.counterColor,
      data_source: printer.data_source || 'cn_agent',
      matching_confidence: printer.matchingConfidence,
      snmp_confidence: printer.snmp_confidence,
      http_confidence: printer.http_confidence,
    };
    const alerts = this.alertEngine.evaluate(reading, previousReading);

    // Feed stats engine
    if (this.statsEngine) {
      this.statsEngine.recordDeviceScan(printer.ip, {
        success: true,
        tonerBlack: printer.tonerBlack,
        tonerCyan: printer.tonerCyan,
        tonerMagenta: printer.tonerMagenta,
        tonerYellow: printer.tonerYellow,
      });
      for (const _ of alerts) this.statsEngine.recordAlert();
    }

    // Push alerts immediately via MQTT
    if (alerts.length > 0 && this.mqttClient && this.mqttClient.connected) {
      this.mqttClient.publishAlerts(alerts).catch(() => {});
    }

    return { printer, alerts };
  }

  _buildReading(printer) {
    return {
      ip_address: printer.ip,
      serial_number: printer.serial || null,
      brand: printer.brand || null,
      model: printer.model || null,
      hostname: printer.hostname || null,
      counter_mono: printer.counterMono ?? null,
      counter_color: printer.counterColor ?? null,
      counter_total: printer.counterTotal ?? null,
      toner_black: printer.tonerBlack ?? null,
      toner_black_2: printer.tonerBlack2 ?? null,
      toner_cyan: printer.tonerCyan ?? null,
      toner_magenta: printer.tonerMagenta ?? null,
      toner_yellow: printer.tonerYellow ?? null,
      drum_black: printer.drumBlack ?? null,
      drum_cyan: printer.drumCyan ?? null,
      drum_magenta: printer.drumMagenta ?? null,
      drum_yellow: printer.drumYellow ?? null,
      waste_toner: printer.wasteToner ?? null,
      mac_address: printer.macAddress || null,
      panel_message: printer.panelMessage || null,
      console_display: printer.consoleDisplay || null,
      rfc_alerts: printer.rfcAlerts || null,
      printer_status: printer.printerStatus ?? null,
      printer_error_state: printer.printerErrorState || null,
      status: printer.status || 'online',
      all_supplies: printer.allSupplies || [],
      all_counters: printer.allCounters || [],
      extended_telemetry: printer.extended_telemetry || null,
      epson_data: printer.epsonData || null,
      device_fingerprint: printer.fingerprint || null,
      matching_confidence: printer.matchingConfidence || null,
      identification_source: printer.identificationSource || null,
      data_source: printer.data_source || 'cn_agent',
      confidence_score: printer.matchingConfidence || 50,
      // NEW: Raw OID data for server-side interpretation via OID Registry
      raw_oids: printer.rawOids || {},
    };
  }

  // ==================== FULL SCAN LOGIC ====================

  _determineScanMode() {
    // Always do full scan if no known devices (nothing to scan incrementally)
    const knownIPs = this.db.getKnownIPs();
    if (knownIPs.length === 0) {
      this.db.log('info', 'scanner', 'No known IPs in local DB, forcing full scan');
      return 'full';
    }
    const now = Date.now();
    const lastFull = this.lastFullScan ? new Date(this.lastFullScan).getTime() : 0;
    const hoursSinceFullScan = (now - lastFull) / (1000 * 60 * 60);
    if (!this.lastFullScan || hoursSinceFullScan >= this.fullScanIntervalHours) return 'full';
    return 'incremental';
  }

  async runScan(forceMode) {
    if (this.isScanning && this.scanStartedAt) {
      const elapsed = Date.now() - this.scanStartedAt;
      if (elapsed > this.scanTimeoutMs) {
        this.db.log('warn', 'scanner', `Scan lock auto-reset after ${Math.round(elapsed / 1000)}s timeout`);
        this.isScanning = false;
        this.scanStartedAt = null;
        this._send('scan-progress', { phase: 'error', error: 'Scansione precedente scaduta per timeout' });
      }
    }
    if (this.isScanning) return { error: 'Scansione già in corso' };
    if (!this.agentId) return { error: 'Non connesso' };

    this.isScanning = true;
    this.scanStartedAt = Date.now();
    const mode = forceMode || this._determineScanMode();
    const sessionId = crypto.randomUUID();
    const startTime = new Date();

    this.db.createScanSession({
      id: sessionId, agent_id: this.agentId, scan_mode: mode,
      started_at: startTime.toISOString(), subnets: this._getSubnets(), config_version: this.configVersion,
    });

    this._send('scan-progress', { phase: 'starting', current: 0, total: 0, ip: '', found: 0, mode });
    this.db.log('info', 'scanner', `Scan started: mode=${mode}`, { sessionId });

    const sessionStats = { ips_attempted: 0, ips_responded: 0, printers_found: 0, snmp_timeouts: 0, http_errors: 0 };

    try {
      const discoveredPrinters = [];

      if (mode === 'full') {
        const subnets = this._getSubnets();
        console.log(`[Scan] Full scan starting — subnets: ${JSON.stringify(subnets)}`);
        for (const subnet of subnets) {
          this._send('scan-progress', { phase: 'scanning', current: 0, total: 254, ip: subnet + '.1', found: discoveredPrinters.length, subnet, mode });
          const found = await this.scanner.scanSubnet(subnet, (progress) => {
            sessionStats.ips_attempted = Math.max(sessionStats.ips_attempted, progress.current);
            this._send('scan-progress', { ...progress, mode, subnet });
          });
          console.log(`[Scan] Subnet ${subnet}: found ${found.length} printers`);
          discoveredPrinters.push(...found);
          sessionStats.ips_responded += found.length;
        }
        this.lastFullScan = new Date().toISOString();
        this.db.setConfig('last_full_scan', this.lastFullScan);
        sessionStats.ips_attempted = subnets.length * 254;

        // Update discovery engine interval based on new device count
        if (this.discoveryEngine) {
          this.discoveryEngine.adaptInterval(discoveredPrinters.length + this.db.getKnownIPs().length);
        }

      } else if (mode === 'incremental') {
        const knownIPs = this.db.getKnownIPs();
        const manualIPs = this.config.manual_ips || [];
        const retryIPs = this.db.getDevicesForRetry(MAX_DEVICE_RETRIES);
        const allIPs = [...new Set([...knownIPs, ...manualIPs, ...retryIPs])];
        const blacklist = new Set(this.config.ip_blacklist || []);
        let ipsToScan = allIPs.filter(ip => !blacklist.has(ip));
        if (this.whitelist) ipsToScan = this.whitelist.filterIps(ipsToScan, 'incremental-scan');

        sessionStats.ips_attempted = ipsToScan.length;
        this._send('scan-progress', { phase: 'scanning', current: 0, total: ipsToScan.length, ip: '', found: 0, mode });

        for (let i = 0; i < ipsToScan.length; i++) {
          const ip = ipsToScan[i];
          try {
            const printer = await this.scanner.scanSingleDevice(ip);
            if (printer) { discoveredPrinters.push(printer); sessionStats.ips_responded++; }
            else this.db.markDeviceOffline(ip);
          } catch {
            this.db.markDeviceOffline(ip);
            sessionStats.snmp_timeouts++;
          }
          this._send('scan-progress', { phase: 'scanning', current: i + 1, total: ipsToScan.length, ip, found: discoveredPrinters.length, mode });
        }
      }

      // Manual IPs
      const scannedIPs = new Set(discoveredPrinters.map(p => p.ip));
      const manualIPs = (this.config.manual_ips || []).filter(ip => !scannedIPs.has(ip));
      for (const ip of manualIPs) {
        try {
          const printer = await this.scanner.scanSingleDevice(ip);
          if (printer && !scannedIPs.has(ip)) discoveredPrinters.push(printer);
        } catch { /* ignore */ }
      }

      // Process all discovered devices (scraping + fingerprint + alerts)
      this._send('scan-progress', { phase: 'scraping', current: 0, total: discoveredPrinters.length, ip: '', found: discoveredPrinters.length, mode });
      const allAlerts = [];
      for (let i = 0; i < discoveredPrinters.length; i++) {
        const printer = discoveredPrinters[i];
        try {
          const { alerts } = await this._processDiscoveredDevice(printer);
          allAlerts.push(...alerts);
        } catch (procErr) {
          console.error(`[Scan] Error processing device ${printer.ip}: ${procErr.message}`);
          sessionStats.http_errors++;
        }
        this._send('scan-progress', { phase: 'scraping', current: i + 1, total: discoveredPrinters.length, ip: printer.ip, found: discoveredPrinters.length, mode });
      }

      // Build and enqueue readings
      console.log(`[Scan] Building readings for ${discoveredPrinters.length} printers`);
      const readings = discoveredPrinters.map(p => ({
        ...this._buildReading(p),
        local_alerts: allAlerts.filter(a => a.ip_address === p.ip),
      }));

      // ALWAYS enqueue for sync worker (reliable delivery)
      for (const reading of readings) {
        this.db.enqueueReading(this.agentId, reading, sessionId);
      }
      console.log(`[Scan] Enqueued ${readings.length} readings for sync`);
      // Also try MQTT for faster delivery (best-effort)
      if (this.mqttClient && this.mqttClient.connected) {
        this.mqttClient.publishReadings(readings).catch(() => {});
      }

      // Heartbeat with health metrics
      this.db.enqueueHeartbeat(this.agentId, {
        hostname: os.hostname(),
        os_info: `${os.platform()} ${os.release()}`,
        agent_version: APP_VERSION,
        discovered_printers: discoveredPrinters,
        health: this._getHealthMetrics(),
      });

      // Update scan session
      const endTime = new Date();
      sessionStats.printers_found = discoveredPrinters.length;
      this.db.updateScanSession(sessionId, {
        ended_at: endTime.toISOString(),
        ips_attempted: sessionStats.ips_attempted,
        ips_responded: sessionStats.ips_responded,
        printers_found: sessionStats.printers_found,
        snmp_timeouts: sessionStats.snmp_timeouts,
        http_errors: sessionStats.http_errors,
        duration_ms: endTime - startTime,
        status: 'completed',
      });

      // Push scan session via MQTT
      if (this.mqttClient && this.mqttClient.connected) {
        this.mqttClient.publishScanSession({
          id: sessionId, scan_mode: mode,
          started_at: startTime.toISOString(), ended_at: endTime.toISOString(),
          ...sessionStats, duration_ms: endTime - startTime, status: 'completed',
        }).catch(() => {});
      }

      const knownIPs = this.db.getKnownIPs();
      this.db.log('info', 'scanner', `Post-scan: ${knownIPs.length} known IPs in local DB, ${discoveredPrinters.length} discovered this scan`);
      try { await this.api.updateKnownIPs(this.agentId, knownIPs, mode, this.lastFullScan); } catch (err) {
        this.db.log('warn', 'scanner', `Failed to update known IPs on server: ${err.message}`);
      }

      this._send('scan-complete', { printers: discoveredPrinters, timestamp: endTime.toISOString(), mode, alerts: allAlerts.length });
      this._send('scan-progress', { phase: 'complete', current: 254, total: 254, ip: '', found: discoveredPrinters.length, mode });
      this.db.log('info', 'scanner', `Scan completed: ${discoveredPrinters.length} printers, ${allAlerts.length} alerts`, sessionStats);

      if (this.syncWorker) this.syncWorker.syncAll();
      return { success: true, printers: discoveredPrinters.length, alerts: allAlerts.length, mode };
    } catch (err) {
      this.db.updateScanSession(sessionId, {
        ended_at: new Date().toISOString(), status: 'error', error_message: err.message,
        duration_ms: Date.now() - startTime.getTime(), ...sessionStats,
      });
      this._send('scan-progress', { phase: 'error', error: err.message });
      this.db.log('error', 'scanner', `Scan error: ${err.message}`);
      return { error: err.message };
    } finally {
      this.isScanning = false;
      this.scanStartedAt = null;
    }
  }

  // ==================== HEALTH METRICS ====================

  _getHealthMetrics() {
    const mem = process.memoryUsage();
    return {
      uptime_seconds: Math.floor((Date.now() - this.startedAt) / 1000),
      memory_mb: Math.round(mem.rss / 1024 / 1024),
      heap_used_mb: Math.round(mem.heapUsed / 1024 / 1024),
      pending_readings: this.db.getPendingCount('readings'),
      pending_heartbeats: this.db.getPendingCount('heartbeats'),
      pending_sessions: this.db.getPendingCount('sessions'),
      known_devices: this.db.getKnownIPs().length,
      db_size_kb: this.db.getDbSizeKB(),
      mqtt_connected: this.mqttClient ? this.mqttClient.connected : false,
      mqtt_queue: this.mqttClient ? this.mqttClient._messageQueue.length : 0,
      discovery_stats: this.discoveryEngine ? this.discoveryEngine.getStats() : null,
      proxy_stats: this.proxyModule ? this.proxyModule.getStats() : null,
      statistics_summary: this.statsEngine ? this.statsEngine.getLifetimeStats() : null,
    };
  }

  // ==================== PROXY (via ProxyModule) ====================

  async _pollProxy() {
    if (!this.api || !this.agentId) return;
    try {
      const requests = await this.api.getProxyRequests(this.agentId);
      if (!requests || requests.length === 0) {
        this._proxyEmptyPolls++;
        if (this._proxyEmptyPolls > 10) {
          this._adjustProxyInterval(Math.min(this._proxyPollInterval * 1.5, 30000));
        }
        return;
      }

      this._proxyEmptyPolls = 0;
      this._adjustProxyInterval(5000);

      for (const req of requests) {
        try {
          const result = await this.proxyModule.fetch(req.target_ip, req.target_path || '/', {
            requestId: req.id,
            createdAt: req.created_at,
          });
          await this.api.sendProxyResponse(req.id, result.html, null);
          this.db.log('info', 'proxy', `Proxy: ${req.target_ip}${req.target_path || '/'}`, {
            request_id: req.id, size: result.responseSize, ms: result.durationMs, cached: result.fromCache,
          });
        } catch (err) {
          await this.api.sendProxyResponse(req.id, null, err.message);
        }
      }
    } catch { /* ignore */ }
  }

  _adjustProxyInterval(newInterval) {
    if (Math.abs(newInterval - this._proxyPollInterval) < 1000) return;
    this._proxyPollInterval = newInterval;
    if (this.proxyTimer) {
      clearInterval(this.proxyTimer);
      this.proxyTimer = setInterval(() => this._pollProxy(), this._proxyPollInterval);
    }
  }

  // ==================== CONFIG ====================

  _applyConfig(cfg) {
    this.config = {
      scan_interval_minutes: cfg.scan_interval_minutes || 15,
      manual_ips: cfg.manual_ips || [],
      subnets: cfg.config?.subnets || [],
      ip_blacklist: cfg.config?.ip_blacklist || [],
      ip_whitelist: cfg.config?.ip_whitelist || [],
      communities: cfg.config?.communities || ['public'],
      update_channel: cfg.config?.update_channel || this.config.update_channel || 'stable',
      mqtt: cfg.config?.mqtt || this.config.mqtt || null,
    };
    this._rawConfig = cfg.config || null;
    this.configVersion = cfg.config?.version || cfg.config_version || this.configVersion;

    // Reconfigure MQTT client if broker config changed
    if (this.mqttClient && this.config.mqtt) {
      this.mqttClient.configure(this.config.mqtt);
    }
  }

  _getRawConfig() {
    return this._rawConfig || null;
  }

  // ==================== INTERNAL ====================

  _getSubnets() {
    const configured = this.config.subnets || [];
    if (configured.length > 0) return configured;
    const detected = this._getLocalSubnet();
    return detected ? [detected] : [];
  }

  _getLocalSubnet() {
    const interfaces = os.networkInterfaces();
    const SKIP = /^(vEthernet|VMware|VirtualBox|vboxnet|docker|br-|virbr|Hyper-V|tun|tap|utun|ppp|lo|ham|wg|tailscale|nordlynx)/i;
    let fallback = null;
    for (const name of Object.keys(interfaces)) {
      if (SKIP.test(name)) continue;
      for (const iface of interfaces[name]) {
        if (iface.family === 'IPv4' && !iface.internal) {
          const parts = iface.address.split('.');
          const subnet = `${parts[0]}.${parts[1]}.${parts[2]}`;
          if (parts[0] === '192' || parts[0] === '10') return subnet;
          if (!fallback) fallback = subnet;
        }
      }
    }
    return fallback || null;
  }

  async _loadRemoteConfig() {
    try {
      const cfg = await this.api.getConfig(this.agentId);
      this._applyConfig(cfg);
    } catch (err) {
      console.error('[Service] Config fetch error:', err.message);
    }
  }

  // === v4.9.0: Hardening init (resource throttling, secure memory, anti-tampering, bridge tokens) ===
  _initHardening() {
    if (this.throttler) return; // idempotent

    // 1. Resource throttler — limita parallelismo SNMP/HTTP, idle detection
    this.throttler = new ResourceThrottler({
      snmpConcurrency: 8,
      httpConcurrency: 4,
      batchPauseMs: 25,
      idleThresholdSec: 120,
    });

    // 2. Secure memory per cookie scraper / sessioni TopAccess / token bridge
    this.secureMemory = new SecureMemory();

    // 3. Bridge token manager (TTL 5 min, IP pinning, single-use)
    this.bridgeTokens = new BridgeTokenManager({
      secureMemory: this.secureMemory,
      logger: { info: (m, d) => this.db.log('info', 'bridge-token', m, d) },
    });

    // 4. Anti-tampering (modalità monitor: logga ma non blocca)
    this.antiTampering = new AntiTampering({ baseDir: __dirname, enforce: false });
    try {
      const result = this.antiTampering.run();
      if (!result.ok) {
        this.db.log('error', 'anti-tampering', 'Integrity violation detected', result.report);
      } else {
        this.db.log('info', 'anti-tampering', 'Integrity check ok', {
          checksums: result.report.checksums_count,
          signature: result.report.binary_signature_valid,
        });
      }
    } catch (err) {
      this.db.log('warn', 'anti-tampering', 'Check failed: ' + err.message);
    }

    // Limite heap Node (best-effort, già ~256MB di default su Electron)
    try {
      if (global.gc) {
        setInterval(() => { try { global.gc(); } catch {} }, 10 * 60 * 1000).unref?.();
      }
    } catch {}
  }

  _startAll() {
    // 1. Sync Worker (HTTP fallback, always running)
    this.syncWorker = new SyncWorker(this.db, this.api);
    this.syncWorker.start(this.agentId);

    // 2. Discovery Engine (continuous scan loop)
    this._initDiscoveryEngine();

    // 3. MQTT Client (real-time push communication)
    this._initMQTTClient().catch(err => {
      this.db.log('warn', 'mqtt', `MQTT init failed, using HTTP fallback: ${err.message}`);
    });

    // 4. Proxy Module (YARP-like reverse proxy)
    this.proxyModule = new ProxyModule();
    this.proxyModule.on('request-complete', (info) => {
      if (this.statsEngine) this.statsEngine.recordHTTPScrape(info.targetIp, true);
    });
    this.proxyModule.on('request-error', (info) => {
      if (this.statsEngine) this.statsEngine.recordHTTPScrape(info.targetIp, false);
    });

    // 5. Statistics Engine (10s telemetry like MPS Monitor)
    this.statsEngine = new StatisticsEngine();
    this.statsEngine.on('snapshot', (snapshot) => {
      // Feed MQTT and discovery stats into statistics
      if (this.mqttClient) this.statsEngine.updateMQTTStats(this.mqttClient.getStats());
      if (this.discoveryEngine) this.statsEngine.updateDiscoveryStats(this.discoveryEngine.getStats());
      this.statsEngine.updateSyncStats({
        pending_readings: this.db.getPendingCount('readings'),
        pending_heartbeats: this.db.getPendingCount('heartbeats'),
        queue_depth: this.db.getPendingCount('readings') + this.db.getPendingCount('heartbeats'),
      });
    });
    this.statsEngine.start();

    // 6. Heartbeat (backup when MQTT is down)
    this.heartbeatTimer = setInterval(() => this._sendHeartbeat(), 5 * 60 * 1000);

    // 7. Proxy polling
    this._startProxyPolling();

    // 8. Config reload every 5 minutes
    this.configReloadTimer = setInterval(() => this._loadRemoteConfig(), 5 * 60 * 1000);

    // 9. DB cleanup
    this.dbCleanupTimer = setInterval(() => this.db.cleanup(), DB_CLEANUP_INTERVAL_HOURS * 60 * 60 * 1000);
    setTimeout(() => this.db.cleanup(), 10000);

    // 10. Update checker
    const channel = this.config.update_channel || 'stable';
    this.updateChecker = new UpdateChecker(this.db, this.agentId, APP_VERSION, channel);
    this.updateChecker.start(6);

    // 11. HMAC
    if (!this.security.hmacSecret) {
      const hmacSecret = this.db.getConfig('hmac_secret');
      if (hmacSecret) {
        this.security.init(hmacSecret);
      } else {
        this.security.init(null);
        this.db.setConfig('hmac_secret', this.security.hmacSecret);
      }
    }

    // 12. Scan Scheduler (per-category scan intervals like MPS Monitor)
    this.scanScheduler = new ScanScheduler(this.db);
    this.scanScheduler.init(this.config.scan_schedules || null);
    this.scanScheduler.on('scan-due', ({ category }) => {
      this.db.log('info', 'scheduler', `Category scan due: ${category}`);
      // Categories map to existing scan logic
      if (category === 'discovery') {
        this.runScan('full');
      } else {
        // meters/supplies/errors/attributes → quick scan of known devices
        this.runScan('incremental');
      }
      this.scanScheduler.markCompleted(category);
    });
    this.scanScheduler.start();

    // 13. OID Registry refresh every hour
    setInterval(() => {
      if (this.oidRegistry) this.oidRegistry.refreshIfNeeded().catch(() => {});
    }, 60 * 60 * 1000);

    // === v4.4.0 modules ===

    // 14. Whitelist enforcer
    this.whitelist = new WhitelistEnforcer(this.db);
    this.whitelist.setAgentId(this.agentId);
    this.whitelist._fetchRules().catch(() => {});
    setInterval(() => this.whitelist._fetchRules().catch(() => {}), 5 * 60 * 1000);

    // 15. Log streamer (per debug remoto on-demand)
    this.logStreamer = new LogStreamer(this.db, this.security);
    this.logStreamer.setIdentity(this.agentId, this.companyId);

    // 16. Remote commands handler (already used by MQTT, now also REST polling)
    if (!this.remoteCommands) {
      this.remoteCommands = new RemoteCommandsHandler(this);
    }

    // 17. Polling REST agent_remote_commands ogni 15s
    this.remoteCommandsTimer = setInterval(() => this._pollRemoteCommands(), 15 * 1000);

    // 18. Topology discovery snapshot ogni 6h (best-effort)
    this.topologyTimer = setInterval(() => this._captureTopology(), 6 * 60 * 60 * 1000);
    setTimeout(() => this._captureTopology(), 60 * 1000);

    // 19. Traffic anomaly detector (npcap, opzionale)
    this.trafficDetector = new TrafficAnomalyDetector({
      windowMs: 60 * 1000,
      bytesThreshold: 10 * 1024 * 1024,
      distinctDestThreshold: 20,
    });
    this.trafficDetector.on('anomalies', (anomalies) => this._onTrafficAnomalies(anomalies));
    const trafficResult = this.trafficDetector.start('ip');
    if (trafficResult.started) {
      this.db.log('info', 'traffic', `Anomaly detector started on ${trafficResult.device}`);
    } else {
      this.db.log('info', 'traffic', `Anomaly detector disabled: ${trafficResult.reason}`);
    }

    // 20. Security Reporter — invio settimanale dello stato hardening al CRM
    this.securityReporter = new SecurityReporter({
      service: this,
      antiTampering: this.antiTampering,
      tokenManager: this.bridgeTokens,
      secureMemory: this.secureMemory,
      throttler: this.throttler,
    });
    this.securityReporter.start();

    // Initial full scan after 3s (con check idle per evitare picchi se l'utente è attivo)
    setTimeout(() => {
      if (this.throttler && this.throttler.shouldDeferScan({ requireIdle: false })) {
        // Mai bloccare il primo scan post-attivazione
      }
      this.runScan();
    }, 3000);
  }

  // === v4.4.0: Remote commands REST polling ===

  async _pollRemoteCommands() {
    if (!this.agentId || !this.api.getRemoteCommands) return;
    try {
      const commands = await this.api.getRemoteCommands(this.agentId);
      if (!commands || commands.length === 0) return;
      for (const cmd of commands) {
        try {
          this.db.log('info', 'remote-cmd', `Executing ${cmd.command_type}`, { id: cmd.id });
          const result = await this.remoteCommands.execute(cmd.command_type, cmd.payload, null);
          await this.api.updateRemoteCommandStatus(
            cmd.id,
            result.success ? 'completed' : 'failed',
            result.result || null,
            result.error || null,
          );
        } catch (err) {
          this.db.log('error', 'remote-cmd', `Command ${cmd.id} failed: ${err.message}`);
          await this.api.updateRemoteCommandStatus(cmd.id, 'failed', null, err.message);
        }
      }
    } catch { /* silent */ }
  }

  // === v4.4.0: Topology discovery ===

  async _captureTopology() {
    try {
      const knownIPs = this.db.getKnownIPs();
      // Filtra solo dispositivi candidati a essere switch/router/AP
      // Per semplicità usiamo i primi 10 IP noti; in futuro: detect tramite sysServices
      const candidates = knownIPs.slice(0, 10);
      if (candidates.length === 0) return;
      const snapshot = await buildTopologySnapshot(candidates, this.config.communities?.[0] || 'public');
      if (snapshot.edge_count === 0) return;
      this.db.log('info', 'topology', `Topology snapshot: ${snapshot.node_count} nodes, ${snapshot.edge_count} edges`);
      // Push snapshot via heartbeat extra-payload (opzionale: dedicato endpoint futuro)
      this.db.enqueueHeartbeat(this.agentId, {
        hostname: os.hostname(),
        agent_version: APP_VERSION,
        discovered_printers: [],
        topology: snapshot,
      });
    } catch (err) {
      this.db.log('warn', 'topology', `Topology capture failed: ${err.message}`);
    }
  }

  // === v4.4.0: Traffic anomalies ===

  _onTrafficAnomalies(anomalies) {
    if (!anomalies || anomalies.length === 0) return;
    for (const a of anomalies) {
      this.db.log('warn', 'traffic', a.message, a);
    }
    // Push tramite MQTT se possibile, altrimenti enqueue come alert
    if (this.mqttClient && this.mqttClient.connected) {
      this.mqttClient.publishAlerts(anomalies.map(a => ({
        ip_address: a.source_ip,
        type: a.type,
        severity: a.severity,
        message: a.message,
        details: a,
      }))).catch(() => {});
    }
  }

  _stopAll() {
    if (this.discoveryEngine) { this.discoveryEngine.stop(); this.discoveryEngine = null; }
    if (this.mqttClient) { this.mqttClient.disconnect(); this.mqttClient = null; }
    if (this.statsEngine) { this.statsEngine.stop(); this.statsEngine = null; }
    if (this.scanScheduler) { this.scanScheduler.stop(); this.scanScheduler = null; }
    if (this.proxyModule) { this.proxyModule = null; }
    if (this.logStreamer) { this.logStreamer.stop(); this.logStreamer = null; }
    if (this.trafficDetector) { this.trafficDetector.stop(); this.trafficDetector = null; }
    if (this.remoteCommandsTimer) { clearInterval(this.remoteCommandsTimer); this.remoteCommandsTimer = null; }
    if (this.remoteCommands && typeof this.remoteCommands.shutdown === 'function') {
      try { this.remoteCommands.shutdown(); } catch {}
    }
    if (this.topologyTimer) { clearInterval(this.topologyTimer); this.topologyTimer = null; }

    if (this.scanTimer) { clearInterval(this.scanTimer); this.scanTimer = null; }
    if (this.heartbeatTimer) { clearInterval(this.heartbeatTimer); this.heartbeatTimer = null; }
    if (this.proxyTimer) { clearInterval(this.proxyTimer); this.proxyTimer = null; }
    if (this.configReloadTimer) { clearInterval(this.configReloadTimer); this.configReloadTimer = null; }
    if (this.dbCleanupTimer) { clearInterval(this.dbCleanupTimer); this.dbCleanupTimer = null; }
    if (this.syncWorker) { this.syncWorker.stop(); this.syncWorker = null; }
    if (this.updateChecker) { this.updateChecker.stop(); this.updateChecker = null; }
    // v4.9.0 hardening teardown
    if (this.securityReporter) { this.securityReporter.stop(); this.securityReporter = null; }
  }

  async _sendHeartbeat() {
    if (!this.agentId) return;
    this.db.enqueueHeartbeat(this.agentId, {
      hostname: os.hostname(),
      os_info: `${os.platform()} ${os.release()} (${os.arch()})`,
      agent_version: APP_VERSION,
      discovered_printers: [],
      health: this._getHealthMetrics(),
    });
  }

  _startProxyPolling() {
    if (this.proxyTimer) clearInterval(this.proxyTimer);
    this._proxyPollInterval = 5000;
    this._proxyEmptyPolls = 0;
    this.proxyTimer = setInterval(() => this._pollProxy(), this._proxyPollInterval);
  }

  _send(event, data) {
    if (this._sendToConsole) this._sendToConsole({ event, data });
  }

  async shutdown() {
    if (this.isScanning) {
      this.db.log('warn', 'service', 'Shutdown during active scan — marking session as interrupted');
    }

    // Drain MQTT queue
    if (this.mqttClient && this.mqttClient.connected) {
      try { await this.mqttClient._flushQueue(); } catch { /* ok */ }
    }

    // Drain sync worker
    if (this.syncWorker) {
      try { await this.syncWorker.drain(); } catch { /* ok */ }
    }

    // Last security report before quitting (best-effort)
    if (this.securityReporter) {
      try { await this.securityReporter.sendReport(); } catch { /* ok */ }
    }

    this._stopAll();

    // v4.9.0 — wipe sensitive memory and tokens
    if (this.bridgeTokens) { try { this.bridgeTokens.destroy(); } catch {} }
    if (this.secureMemory) { try { this.secureMemory.destroy(); } catch {} }
    if (this.throttler) { try { this.throttler.destroy(); } catch {} }

    this.db.close();
  }
}

module.exports = { AgentService, APP_VERSION };
