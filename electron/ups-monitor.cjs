/**
 * UPS Monitor — SNMP UPS-MIB (RFC 1628) standard
 * Battery charge, runtime, input/output voltage, eventi blackout
 */
const snmp = require('net-snmp');

// UPS-MIB OIDs (RFC 1628)
const UPS_OIDS = {
  manufacturer:   '1.3.6.1.2.1.33.1.1.1.0',
  model:          '1.3.6.1.2.1.33.1.1.2.0',
  software:       '1.3.6.1.2.1.33.1.1.3.0',
  agentSoftware:  '1.3.6.1.2.1.33.1.1.4.0',
  upsName:        '1.3.6.1.2.1.33.1.1.5.0',
  attachedDevices:'1.3.6.1.2.1.33.1.1.6.0',
  // Battery
  batteryStatus:    '1.3.6.1.2.1.33.1.2.1.0',  // 1=unknown,2=normal,3=low,4=depleted
  secondsOnBattery: '1.3.6.1.2.1.33.1.2.2.0',
  estMinutesRemaining: '1.3.6.1.2.1.33.1.2.3.0',
  estChargeRemaining:  '1.3.6.1.2.1.33.1.2.4.0', // %
  batteryVoltage:   '1.3.6.1.2.1.33.1.2.5.0',  // 0.1V
  batteryCurrent:   '1.3.6.1.2.1.33.1.2.6.0',  // 0.1A
  batteryTemperature:'1.3.6.1.2.1.33.1.2.7.0', // °C
  // Input
  inputLineBads:    '1.3.6.1.2.1.33.1.3.1.0',
  // Output
  outputSource:     '1.3.6.1.2.1.33.1.4.1.0',  // 1=other,2=none,3=normal,4=bypass,5=battery,6=booster,7=reducer
  outputFrequency:  '1.3.6.1.2.1.33.1.4.2.0',  // 0.1Hz
  // Alarms
  alarmsPresent:    '1.3.6.1.2.1.33.1.6.1.0',
};

const BATTERY_STATUS_MAP = { 1: 'unknown', 2: 'normal', 3: 'low', 4: 'depleted' };
const OUTPUT_SOURCE_MAP = {
  1: 'other', 2: 'none', 3: 'normal', 4: 'bypass',
  5: 'battery', 6: 'booster', 7: 'reducer',
};

function snmpGetMulti(ip, oids, community = 'public', timeout = 4000) {
  return new Promise((resolve) => {
    const session = snmp.createSession(ip, community, { timeout, retries: 1 });
    session.get(oids, (err, varbinds) => {
      try { session.close(); } catch {}
      if (err) return resolve({ error: err.message });
      const out = {};
      for (const vb of varbinds) {
        if (snmp.isVarbindError(vb)) continue;
        const value = Buffer.isBuffer(vb.value) ? vb.value.toString('utf8').replace(/\u0000+$/g, '') : vb.value;
        out[vb.oid] = value;
      }
      resolve({ values: out });
    });
  });
}

class UpsMonitor {
  async query(ip, { community = 'public' } = {}) {
    const oids = Object.values(UPS_OIDS);
    const { values, error } = await snmpGetMulti(ip, oids, community);
    if (error) return { ip, error, supported: false };

    const get = (key) => values[UPS_OIDS[key]];
    const charge = get('estChargeRemaining');
    const minutes = get('estMinutesRemaining');
    const status = get('batteryStatus');
    const source = get('outputSource');

    const responsive = charge !== undefined || status !== undefined;
    if (!responsive) return { ip, supported: false };

    return {
      ip,
      supported: true,
      manufacturer: String(get('manufacturer') || '').trim(),
      model: String(get('model') || '').trim(),
      ups_name: String(get('upsName') || '').trim(),
      software_version: String(get('software') || '').trim(),
      battery: {
        status: BATTERY_STATUS_MAP[status] || 'unknown',
        charge_percent: Number(charge) || null,
        minutes_remaining: Number(minutes) || null,
        seconds_on_battery: Number(get('secondsOnBattery')) || 0,
        voltage: get('batteryVoltage') ? Number(get('batteryVoltage')) / 10 : null,
        current_a: get('batteryCurrent') ? Number(get('batteryCurrent')) / 10 : null,
        temperature_c: Number(get('batteryTemperature')) || null,
      },
      input: {
        line_bads: Number(get('inputLineBads')) || 0,
      },
      output: {
        source: OUTPUT_SOURCE_MAP[source] || 'unknown',
        frequency_hz: get('outputFrequency') ? Number(get('outputFrequency')) / 10 : null,
      },
      alarms_present: Number(get('alarmsPresent')) || 0,
      queried_at: new Date().toISOString(),
    };
  }

  async scanRange(ips = [], opts = {}) {
    const found = [];
    for (const ip of ips) {
      try {
        const r = await this.query(ip, opts);
        if (r.supported) found.push(r);
      } catch {}
    }
    return { devices: found, scanned_ips: ips.length, scanned_at: new Date().toISOString() };
  }
}

module.exports = { UpsMonitor };
