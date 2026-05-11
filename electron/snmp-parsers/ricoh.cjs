/**
 * Ricoh Enterprise SNMP Parser
 * Supports: Ricoh, Lanier, Savin, Gestetner
 */
const { GenericParser } = require('./generic.cjs');

class RicohParser extends GenericParser {
  constructor() {
    super();
    this.brand = 'ricoh';
    this.confidence = 85;
  }

  getEnterpriseOIDs() {
    return {
      // Ricoh enterprise (1.3.6.1.4.1.367)
      totalPages:  '1.3.6.1.4.1.367.3.2.1.2.19.5.1.9.1',
      monoPages:   '1.3.6.1.4.1.367.3.2.1.2.19.5.1.9.2',
      colorPages:  '1.3.6.1.4.1.367.3.2.1.2.19.5.1.9.3',
      printPages:  '1.3.6.1.4.1.367.3.2.1.2.19.5.1.9.4',
      copyPages:   '1.3.6.1.4.1.367.3.2.1.2.19.5.1.9.5',
      faxPages:    '1.3.6.1.4.1.367.3.2.1.2.19.5.1.9.6',
      scanPages:   '1.3.6.1.4.1.367.3.2.1.2.19.5.1.9.7',
      model:       '1.3.6.1.4.1.367.3.2.1.1.1.2.0',
      serial:      '1.3.6.1.4.1.367.3.2.1.1.1.11.0',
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

module.exports = { RicohParser };
