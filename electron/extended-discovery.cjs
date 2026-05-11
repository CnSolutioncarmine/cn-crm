/**
 * Extended Discovery — Orchestratore Sprint 4 (Group C)
 * Combina ONVIF (camere), SIP (VoIP), UPS-MIB, NAS, Switch, IoT.
 * Restituisce snapshot unificato per `discovered_non_printer_devices`.
 */
const { OnvifDiscovery } = require('./onvif-discovery.cjs');
const { SipVoipScanner } = require('./sip-voip-scanner.cjs');
const { UpsMonitor } = require('./ups-monitor.cjs');
const { NasServerMonitor } = require('./nas-server-monitor.cjs');
const { SwitchPortMonitor } = require('./switch-port-monitor.cjs');
const { IotGenericScanner } = require('./iot-generic-scanner.cjs');

function expandSubnet(cidrOrRange) {
  if (!cidrOrRange) return [];
  if (cidrOrRange.includes('/')) {
    const [base, maskStr] = cidrOrRange.split('/');
    const mask = parseInt(maskStr, 10);
    if (mask < 16 || mask > 30) return [];
    const parts = base.split('.').map(Number);
    const ips = [];
    if (mask === 24) {
      for (let i = 1; i <= 254; i++) ips.push(`${parts[0]}.${parts[1]}.${parts[2]}.${i}`);
    } else if (mask === 23) {
      for (let octet3 = parts[2]; octet3 <= parts[2] + 1; octet3++) {
        for (let i = 1; i <= 254; i++) ips.push(`${parts[0]}.${parts[1]}.${octet3}.${i}`);
      }
    } else {
      for (let i = 1; i <= 254; i++) ips.push(`${parts[0]}.${parts[1]}.${parts[2]}.${i}`);
    }
    return ips;
  }
  return [cidrOrRange];
}

class ExtendedDiscovery {
  constructor(service) {
    this.service = service;
    this.onvif = new OnvifDiscovery();
    this.sip = new SipVoipScanner();
    this.ups = new UpsMonitor();
    this.nas = new NasServerMonitor();
    this.switchMon = new SwitchPortMonitor();
    this.iot = new IotGenericScanner();
  }

  async run({ subnet, ips, modules = ['onvif', 'sip', 'ups', 'nas', 'switch', 'iot'], community = 'public' } = {}) {
    let candidateIps = Array.isArray(ips) && ips.length > 0 ? ips : expandSubnet(subnet);
    // whitelist filter
    if (this.service?.whitelist?.isAllowed) {
      candidateIps = candidateIps.filter((ip) => this.service.whitelist.isAllowed(ip));
    }

    const startedAt = Date.now();
    const result = {
      started_at: new Date(startedAt).toISOString(),
      subnet,
      modules_run: modules,
      ip_count: candidateIps.length,
      devices: [],
      errors: [],
    };

    if (modules.includes('onvif')) {
      try {
        const r = await this.onvif.discover({ timeout_ms: 5000 });
        for (const d of r.devices || []) {
          result.devices.push({ category: 'ip_camera', ...d });
        }
      } catch (e) { result.errors.push({ module: 'onvif', error: e.message }); }
    }

    if (modules.includes('sip')) {
      try {
        const r = await this.sip.scanRange(candidateIps);
        for (const d of r.devices || []) {
          result.devices.push({ category: 'voip', ...d });
        }
      } catch (e) { result.errors.push({ module: 'sip', error: e.message }); }
    }

    if (modules.includes('ups')) {
      try {
        const r = await this.ups.scanRange(candidateIps, { community });
        for (const d of r.devices || []) {
          result.devices.push({ category: 'ups', ...d });
        }
      } catch (e) { result.errors.push({ module: 'ups', error: e.message }); }
    }

    if (modules.includes('nas')) {
      try {
        const r = await this.nas.scanRange(candidateIps);
        for (const d of r.devices || []) {
          result.devices.push({ category: 'nas', ...d });
        }
      } catch (e) { result.errors.push({ module: 'nas', error: e.message }); }
    }

    if (modules.includes('switch')) {
      try {
        // switch query è pesante: limita a IP esplicitamente passati o gateway/.1
        const switchIps = ips && ips.length > 0
          ? ips
          : candidateIps.filter((ip) => ip.endsWith('.1') || ip.endsWith('.254'));
        for (const ip of switchIps.slice(0, 20)) {
          const r = await this.switchMon.query(ip, { community });
          if (r.supported) result.devices.push({ category: 'switch', ...r });
        }
      } catch (e) { result.errors.push({ module: 'switch', error: e.message }); }
    }

    if (modules.includes('iot')) {
      try {
        const r = await this.iot.scanRange(candidateIps);
        for (const d of r.devices || []) {
          result.devices.push({ category: d.type || 'iot', ...d });
        }
      } catch (e) { result.errors.push({ module: 'iot', error: e.message }); }
    }

    result.completed_at = new Date().toISOString();
    result.duration_ms = Date.now() - startedAt;
    result.device_count = result.devices.length;

    // Push to backend (discovered_non_printer_devices)
    if (this.service?.api?.upsertDiscoveredDevices) {
      try {
        await this.service.api.upsertDiscoveredDevices(result.devices);
      } catch (e) {
        result.errors.push({ module: 'persist', error: e.message });
      }
    }

    return result;
  }
}

module.exports = { ExtendedDiscovery };
