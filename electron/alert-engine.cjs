/**
 * Alert Engine — Motore alert avanzato lato agent
 * Genera alert locali basati sulle letture, poi sincronizzati al backend.
 * Il backend applica le regole configurabili e gestisce deduplicazione + ticket.
 * v3.0.1: Local cooldown deduplication to prevent alert flooding
 */

class AlertEngine {
  constructor(localDb) {
    this.db = localDb;
    // Default cooldown: 60 minutes per alert type+device combo
    this.cooldownMinutes = 60;
  }

  /**
   * Analizza una lettura e genera alert locali
   * @param {Object} reading - Lettura device
   * @param {Object} previousReading - Lettura precedente (dal DB locale)
   * @returns {Array} Lista di alert da inviare
   */
  evaluate(reading, previousReading) {
    const alerts = [];

    // === TONER ALERTS ===
    const tonerChecks = [
      { color: 'black', field: 'toner_black', label: 'Nero' },
      { color: 'black_2', field: 'toner_black_2', label: 'Nero 2 (BK2)' },
      { color: 'cyan', field: 'toner_cyan', label: 'Ciano' },
      { color: 'magenta', field: 'toner_magenta', label: 'Magenta' },
      { color: 'yellow', field: 'toner_yellow', label: 'Giallo' },
    ];

    for (const t of tonerChecks) {
      const level = reading[t.field];
      if (level == null) continue;

      if (level <= 5) {
        this._addWithCooldown(alerts, 'toner_critical', 'critical', reading,
          `Toner ${t.label} critico: ${level}%`,
          { toner_color: t.color, level, source: reading.data_source || 'snmp_rfc' }
        );
      } else if (level <= 10) {
        this._addWithCooldown(alerts, 'toner_low', 'warning', reading,
          `Toner ${t.label} basso: ${level}%`,
          { toner_color: t.color, level, source: reading.data_source || 'snmp_rfc' }
        );
      }
    }

    // === WASTE TONER ===
    // waste_toner represents remaining capacity: high = good (empty container), low = bad (full container)
    // For Epson: 96% = completely empty, 0% = completely full
    if (reading.waste_toner != null && reading.waste_toner <= 10) {
      this._addWithCooldown(alerts, 'waste_full', 'critical', reading,
        `Vaschetta recupero quasi piena: capacità residua ${reading.waste_toner}%`,
        { level: reading.waste_toner }
      );
    } else if (reading.waste_toner != null && reading.waste_toner <= 25) {
      this._addWithCooldown(alerts, 'waste_full', 'warning', reading,
        `Vaschetta recupero in esaurimento: capacità residua ${reading.waste_toner}%`,
        { level: reading.waste_toner }
      );
    }

    // === DRUM ALERTS ===
    const drumChecks = [
      { color: 'black', field: 'drum_black' },
      { color: 'cyan', field: 'drum_cyan' },
      { color: 'magenta', field: 'drum_magenta' },
      { color: 'yellow', field: 'drum_yellow' },
    ];

    for (const d of drumChecks) {
      const level = reading[d.field];
      if (level != null && level <= 10) {
        this._addWithCooldown(alerts, 'drum_low', level <= 5 ? 'critical' : 'warning', reading,
          `Tamburo ${d.color} basso: ${level}%`,
          { drum_color: d.color, level }
        );
      }
    }

    // === COUNTER ANOMALIES (no cooldown — these are one-off events) ===
    if (previousReading) {
      if (previousReading.counter_mono && reading.counter_mono &&
          reading.counter_mono < previousReading.counter_mono) {
        alerts.push(this._createAlert('counter_decreasing', 'warning', reading,
          `Contatore mono decrescente: ${previousReading.counter_mono} → ${reading.counter_mono}`,
          { previous: previousReading.counter_mono, current: reading.counter_mono }
        ));
      }

      if (previousReading.serial_number && reading.serial_number &&
          previousReading.serial_number !== reading.serial_number) {
        alerts.push(this._createAlert('serial_changed', 'warning', reading,
          `Seriale cambiato su IP ${reading.ip_address}: ${previousReading.serial_number} → ${reading.serial_number}`,
          { old_serial: previousReading.serial_number, new_serial: reading.serial_number }
        ));
      }
    }

    // === DATA QUALITY (cooldown 4h) ===
    if (!reading.serial_number && reading.ip_address) {
      this._addWithCooldown(alerts, 'serial_missing', 'warning', reading,
        `Seriale assente per device su IP ${reading.ip_address}`,
        { ip: reading.ip_address, model: reading.model },
        240 // 4 hour cooldown
      );
    }

    // === CONFIDENCE MISMATCH (cooldown 4h) ===
    if (reading.snmp_confidence != null && reading.http_confidence != null) {
      if (Math.abs(reading.snmp_confidence - reading.http_confidence) > 30) {
        this._addWithCooldown(alerts, 'data_mismatch', 'warning', reading,
          `Mismatch dati SNMP/HTTP su ${reading.ip_address}`,
          { snmp_confidence: reading.snmp_confidence, http_confidence: reading.http_confidence },
          240
        );
      }
    }

    return alerts;
  }

  /**
   * Add alert only if not in cooldown period
   */
  _addWithCooldown(alerts, alertType, severity, reading, message, details, cooldownMin) {
    const cooldown = cooldownMin || this.cooldownMinutes;
    const alertKey = `${alertType}:${reading.ip_address || reading.serial_number || 'unknown'}`;

    if (this.db.isAlertInCooldown(alertKey, cooldown)) {
      return; // Skip — already fired recently
    }

    this.db.recordAlertFired(alertKey);
    alerts.push(this._createAlert(alertType, severity, reading, message, details));
  }

  _createAlert(alertType, severity, reading, message, details) {
    return {
      alert_type: alertType,
      severity,
      title: message,
      message,
      serial_number: reading.serial_number || null,
      ip_address: reading.ip_address || null,
      model: reading.model || null,
      details: details || {},
      data_source: reading.data_source || 'snmp_rfc',
      confidence_score: reading.matching_confidence || null,
      created_at: new Date().toISOString(),
    };
  }
}

module.exports = { AlertEngine };
