/**
 * Generic SNMP Parser — RFC 3805 standard OIDs
 * Base class for all brand-specific parsers.
 */

class GenericParser {
  constructor() {
    this.brand = 'generic';
    this.confidence = 50; // Base confidence for RFC standard OIDs
  }

  /** Enterprise OIDs to probe (override in subclasses) */
  getEnterpriseOIDs() {
    return {};
  }

  /** Communities to try (override for brand-specific defaults) */
  getCommunities() {
    return ['public'];
  }

  /** SNMP version preference: 2c first, then v1 fallback */
  getVersions() {
    return ['2c', '1'];
  }

  /** Timeout in ms */
  getTimeout() { return 5000; }

  /** Retries */
  getRetries() { return 1; }

  /**
   * Parse enterprise OID results into structured data
   * @param {Object} varbinds - Map of OID -> value
   * @param {Object} result - Mutable result object
   * @returns {Object} Parsed data with confidence scores
   */
  parseEnterpriseData(varbinds, result) {
    const readings = [];

    // RFC 3805 alert/console diagnostics — exposed by all RFC-compliant printers
    const ALERT_SEVERITY_BASE = '1.3.6.1.2.1.43.18.1.1.7';
    const ALERT_UNIT_BASE     = '1.3.6.1.2.1.43.18.1.1.2';
    const CONSOLE_BUF_BASE    = '1.3.6.1.2.1.43.7.1.1.1';
    const CONSOLE_TXT_BASE    = '1.3.6.1.2.1.43.16.5.1.2';
    const SEVERITY_LABELS = { 1: 'other', 3: 'critical', 4: 'warning' };

    const alerts = [];
    const consoleLines = [];

    for (const [oid, value] of Object.entries(varbinds || {})) {
      if (value === null || value === undefined || value === '') continue;

      if (oid.startsWith(ALERT_SEVERITY_BASE + '.')) {
        const sev = parseInt(String(value).trim(), 10);
        if (!isNaN(sev)) {
          alerts.push({ index: oid.slice(ALERT_SEVERITY_BASE.length + 1), severity: sev, label: SEVERITY_LABELS[sev] || `sev_${sev}` });
        }
      } else if (oid.startsWith(CONSOLE_BUF_BASE + '.') || oid.startsWith(CONSOLE_TXT_BASE + '.')) {
        const txt = String(value).trim();
        if (txt) consoleLines.push(txt);
      }
    }

    if (alerts.length > 0) {
      result.rfcAlerts = alerts;
      const critical = alerts.filter(a => a.severity === 3).length;
      const warning  = alerts.filter(a => a.severity === 4).length;
      if (critical > 0 || warning > 0) {
        readings.push(this.createSupplyReading('alert', null, `RFC Alerts: ${critical} critical, ${warning} warning`, null, 'snmp_rfc', critical * 10 + warning, null));
      }
    }
    if (consoleLines.length > 0) {
      result.consoleDisplay = consoleLines.join(' | ');
    }

    return { readings, confidence: this.confidence };
  }

  /**
   * Create a supply reading with metadata
   */
  createSupplyReading(type, color, description, percentage, source, rawLevel, rawMax) {
    return {
      supply_type: type,
      supply_color: color || null,
      supply_description: description || '',
      percentage: percentage !== null && percentage !== undefined ? Math.max(0, Math.min(100, Math.round(percentage))) : null,
      data_source: source || 'snmp_rfc',
      confidence: this._getSourceConfidence(source),
      raw_level: rawLevel ?? null,
      raw_max: rawMax ?? null,
      reading_at: new Date().toISOString(),
    };
  }

  _getSourceConfidence(source) {
    switch (source) {
      case 'snmp_enterprise': return 90;
      case 'http_scraping': return 70;
      case 'snmp_rfc': return 50;
      default: return 50;
    }
  }
}

module.exports = { GenericParser };
