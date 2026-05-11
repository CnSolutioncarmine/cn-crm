/**
 * Device Fingerprinting — Identificazione univoca stampanti multilivello
 * 
 * Priorità:
 * 1. serial_normalizzato (confidence 100)
 * 2. serial + vendor + model (confidence 95)
 * 3. MAC address (confidence 85)
 * 4. hostname / sysName (confidence 60)
 * 5. IP come fallback temporaneo (confidence 30)
 */

class DeviceFingerprint {
  /**
   * Genera un fingerprint composito per un device
   * @returns {{ deviceId: string, fingerprint: string, confidence: number, source: string }}
   */
  static resolve(agentId, device) {
    const serial = this.normalizeSerial(device.serial);
    const mac = this.normalizeMAC(device.macAddress);
    const brand = (device.brand || '').toLowerCase().trim();
    const model = (device.model || '').trim();
    const hostname = (device.hostname || '').trim();
    const sysName = (device.sysName || device.hostname || '').trim();

    // 1. Serial-based (strongest)
    if (serial && serial.length > 3) {
      return {
        deviceId: `agent-serial-${serial}`,
        fingerprint: `serial:${serial}|brand:${brand}|model:${model}`,
        confidence: 100,
        source: 'serial',
      };
    }

    // 2. Serial + vendor + model (for short/ambiguous serials)
    if (serial && serial.length > 1 && brand && model) {
      const compositeKey = `${serial}-${brand}-${model}`.replace(/\s+/g, '_').toLowerCase();
      return {
        deviceId: `agent-composite-${compositeKey}`,
        fingerprint: `serial:${serial}|brand:${brand}|model:${model}`,
        confidence: 95,
        source: 'serial_vendor_model',
      };
    }

    // 3. MAC address
    if (mac && mac.length >= 12) {
      return {
        deviceId: `agent-mac-${mac}`,
        fingerprint: `mac:${mac}|brand:${brand}|model:${model}`,
        confidence: 85,
        source: 'mac_address',
      };
    }

    // 4. Hostname / sysName
    if (hostname && hostname.length > 3 && !hostname.match(/^[\d.]+$/)) {
      const hostnameKey = hostname.replace(/\s+/g, '_').toLowerCase();
      return {
        deviceId: `agent-host-${hostnameKey}`,
        fingerprint: `hostname:${hostname}|brand:${brand}`,
        confidence: 60,
        source: 'hostname',
      };
    }

    // 5. IP fallback (least reliable)
    return {
      deviceId: `agent-${agentId}-${device.ip || 'unknown'}`,
      fingerprint: `ip:${device.ip}|brand:${brand}|model:${model}`,
      confidence: 30,
      source: 'ip_fallback',
    };
  }

  /**
   * Normalize serial number: trim, uppercase, remove common garbage
   */
  static normalizeSerial(serial) {
    if (!serial) return null;
    let s = serial.toString().trim().toUpperCase();
    // Remove common garbage patterns
    s = s.replace(/[\x00-\x1f\x7f]/g, ''); // control chars
    s = s.replace(/^[.\s]+|[.\s]+$/g, ''); // trim dots/spaces
    // Filter out obviously invalid serials
    if (s.length < 2) return null;
    if (/^(NONE|N\/A|UNKNOWN|0+|X+|\.+)$/i.test(s)) return null;
    return s;
  }

  /**
   * Normalize MAC address to uppercase hex without separators
   */
  static normalizeMAC(mac) {
    if (!mac) return null;
    const cleaned = mac.toString().replace(/[^0-9a-fA-F]/g, '').toUpperCase();
    if (cleaned.length !== 12) return null;
    if (/^0{12}$/.test(cleaned) || /^F{12}$/i.test(cleaned)) return null;
    return cleaned;
  }

  /**
   * Check if two devices are likely the same
   */
  static isSameDevice(d1, d2) {
    const s1 = this.normalizeSerial(d1.serial);
    const s2 = this.normalizeSerial(d2.serial);
    if (s1 && s2 && s1 === s2) return true;

    const m1 = this.normalizeMAC(d1.macAddress);
    const m2 = this.normalizeMAC(d2.macAddress);
    if (m1 && m2 && m1 === m2) return true;

    return false;
  }
}

module.exports = { DeviceFingerprint };
