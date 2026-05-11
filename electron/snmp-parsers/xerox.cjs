/**
 * Xerox Enterprise SNMP Parser
 * Supports: WorkCentre, VersaLink, AltaLink, Phaser
 */
const { GenericParser } = require('./generic.cjs');

class XeroxParser extends GenericParser {
  constructor() {
    super();
    this.brand = 'xerox';
    this.confidence = 85;
  }

  getEnterpriseOIDs() {
    return {
      // Xerox enterprise (1.3.6.1.4.1.253)
      totalImpressions: '1.3.6.1.4.1.253.8.53.13.2.1.6.1.20.1',
      monoImpressions:  '1.3.6.1.4.1.253.8.53.13.2.1.6.1.20.33',
      colorImpressions: '1.3.6.1.4.1.253.8.53.13.2.1.6.1.20.34',
      serial: '1.3.6.1.4.1.253.8.53.3.2.1.3.1',
    };
  }

  parseEnterpriseData(varbinds, result) {
    const readings = [];
    const oids = this.getEnterpriseOIDs();

    for (const [oid, val] of Object.entries(varbinds)) {
      const num = parseInt(val, 10);
      if (oid === oids.totalImpressions && !isNaN(num)) {
        result.counterTotal = num;
        readings.push(this.createSupplyReading('counter', 'total', 'Total Impressions', null, 'snmp_enterprise', num, null));
      } else if (oid === oids.monoImpressions && !isNaN(num)) result.counterMono = num;
      else if (oid === oids.colorImpressions && !isNaN(num)) result.counterColor = num;
      else if (oid === oids.serial && val.length > 2 && !result.serial) result.serial = val;
    }

    return { readings, confidence: this.confidence };
  }
}

module.exports = { XeroxParser };
