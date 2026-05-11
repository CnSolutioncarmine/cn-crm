/**
 * Konica Minolta Enterprise SNMP Parser
 * Supports: bizhub, Develop ineo
 */
const { GenericParser } = require('./generic.cjs');

class KonicaParser extends GenericParser {
  constructor() {
    super();
    this.brand = 'konica';
    this.confidence = 85;
  }

  getEnterpriseOIDs() {
    return {
      // Konica Minolta enterprise (1.3.6.1.4.1.18334)
      totalPages: '1.3.6.1.4.1.18334.1.1.1.5.7.2.2.1.5.1.2',
      monoPages:  '1.3.6.1.4.1.18334.1.1.1.5.7.2.2.1.5.2.2',
      colorPages: '1.3.6.1.4.1.18334.1.1.1.5.7.2.2.1.5.3.2',
      serial: '1.3.6.1.4.1.18334.1.1.1.5.5.1.1.3',
    };
  }

  getCommunities() {
    return ['public', 'internal'];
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
      else if (oid === oids.serial && val.length > 2 && !result.serial) result.serial = val;
    }

    return { readings, confidence: this.confidence };
  }
}

module.exports = { KonicaParser };
