/**
 * Canon Enterprise SNMP Parser
 * Supports: imageRUNNER, imagePRESS
 */
const { GenericParser } = require('./generic.cjs');

class CanonParser extends GenericParser {
  constructor() {
    super();
    this.brand = 'canon';
    this.confidence = 80;
  }

  getEnterpriseOIDs() {
    return {
      // Canon enterprise (1.3.6.1.4.1.1602)
      totalPages: '1.3.6.1.4.1.1602.1.1.1.1.1.10.1',
      monoPages:  '1.3.6.1.4.1.1602.1.1.1.1.1.10.2',
      colorPages: '1.3.6.1.4.1.1602.1.1.1.1.1.10.3',
      serial: '1.3.6.1.4.1.1602.1.2.1.3.0',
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

module.exports = { CanonParser };
