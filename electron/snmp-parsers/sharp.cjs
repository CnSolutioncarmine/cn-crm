/**
 * Sharp/Toshiba Enterprise SNMP Parser
 * Supports: Sharp MX, Toshiba e-STUDIO
 */
const { GenericParser } = require('./generic.cjs');

class SharpParser extends GenericParser {
  constructor() {
    super();
    this.brand = 'sharp';
    this.confidence = 80;
  }

  getEnterpriseOIDs() {
    return {
      // Sharp enterprise (1.3.6.1.4.1.2385)
      totalPages: '1.3.6.1.4.1.2385.1.1.3.2.1.0',
      monoPages:  '1.3.6.1.4.1.2385.1.1.3.2.2.0',
      colorPages: '1.3.6.1.4.1.2385.1.1.3.2.3.0',
      serial: '1.3.6.1.4.1.2385.1.1.1.2.3.0',
    };
  }

  parseEnterpriseData(varbinds, result) {
    const readings = [];
    const oids = this.getEnterpriseOIDs();

    for (const [oid, val] of Object.entries(varbinds)) {
      const num = parseInt(val, 10);
      if (oid === oids.totalPages && !isNaN(num)) {
        result.counterTotal = num;
        readings.push(this.createSupplyReading('counter', 'total', 'Total Pages', null, 'snmp_enterprise', num, null));
      } else if (oid === oids.monoPages && !isNaN(num)) result.counterMono = num;
      else if (oid === oids.colorPages && !isNaN(num)) result.counterColor = num;
    }

    return { readings, confidence: this.confidence };
  }
}

module.exports = { SharpParser };
