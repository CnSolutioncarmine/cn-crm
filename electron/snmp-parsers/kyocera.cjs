/**
 * Kyocera Enterprise SNMP Parser
 * Supports: ECOSYS, TASKalfa series
 */
const { GenericParser } = require('./generic.cjs');

class KyoceraParser extends GenericParser {
  constructor() {
    super();
    this.brand = 'kyocera';
    this.confidence = 85;
  }

  getEnterpriseOIDs() {
    return {
      // Kyocera enterprise (1.3.6.1.4.1.1347)
      totalPages: '1.3.6.1.4.1.1347.43.10.1.1.12.1.1',
      monoPages:  '1.3.6.1.4.1.1347.43.10.1.1.12.1.2',
      colorPages: '1.3.6.1.4.1.1347.43.10.1.1.12.1.3',
      printPages: '1.3.6.1.4.1.1347.43.10.1.1.12.1.4',
      copyPages:  '1.3.6.1.4.1.1347.43.10.1.1.12.1.5',
      faxPages:   '1.3.6.1.4.1.1347.43.10.1.1.12.1.6',
      tonerLifeBlack: '1.3.6.1.4.1.1347.43.10.2.1.1.10.1.1',
      tonerLifeCyan:  '1.3.6.1.4.1.1347.43.10.2.1.1.10.1.2',
      tonerLifeMagenta: '1.3.6.1.4.1.1347.43.10.2.1.1.10.1.3',
      tonerLifeYellow:  '1.3.6.1.4.1.1347.43.10.2.1.1.10.1.4',
      drumLifeBlack:  '1.3.6.1.4.1.1347.43.10.2.1.1.10.2.1',
    };
  }

  getCommunities() {
    return ['public', 'private'];
  }

  parseEnterpriseData(varbinds, result) {
    const readings = [];
    const oids = this.getEnterpriseOIDs();

    for (const [oid, val] of Object.entries(varbinds)) {
      const num = parseInt(val, 10);
      if (isNaN(num) || num < 0) continue;

      if (oid === oids.totalPages) {
        result.counterTotal = num;
        readings.push(this.createSupplyReading('counter', 'total', 'Total Pages', null, 'snmp_enterprise', num, null));
      } else if (oid === oids.monoPages) {
        result.counterMono = num;
      } else if (oid === oids.colorPages) {
        result.counterColor = num;
      } else if (oid === oids.tonerLifeBlack && num <= 100) {
        result.tonerBlack = num;
        readings.push(this.createSupplyReading('toner', 'black', 'Toner Black', num, 'snmp_enterprise', null, null));
      }
    }

    return { readings, confidence: this.confidence };
  }
}

module.exports = { KyoceraParser };
