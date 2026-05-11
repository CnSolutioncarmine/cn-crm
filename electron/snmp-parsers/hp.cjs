/**
 * HP Enterprise SNMP Parser
 * Supports: LaserJet, OfficeJet, PageWide
 */
const { GenericParser } = require('./generic.cjs');

class HPParser extends GenericParser {
  constructor() {
    super();
    this.brand = 'hp';
    this.confidence = 85;
  }

  getEnterpriseOIDs() {
    return {
      // HP enterprise (1.3.6.1.4.1.11)
      totalPages: '1.3.6.1.4.1.11.2.3.9.4.2.1.4.1.2.5.0',
      monoPages:  '1.3.6.1.4.1.11.2.3.9.4.2.1.4.1.2.6.0',
      colorPages: '1.3.6.1.4.1.11.2.3.9.4.2.1.4.1.2.7.0',
      duplexPages: '1.3.6.1.4.1.11.2.3.9.4.2.1.4.1.2.22.0',
      jamsCleared: '1.3.6.1.4.1.11.2.3.9.4.2.1.4.1.2.9.0',
      serial: '1.3.6.1.4.1.11.2.3.9.4.2.1.1.3.3.0',
      model: '1.3.6.1.4.1.11.2.3.9.4.2.1.1.3.2.0',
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
      } else if (oid === oids.monoPages && !isNaN(num)) {
        result.counterMono = num;
      } else if (oid === oids.colorPages && !isNaN(num)) {
        result.counterColor = num;
      } else if (oid === oids.serial && val.length > 2) {
        if (!result.serial) result.serial = val;
      }
    }

    return { readings, confidence: this.confidence };
  }
}

module.exports = { HPParser };
