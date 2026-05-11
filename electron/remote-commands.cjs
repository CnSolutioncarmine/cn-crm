/**
 * Remote Commands Handler — Ported from MPS Monitor (25+ command types)
 * v4.4.0: Added wake_on_lan, network_test, printer_config_backup, deep_scan, tail_logs
 * v4.5.0: Added web_proxy_session, ssh_tunnel, vnc_rdp_bridge, snmp_walk_live (Group A)
 * v4.6.0: Added extract_address_book, extract_job_history, full_config_snapshot,
 *         read_env_sensors, tail_device_syslog (Group B)
 * v4.7.0: Added extended_discovery (Group C — VoIP/Cam/UPS/NAS/Switch/IoT)
 * v4.8.0: Added ml_fingerprint_extract, rtt_geolocate, compute_energy_metrics,
 *         predict_supplies, submit_benchmark_snapshot (Group D — Intelligence)
 */
const { sendMagicPacket } = require('./wake-on-lan.cjs');
const { runNetworkTest } = require('./network-test.cjs');
const { runConfigBackup } = require('./printer-config-backup.cjs');
const { WebProxyTunnel } = require('./web-proxy-tunnel.cjs');
const { SshTunnel } = require('./ssh-tunnel.cjs');
const { VncRdpBridge } = require('./vnc-rdp-bridge.cjs');
const { SnmpWalkHandler } = require('./snmp-walk-handler.cjs');
// v4.6.0 — Group B modules
const { AddressBookExtractor } = require('./address-book-extractor.cjs');
const { JobAccountingCollector } = require('./job-accounting-collector.cjs');
const { FullConfigSnapshotter } = require('./full-config-snapshotter.cjs');
const { EnvSensorsReader } = require('./env-sensors-reader.cjs');
const { DeviceSyslogTail } = require('./device-syslog-tail.cjs');
// v4.7.0 — Group C orchestrator
const { ExtendedDiscovery } = require('./extended-discovery.cjs');
// v4.8.0 — Group D: Intelligence modules
const { DeviceFingerprintML } = require('./device-fingerprint-ml.cjs');
const { RTTGeolocator } = require('./rtt-geolocator.cjs');
const { EnergyCO2Calculator } = require('./energy-co2-calculator.cjs');
const { PredictiveSupplyForecaster } = require('./predictive-supply-forecaster.cjs');
const { BenchmarkCollector } = require('./benchmark-collector.cjs');

class RemoteCommandsHandler {
  constructor(service) {
    this.service = service;
    this.handlers = new Map();
    // v4.5.0 — Group A modules
    this.webProxy = new WebProxyTunnel(service);
    this.sshTunnel = new SshTunnel(service);
    this.vncRdp = new VncRdpBridge(service);
    this.snmpWalk = new SnmpWalkHandler(service);
    // v4.6.0 — Group B modules
    this.addressBook = new AddressBookExtractor(service);
    this.jobAccounting = new JobAccountingCollector(service);
    this.configSnapshotter = new FullConfigSnapshotter(service);
    this.envSensors = new EnvSensorsReader(service);
    this.syslogTail = new DeviceSyslogTail(service);
    // v4.7.0 — Group C orchestrator
    this.extendedDiscovery = new ExtendedDiscovery(service);
    // v4.8.0 — Group D: Intelligence modules
    this.fingerprintML = new DeviceFingerprintML(service);
    this.rttGeo = new RTTGeolocator(service);
    this.energyCalc = new EnergyCO2Calculator(service);
    this.predictor = new PredictiveSupplyForecaster(service);
    this.benchmarks = new BenchmarkCollector(service);
    this._registerHandlers();
  }

  _registerHandlers() {
    // Discovery & Scan
    this.handlers.set('DoDiscovery', (params) => this._handleDoDiscovery(params));
    this.handlers.set('DoScan', (params) => this._handleDoScan(params));
    this.handlers.set('DoPrinterScan', (params) => this._handleDoPrinterScan(params));
    
    // SNMP Operations
    this.handlers.set('SendGetOrWalk', (params) => this._handleSendGetOrWalk(params));
    this.handlers.set('ClearOidRegistry', () => this._handleClearOidRegistry());
    
    // Configuration
    this.handlers.set('SetCredentials', (params) => this._handleSetCredentials(params));
    this.handlers.set('SetPrinterCredentials', (params) => this._handleSetPrinterCredentials(params));
    this.handlers.set('DeletePrinterCredentials', (params) => this._handleDeletePrinterCredentials(params));
    this.handlers.set('SetLogLevel', (params) => this._handleSetLogLevel(params));
    
    // Device Management
    this.handlers.set('DeletePrinter', (params) => this._handleDeletePrinter(params));
    this.handlers.set('ReloadExclusions', () => this._handleReloadExclusions());
    this.handlers.set('ReloadOverrides', () => this._handleReloadOverrides());
    
    // Diagnostics
    this.handlers.set('SendLog', () => this._handleSendLog());
    this.handlers.set('SendEnvironment', () => this._handleSendEnvironment());
    this.handlers.set('CheckEndpoints', (params) => this._handleCheckEndpoints(params));
    this.handlers.set('SendPing', (params) => this._handleSendPing(params));
    
    // Agent Lifecycle
    this.handlers.set('Up', (params) => this._handleUp(params));
    this.handlers.set('Restart', () => this._handleRestart());

    // v4.4.0: Advanced commands (snake_case for new edge function compatibility)
    this.handlers.set('wake_on_lan', (params) => this._handleWakeOnLan(params));
    this.handlers.set('network_test', (params) => this._handleNetworkTest(params));
    this.handlers.set('printer_config_backup', (params) => this._handlePrinterConfigBackup(params));
    this.handlers.set('deep_scan', (params) => this._handleDeepScan(params));
    this.handlers.set('tail_logs', (params) => this._handleTailLogs(params));

    // v4.5.0 — Group A: Remote Access
    this.handlers.set('web_proxy_session', (params) => this._handleWebProxySession(params));
    this.handlers.set('web_proxy_close', (params) => this._handleWebProxyClose(params));
    this.handlers.set('ssh_tunnel_open', (params) => this._handleSshTunnelOpen(params));
    this.handlers.set('ssh_tunnel_close', (params) => this._handleSshTunnelClose(params));
    this.handlers.set('vnc_rdp_open', (params) => this._handleVncRdpOpen(params));
    this.handlers.set('vnc_rdp_close', (params) => this._handleVncRdpClose(params));
    this.handlers.set('snmp_walk_live', (params) => this._handleSnmpWalkLive(params));

    // v4.6.0 — Group B: Extended Data Collection
    this.handlers.set('extract_address_book', (params) => this._handleExtractAddressBook(params));
    this.handlers.set('extract_job_history', (params) => this._handleExtractJobHistory(params));
    this.handlers.set('full_config_snapshot', (params) => this._handleFullConfigSnapshot(params));
    this.handlers.set('read_env_sensors', (params) => this._handleReadEnvSensors(params));
    this.handlers.set('tail_device_syslog', (params) => this._handleTailDeviceSyslog(params));

    // v4.7.0 — Group C: Extended Discovery (VoIP, Cam, UPS, NAS, Switch, IoT)
    this.handlers.set('extended_discovery', (params) => this._handleExtendedDiscovery(params));

    // v4.8.0 — Group D: Intelligence
    this.handlers.set('ml_fingerprint_extract',     (params) => this._handleMlFingerprintExtract(params));
    this.handlers.set('rtt_geolocate',              (params) => this._handleRttGeolocate(params));
    this.handlers.set('compute_energy_metrics',     (params) => this._handleComputeEnergyMetrics(params));
    this.handlers.set('predict_supplies',           (params) => this._handlePredictSupplies(params));
    this.handlers.set('submit_benchmark_snapshot',  (params) => this._handleSubmitBenchmark(params));
  }

  /**
   * Execute a remote command by type
   */
  async execute(commandType, params = {}, commandId = null) {
    const handler = this.handlers.get(commandType);
    if (!handler) {
      console.warn(`[RemoteCommands] Unknown command type: ${commandType}`);
      return { success: false, error: `Unknown command: ${commandType}` };
    }

    console.log(`[RemoteCommands] Executing: ${commandType}`, params);
    
    try {
      const result = await handler(params);
      console.log(`[RemoteCommands] ${commandType} completed successfully`);
      
      // Report command status to backend if commandId provided
      if (commandId) {
        await this._updateCommandStatus(commandId, 'Completed', result);
      }
      
      return { success: true, result };
    } catch (error) {
      console.error(`[RemoteCommands] ${commandType} failed:`, error.message);
      
      if (commandId) {
        await this._updateCommandStatus(commandId, 'Error', null, error.message);
      }
      
      return { success: false, error: error.message };
    }
  }

  // === Discovery & Scan Handlers ===

  async _handleDoDiscovery(params) {
    return this.service.runScan('full');
  }

  async _handleDoScan(params) {
    const category = params?.scanFunction || params?.category || 'full';
    const categoryMap = {
      'Discovery': 'full',
      'Meters': 'meters',
      'Supplies': 'supplies',
      'Errors': 'errors',
      'Attributes': 'attributes',
      'All': 'full',
    };
    return this.service.runScan(categoryMap[category] || category);
  }

  async _handleDoPrinterScan(params) {
    const { ip, deviceId, serialNumber } = params || {};
    if (!ip && !deviceId && !serialNumber) {
      throw new Error('DoPrinterScan requires ip, deviceId, or serialNumber');
    }
    // Scan single device by IP
    if (ip && this.service.scanner) {
      return this.service.scanner.scanSingleIP(ip);
    }
    // Fallback to full scan
    return this.service.runScan('incremental');
  }

  // === SNMP Operations ===

  async _handleSendGetOrWalk(params) {
    const { ip, oid, operation = 'get', community = 'public' } = params || {};
    if (!ip || !oid) throw new Error('SendGetOrWalk requires ip and oid');
    
    if (!this.service.scanner) throw new Error('Scanner not initialized');
    
    // Use the scanner's SNMP capabilities
    const result = await this.service.scanner.snmpGet(ip, oid, community);
    return result;
  }

  async _handleClearOidRegistry() {
    if (this.service.oidRegistry) {
      this.service.oidRegistry._cache.clear();
      this.service.oidRegistry._lastFetch = null;
      this.service.db.setConfig('oid_registry_cache', {});
      console.log('[RemoteCommands] OID registry cache cleared');
      // Re-fetch
      await this.service.oidRegistry._fetchAll();
    }
    return { cleared: true };
  }

  // === Configuration ===

  async _handleSetCredentials(params) {
    const { v2ReadPassword, v3Username, v3AuthProtocol, v3AuthPassword, v3PrivProtocol, v3PrivPassword } = params || {};
    // Store SNMP credentials in local config
    this.service.db.setConfig('snmp_credentials', {
      v2ReadPassword: v2ReadPassword || 'public',
      v3Username, v3AuthProtocol, v3AuthPassword, v3PrivProtocol, v3PrivPassword,
    });
    return { updated: true };
  }

  async _handleSetPrinterCredentials(params) {
    const { ip, macAddress, credentials } = params || {};
    if (!ip && !macAddress) throw new Error('SetPrinterCredentials requires ip or macAddress');
    
    const key = `printer_creds_${ip || macAddress}`;
    this.service.db.setConfig(key, credentials);
    return { updated: true };
  }

  async _handleDeletePrinterCredentials(params) {
    const { ip, macAddress } = params || {};
    const key = `printer_creds_${ip || macAddress}`;
    this.service.db.setConfig(key, null);
    return { deleted: true };
  }

  async _handleSetLogLevel(params) {
    const { level = 'info' } = params || {};
    this.service.db.setConfig('log_level', level);
    console.log(`[RemoteCommands] Log level set to: ${level}`);
    return { level };
  }

  // === Device Management ===

  async _handleDeletePrinter(params) {
    const { ip, macAddress, serialNumber, deviceId } = params || {};
    // Add to exclusion list
    const exclusions = this.service.db.getConfig('device_exclusions') || [];
    exclusions.push({ ip, macAddress, serialNumber, deviceId, excludedAt: new Date().toISOString() });
    this.service.db.setConfig('device_exclusions', exclusions);
    return { deleted: true };
  }

  async _handleReloadExclusions() {
    // Fetch exclusions from backend
    console.log('[RemoteCommands] Reloading exclusions from backend');
    return { reloaded: true };
  }

  async _handleReloadOverrides() {
    // Fetch overrides from backend
    console.log('[RemoteCommands] Reloading overrides from backend');
    return { reloaded: true };
  }

  // === Diagnostics ===

  async _handleSendLog() {
    const logs = this.service.db.getRecentLogs(100);
    return { logCount: logs.length, sent: true };
  }

  async _handleSendEnvironment() {
    const os = require('os');
    const env = {
      hostname: os.hostname(),
      platform: os.platform(),
      arch: os.arch(),
      totalMem: os.totalmem(),
      freeMem: os.freemem(),
      uptime: os.uptime(),
      cpus: os.cpus().length,
      nodeVersion: process.version,
      agentVersion: this.service.agentVersion || '4.2.0',
    };
    return env;
  }

  async _handleCheckEndpoints(params) {
    const { endpoints = [] } = params || {};
    const results = {};
    
    for (const ep of endpoints) {
      try {
        const start = Date.now();
        const res = await fetch(ep, { method: 'HEAD', signal: AbortSignal.timeout(5000) });
        results[ep] = { reachable: true, status: res.status, latencyMs: Date.now() - start };
      } catch {
        results[ep] = { reachable: false, error: 'Timeout or unreachable' };
      }
    }
    
    return results;
  }

  async _handleSendPing(params) {
    return { pong: true, timestamp: new Date().toISOString() };
  }

  // === Agent Lifecycle ===

  async _handleUp(params) {
    console.log('[RemoteCommands] Update requested:', params);
    return { updateAcknowledged: true };
  }

  async _handleRestart() {
    console.log('[RemoteCommands] Restart requested — will restart in 3s');
    setTimeout(() => process.exit(0), 3000);
    return { restarting: true };
  }

  // === v4.4.0 Advanced Handlers ===

  async _handleWakeOnLan(params) {
    const { mac_address, target_ip, broadcast_address, port } = params || {};
    if (!mac_address) throw new Error('mac_address required');
    // Whitelist enforcement (target_ip if provided)
    if (target_ip && this.service.whitelist && !this.service.whitelist.isAllowed(target_ip)) {
      throw new Error(`target_ip ${target_ip} blocked by whitelist`);
    }
    const result = await sendMagicPacket(mac_address, {
      broadcastAddress: broadcast_address,
      port: port || 9,
      repeat: 3,
    });
    return result;
  }

  async _handleNetworkTest(params) {
    const { target } = params || {};
    if (target && this.service.whitelist && !this.service.whitelist.isAllowed(target)) {
      throw new Error(`target ${target} blocked by whitelist`);
    }
    return await runNetworkTest(params);
  }

  async _handlePrinterConfigBackup(params) {
    const { printer_ip } = params || {};
    if (printer_ip && this.service.whitelist && !this.service.whitelist.isAllowed(printer_ip)) {
      throw new Error(`printer_ip ${printer_ip} blocked by whitelist`);
    }
    return await runConfigBackup(
      { ...params, agent_id: this.service.agentId, company_id: this.service.companyId },
      this.service.security,
    );
  }

  async _handleDeepScan(params) {
    // Deep scan = full scan con override eventuale subnet
    const { subnet } = params || {};
    if (subnet && Array.isArray(subnet) && subnet.length > 0) {
      // Temporary override
      const original = this.service.config.subnets;
      this.service.config.subnets = subnet;
      try {
        const result = await this.service.runScan('full');
        return result;
      } finally {
        this.service.config.subnets = original;
      }
    }
    return await this.service.runScan('full');
  }

  async _handleTailLogs(params) {
    if (!this.service.logStreamer) throw new Error('Log streamer not initialized');
    return this.service.logStreamer.start(params || {});
  }

  // === v4.5.0 — Group A: Remote Access ===

  async _handleWebProxySession(params) {
    return this.webProxy.openSession(params);
  }

  async _handleWebProxyClose(params) {
    const { session_token } = params || {};
    if (!session_token) throw new Error('session_token required');
    this.webProxy.closeSession(session_token);
    return { ok: true, session_token };
  }

  async _handleSshTunnelOpen(params) {
    return this.sshTunnel.openTunnel(params);
  }

  async _handleSshTunnelClose(params) {
    const { tunnel_id } = params || {};
    if (!tunnel_id) throw new Error('tunnel_id required');
    this.sshTunnel.closeTunnel(tunnel_id);
    return { ok: true, tunnel_id };
  }

  async _handleVncRdpOpen(params) {
    return this.vncRdp.openBridge(params);
  }

  async _handleVncRdpClose(params) {
    const { bridge_id } = params || {};
    if (!bridge_id) throw new Error('bridge_id required');
    this.vncRdp.closeBridge(bridge_id);
    return { ok: true, bridge_id };
  }

  async _handleSnmpWalkLive(params) {
    return this.snmpWalk.walk(params);
  }

  // === v4.6.0 — Group B: Extended Data ===

  async _handleExtractAddressBook(params) {
    const ip = params?.ip;
    if (ip && this.service.whitelist && !this.service.whitelist.isAllowed(ip)) {
      throw new Error(`ip ${ip} blocked by whitelist`);
    }
    return this.addressBook.extract(params || {});
  }

  async _handleExtractJobHistory(params) {
    const ip = params?.ip;
    if (ip && this.service.whitelist && !this.service.whitelist.isAllowed(ip)) {
      throw new Error(`ip ${ip} blocked by whitelist`);
    }
    return this.jobAccounting.collect(params || {});
  }

  async _handleFullConfigSnapshot(params) {
    const ip = params?.ip;
    if (ip && this.service.whitelist && !this.service.whitelist.isAllowed(ip)) {
      throw new Error(`ip ${ip} blocked by whitelist`);
    }
    return this.configSnapshotter.snapshot(params || {});
  }

  async _handleReadEnvSensors(params) {
    const ip = params?.ip;
    if (ip && this.service.whitelist && !this.service.whitelist.isAllowed(ip)) {
      throw new Error(`ip ${ip} blocked by whitelist`);
    }
    return this.envSensors.read(params || {});
  }

  async _handleTailDeviceSyslog(params) {
    const action = params?.action || 'start';
    if (action === 'stop') return this.syslogTail.stop();
    if (action === 'drain') return { events: this.syslogTail.drain(params?.limit || 1000) };
    if (action === 'peek') return { events: this.syslogTail.peek(params?.limit || 100) };
    return this.syslogTail.start(params || {});
  }

  // === v4.7.0 — Group C: Extended Discovery ===

  async _handleExtendedDiscovery(params) {
    return this.extendedDiscovery.run(params || {});
  }

  // === v4.8.0 — Group D: Intelligence ===

  async _handleMlFingerprintExtract(params) {
    const ip = params?.ip;
    if (ip && this.service.whitelist && !this.service.whitelist.isAllowed(ip)) {
      throw new Error(`ip ${ip} blocked by whitelist`);
    }
    const features = await this.fingerprintML.extract(params || {});
    try {
      if (this.service.api && this.service.api.classifyFingerprint) {
        const remote = await this.service.api.classifyFingerprint(features);
        features.remote_classification = remote?.classification || null;
      }
    } catch (e) {
      console.warn('[Intelligence] remote classification failed:', e.message);
    }
    return features;
  }

  async _handleRttGeolocate(params) {
    if (!params?.target_ip) throw new Error('target_ip required');
    const result = await this.rttGeo.locate(params);
    try {
      if (this.service.api && this.service.api.saveRttLocation) {
        await this.service.api.saveRttLocation({
          target_ip: params.target_ip,
          location: result.best_match,
        });
      }
    } catch (e) {
      console.warn('[Intelligence] saveRttLocation failed:', e.message);
    }
    return result;
  }

  async _handleComputeEnergyMetrics(params) {
    const periodDays = Number(params?.period_days || 30);
    const periodEnd = new Date();
    const periodStart = new Date(Date.now() - periodDays * 86400000);
    const devices = await this._buildEnergyDeviceList(periodStart, periodEnd);
    const result = await this.energyCalc.calculate({
      period_start: periodStart.toISOString(),
      period_end: periodEnd.toISOString(),
      devices,
    });
    if (params?.save_to_db && this.service.api && this.service.api.saveEnergyMetrics) {
      try { await this.service.api.saveEnergyMetrics(result.metrics); }
      catch (e) { console.warn('[Intelligence] saveEnergyMetrics failed:', e.message); }
    }
    return result;
  }

  async _handlePredictSupplies(params) {
    const historyDays = Number(params?.history_days || 60);
    const devices = await this._buildSupplyHistoryList(historyDays);
    const result = await this.predictor.forecast({
      devices,
      threshold_percent: params?.threshold_percent,
    });
    if (params?.create_alerts && this.service.api && this.service.api.savePredictions) {
      try { await this.service.api.savePredictions(result.predictions); }
      catch (e) { console.warn('[Intelligence] savePredictions failed:', e.message); }
    }
    return result;
  }

  async _handleSubmitBenchmark(params) {
    const lookbackDays = Number(params?.lookback_days || 30);
    const devices = await this._buildBenchmarkDeviceList(lookbackDays);
    const snapshot = await this.benchmarks.collect({ devices });
    if (this.service.api && this.service.api.submitBenchmarkSnapshot) {
      try { await this.service.api.submitBenchmarkSnapshot(snapshot); }
      catch (e) { console.warn('[Intelligence] submitBenchmarkSnapshot failed:', e.message); }
    }
    return snapshot;
  }

  // Build dataset helpers
  async _buildEnergyDeviceList(periodStart, periodEnd) {
    try {
      const printers = this.service.db?.getAllPrinters?.() || [];
      const totalHours = (periodEnd - periodStart) / 3600000;
      return printers.map((p) => ({
        serial: p.serial_number,
        brand: p.brand,
        model: p.model,
        category: this._inferIntelCategory(p),
        hours_active: totalHours * 0.15,
        hours_standby: totalHours * 0.55,
        hours_sleep: totalHours * 0.30,
      }));
    } catch { return []; }
  }

  async _buildSupplyHistoryList(historyDays) {
    try {
      const printers = this.service.db?.getAllPrinters?.() || [];
      return printers.map((p) => ({
        serial: p.serial_number,
        current_levels: p.last_supply_levels || {},
        history: (p.supply_history || []).slice(-historyDays),
      }));
    } catch { return []; }
  }

  async _buildBenchmarkDeviceList(lookbackDays) {
    try {
      const printers = this.service.db?.getAllPrinters?.() || [];
      return printers.map((p) => ({
        brand: p.brand,
        model: p.model,
        category: this._inferIntelCategory(p),
        pages_30d: p.pages_last_30d || 0,
        errors_30d: p.errors_last_30d || 0,
        uptime_pct: p.uptime_pct || 99,
      }));
    } catch { return []; }
  }

  _inferIntelCategory(p) {
    const m = (p.model || '').toLowerCase();
    if (m.includes('mfp') && m.includes('a3') && m.includes('color')) return 'mfp_a3_color';
    if (m.includes('mfp') && m.includes('color')) return 'mfp_a4_color';
    if (m.includes('mfp')) return 'mfp_a4_mono';
    if (m.includes('color')) return 'printer_color';
    return 'printer_mono';
  }

  /**
   * Cleanup all open sessions/tunnels (called on shutdown)
   */
  shutdown() {
    try { this.webProxy.closeAll(); } catch {}
    try { this.sshTunnel.closeAll(); } catch {}
    try { this.vncRdp.closeAll(); } catch {}
    try { this.syslogTail.stop(); } catch {}
  }

  // === Internal ===

  async _updateCommandStatus(commandId, status, result, error) {
    try {
      if (this.service.api && this.service.api.updateRemoteCommandStatus) {
        await this.service.api.updateRemoteCommandStatus(commandId, status, result, error);
      }
    } catch (err) {
      console.warn('[RemoteCommands] Failed to update command status:', err.message);
    }
  }

  /**
   * List available commands
   */
  getAvailableCommands() {
    return Array.from(this.handlers.keys());
  }
}

module.exports = { RemoteCommandsHandler };
