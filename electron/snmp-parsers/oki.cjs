/**
 * OKI SNMP Parser — Enterprise OIDs from MPS Monitor decompilation
 * Enterprise prefix: 1.3.6.1.4.1.2001
 */
const { GenericParser } = require('./generic.cjs');

class OkiParser extends GenericParser {
  constructor() {
    super();
    this.brand = 'oki';
    this.confidence = 85;
  }

  getEnterpriseOIDs() {
    return {
      // Belt consumables
      beltName:          '1.3.6.1.4.1.2001.1.1.1.1.100.5.1.1.2.1',
      beltLevel:         '1.3.6.1.4.1.2001.1.1.1.1.100.5.1.1.3',
      beltLevelAlt:      '1.3.6.1.4.1.2001.1.1.1.1.100.5.1.1.3.1',
      beltMax:           '1.3.6.1.4.1.2001.1.1.1.1.100.5.1.1.4',
      beltMaxAlt:        '1.3.6.1.4.1.2001.1.1.1.1.100.5.1.1.4.1',
      // Fuser consumables
      fuserName:         '1.3.6.1.4.1.2001.1.1.1.1.100.6.1.1.2.1',
      fuserLevel:        '1.3.6.1.4.1.2001.1.1.1.1.100.6.1.1.3',
      fuserLevelAlt:     '1.3.6.1.4.1.2001.1.1.1.1.100.6.1.1.3.1',
      fuserMax:          '1.3.6.1.4.1.2001.1.1.1.1.100.6.1.1.4',
      fuserMaxAlt:       '1.3.6.1.4.1.2001.1.1.1.1.100.6.1.1.4.1',
    };
  }

  parseEnterpriseData(varbinds, result) {
    const oids = this.getEnterpriseOIDs();
    const readings = [];

    // Belt
    const beltLevel = varbinds[oids.beltLevel] ?? varbinds[oids.beltLevelAlt];
    const beltMax = varbinds[oids.beltMax] ?? varbinds[oids.beltMaxAlt];
    if (beltLevel !== undefined && beltMax) {
      const pct = Math.round((parseInt(beltLevel) / parseInt(beltMax)) * 100);
      readings.push(this.createSupplyReading('belt', null, varbinds[oids.beltName] || 'Transfer Belt', pct, 'snmp_enterprise', parseInt(beltLevel), parseInt(beltMax)));
    }

    // Fuser
    const fuserLevel = varbinds[oids.fuserLevel] ?? varbinds[oids.fuserLevelAlt];
    const fuserMax = varbinds[oids.fuserMax] ?? varbinds[oids.fuserMaxAlt];
    if (fuserLevel !== undefined && fuserMax) {
      const pct = Math.round((parseInt(fuserLevel) / parseInt(fuserMax)) * 100);
      readings.push(this.createSupplyReading('fuser', null, varbinds[oids.fuserName] || 'Fuser Unit', pct, 'snmp_enterprise', parseInt(fuserLevel), parseInt(fuserMax)));
    }

    return { readings, confidence: readings.length > 0 ? this.confidence : 50 };
  }
}

module.exports = { OkiParser };
