/**
 * Brother Enterprise SNMP Parser
 *
 * MIB enterprise Brother: 1.3.6.1.4.1.2435
 * Sotto-tree principali:
 *   .2.3.9.1.1.x         → brInfoVersion / device identity
 *   .2.3.9.4.2.1.5.5.x   → brInfoCounter / contatori e supply (printerinfoTable)
 *   .2.3.9.4.2.1.5.5.[68-90].0 → counter mono/color/duplex/scan/copy/fax
 *
 * Supporta: HL-L*, MFC-L*, MFC-EX*, DCP-L*, color e mono laser.
 *
 * NOTA: i livelli supply Brother sono spesso esposti in % (0-100) tramite la
 * tabella standard prtMarkerSuppliesLevel (RFC 3805). Gli OID enterprise qui
 * sotto restituiscono i page-count residui assoluti, utili come fallback o
 * per modelli che non popolano correttamente la MIB standard.
 */

const { GenericParser } = require('./generic.cjs');

const BR_BASE = '1.3.6.1.4.1.2435.2.3.9';
const BR_PINFO = `${BR_BASE}.4.2.1.5.5`; // brInfoCounter table (printerinfo)

class BrotherParser extends GenericParser {
  constructor() {
    super();
    this.brand = 'brother';
    this.confidence = 88;
  }

  getEnterpriseOIDs() {
    return {
      // === Identity / firmware (.2.3.9.1.1.x) ===
      modelName:       `${BR_BASE}.1.1.7.0`,    // es. "MFC-L9670CDN series"
      serialNumber:    `${BR_BASE}.1.1.11.0`,   // serial dispositivo
      firmwareMain:    `${BR_BASE}.1.1.8.0`,    // firmware principale
      firmwareSub1:    `${BR_BASE}.1.1.81.0`,
      firmwareSub2:    `${BR_BASE}.1.1.82.0`,
      macAddress:      `${BR_BASE}.1.1.13.0`,
      contactInfo:     `${BR_BASE}.1.1.16.0`,
      locationInfo:    `${BR_BASE}.1.1.17.0`,
      nodeName:        `${BR_BASE}.1.1.15.0`,

      // === Counters (.2.3.9.4.2.1.5.5.x.0) — brInfoCounter ===
      pageCounterTotal:    `${BR_PINFO}.54.0`,  // alcune serie usano .54 per total
      counterTotal:        `${BR_PINFO}.1.0`,   // page counter totale (più comune)
      counterMono:         `${BR_PINFO}.55.0`,  // total B/W
      counterColor:        `${BR_PINFO}.56.0`,  // total Color
      counterSimplex:      `${BR_PINFO}.57.0`,
      counterDuplex:       `${BR_PINFO}.58.0`,
      counterCopyMono:     `${BR_PINFO}.61.0`,
      counterCopyColor:    `${BR_PINFO}.62.0`,
      counterPrintMono:    `${BR_PINFO}.63.0`,
      counterPrintColor:   `${BR_PINFO}.64.0`,
      counterFaxPages:     `${BR_PINFO}.65.0`,
      counterScanPages:    `${BR_PINFO}.66.0`,
      counterListPages:    `${BR_PINFO}.59.0`,
      counterA3Total:      `${BR_PINFO}.71.0`,

      // === Supply remaining page-count (assoluti) ===
      tonerLifeBlack:      `${BR_PINFO}.16.0`,  // toner K residue page-count
      tonerLifeCyan:       `${BR_PINFO}.17.0`,
      tonerLifeMagenta:    `${BR_PINFO}.18.0`,
      tonerLifeYellow:     `${BR_PINFO}.19.0`,
      drumLifeBlack:       `${BR_PINFO}.8.0`,   // drum K residue
      drumLifeCyan:        `${BR_PINFO}.9.0`,
      drumLifeMagenta:     `${BR_PINFO}.10.0`,
      drumLifeYellow:      `${BR_PINFO}.11.0`,
      drumMaxBlack:        `${BR_PINFO}.11.0`,
      beltUnitLife:        `${BR_PINFO}.31.0`,  // belt unit residue
      fuserUnitLife:       `${BR_PINFO}.32.0`,  // fuser residue
      pfKitMpLife:         `${BR_PINFO}.33.0`,  // PF Kit MP
      pfKit1Life:          `${BR_PINFO}.34.0`,  // PF Kit 1
      pfKit2Life:          `${BR_PINFO}.35.0`,
      laserUnitLife:       `${BR_PINFO}.36.0`,
      wasteToner:          `${BR_PINFO}.20.0`,  // waste toner status

      // === Hardware / opzioni (.2.3.9.1.1.x) ===
      paperTrayCount:      `${BR_BASE}.1.1.40.0`,
      duplexInstalled:     `${BR_BASE}.1.1.41.0`,
      finisherInstalled:   `${BR_BASE}.1.1.42.0`,
      memorySize:          `${BR_BASE}.1.1.50.0`,
      regionCode:          `${BR_BASE}.1.1.30.0`,

      // === Status realtime supplies (codici 0=OK,1=Low,2=NoCart,3=Empty) ===
      tonerStatusBlack:    `${BR_BASE}.1.1.2.10.1`,
      tonerStatusCyan:     `${BR_BASE}.1.1.2.10.2`,
      tonerStatusMagenta:  `${BR_BASE}.1.1.2.10.3`,
      tonerStatusYellow:   `${BR_BASE}.1.1.2.10.4`,
      jamPlace:            `${BR_BASE}.1.1.2.9.0`,

      // === Function-lock counters (audit utenti) ===
      publicPrintMono:     `${BR_PINFO}.1.2.63.23`,
      publicPrintColor:    `${BR_PINFO}.1.2.63.24`,
    };
  }

  /**
   * Parse counter, supply e metadati Brother.
   */
  parseEnterpriseData(varbinds, result) {
    const readings = [];
    const oids = this.getEnterpriseOIDs();
    const meta = {};

    const num = (v) => {
      if (v === null || v === undefined || v === '') return null;
      const n = parseInt(String(v).trim(), 10);
      return isNaN(n) ? null : n;
    };
    const str = (v) => {
      if (v === null || v === undefined) return null;
      const s = String(v).trim();
      return s || null;
    };

    // === Counters ===
    const total    = num(varbinds[oids.counterTotal]) ?? num(varbinds[oids.pageCounterTotal]);
    const mono     = num(varbinds[oids.counterMono]);
    const color    = num(varbinds[oids.counterColor]);
    const simplex  = num(varbinds[oids.counterSimplex]);
    const duplex   = num(varbinds[oids.counterDuplex]);
    const copyMono = num(varbinds[oids.counterCopyMono]);
    const copyClr  = num(varbinds[oids.counterCopyColor]);
    const printMn  = num(varbinds[oids.counterPrintMono]);
    const printClr = num(varbinds[oids.counterPrintColor]);
    const fax      = num(varbinds[oids.counterFaxPages]);
    const scan     = num(varbinds[oids.counterScanPages]);
    const a3       = num(varbinds[oids.counterA3Total]);

    if (total !== null) {
      result.counterTotal = total;
      readings.push(this.createSupplyReading('counter', 'total', 'Total Pages', null, 'snmp_enterprise', total, null));
    }
    if (mono !== null) {
      result.counterMono = mono;
      readings.push(this.createSupplyReading('counter', 'mono', 'B/W Pages', null, 'snmp_enterprise', mono, null));
    }
    if (color !== null) {
      result.counterColor = color;
      readings.push(this.createSupplyReading('counter', 'color', 'Color Pages', null, 'snmp_enterprise', color, null));
    }
    if (duplex !== null) readings.push(this.createSupplyReading('counter', 'duplex', 'Duplex Pages', null, 'snmp_enterprise', duplex, null));
    if (simplex !== null) readings.push(this.createSupplyReading('counter', 'simplex', 'Simplex Pages', null, 'snmp_enterprise', simplex, null));
    if (copyMono !== null) readings.push(this.createSupplyReading('counter', 'copy_mono', 'Copy Mono', null, 'snmp_enterprise', copyMono, null));
    if (copyClr !== null) readings.push(this.createSupplyReading('counter', 'copy_color', 'Copy Color', null, 'snmp_enterprise', copyClr, null));
    if (printMn !== null) readings.push(this.createSupplyReading('counter', 'print_mono', 'Print Mono', null, 'snmp_enterprise', printMn, null));
    if (printClr !== null) readings.push(this.createSupplyReading('counter', 'print_color', 'Print Color', null, 'snmp_enterprise', printClr, null));
    if (fax !== null) readings.push(this.createSupplyReading('counter', 'fax', 'Fax Pages', null, 'snmp_enterprise', fax, null));
    if (scan !== null) readings.push(this.createSupplyReading('counter', 'scan', 'Scan Pages', null, 'snmp_enterprise', scan, null));
    if (a3 !== null) readings.push(this.createSupplyReading('counter', 'a3', 'A3 Pages', null, 'snmp_enterprise', a3, null));

    // === Supply (page-count residui) ===
    const tK = num(varbinds[oids.tonerLifeBlack]);
    const tC = num(varbinds[oids.tonerLifeCyan]);
    const tM = num(varbinds[oids.tonerLifeMagenta]);
    const tY = num(varbinds[oids.tonerLifeYellow]);
    if (tK !== null) readings.push(this.createSupplyReading('toner', 'black',   'Toner Black',   null, 'snmp_enterprise', tK, null));
    if (tC !== null) readings.push(this.createSupplyReading('toner', 'cyan',    'Toner Cyan',    null, 'snmp_enterprise', tC, null));
    if (tM !== null) readings.push(this.createSupplyReading('toner', 'magenta', 'Toner Magenta', null, 'snmp_enterprise', tM, null));
    if (tY !== null) readings.push(this.createSupplyReading('toner', 'yellow',  'Toner Yellow',  null, 'snmp_enterprise', tY, null));

    const dK = num(varbinds[oids.drumLifeBlack]);
    const dC = num(varbinds[oids.drumLifeCyan]);
    const dM = num(varbinds[oids.drumLifeMagenta]);
    const dY = num(varbinds[oids.drumLifeYellow]);
    if (dK !== null) readings.push(this.createSupplyReading('drum', 'black',   'Drum Black',   null, 'snmp_enterprise', dK, null));
    if (dC !== null) readings.push(this.createSupplyReading('drum', 'cyan',    'Drum Cyan',    null, 'snmp_enterprise', dC, null));
    if (dM !== null) readings.push(this.createSupplyReading('drum', 'magenta', 'Drum Magenta', null, 'snmp_enterprise', dM, null));
    if (dY !== null) readings.push(this.createSupplyReading('drum', 'yellow',  'Drum Yellow',  null, 'snmp_enterprise', dY, null));

    const belt = num(varbinds[oids.beltUnitLife]);
    const fuser = num(varbinds[oids.fuserUnitLife]);
    const pfMp = num(varbinds[oids.pfKitMpLife]);
    const pf1 = num(varbinds[oids.pfKit1Life]);
    const pf2 = num(varbinds[oids.pfKit2Life]);
    const laser = num(varbinds[oids.laserUnitLife]);
    const waste = num(varbinds[oids.wasteToner]);
    if (belt !== null) readings.push(this.createSupplyReading('belt', null, 'Belt Unit', null, 'snmp_enterprise', belt, null));
    if (fuser !== null) readings.push(this.createSupplyReading('fuser', null, 'Fuser Unit', null, 'snmp_enterprise', fuser, null));
    if (pfMp !== null) readings.push(this.createSupplyReading('pf_kit', 'mp', 'PF Kit MP', null, 'snmp_enterprise', pfMp, null));
    if (pf1 !== null) readings.push(this.createSupplyReading('pf_kit', 'tray1', 'PF Kit Tray 1', null, 'snmp_enterprise', pf1, null));
    if (pf2 !== null) readings.push(this.createSupplyReading('pf_kit', 'tray2', 'PF Kit Tray 2', null, 'snmp_enterprise', pf2, null));
    if (laser !== null) readings.push(this.createSupplyReading('laser_unit', null, 'Laser Unit', null, 'snmp_enterprise', laser, null));
    if (waste !== null) readings.push(this.createSupplyReading('waste_toner', null, 'Waste Toner', null, 'snmp_enterprise', waste, null));

    // === Metadata hardware ===
    const model    = str(varbinds[oids.modelName]);
    const serial   = str(varbinds[oids.serialNumber]);
    const fwMain   = str(varbinds[oids.firmwareMain]);
    const fwSub1   = str(varbinds[oids.firmwareSub1]);
    const fwSub2   = str(varbinds[oids.firmwareSub2]);
    const mac      = str(varbinds[oids.macAddress]);
    const node     = str(varbinds[oids.nodeName]);
    const contact  = str(varbinds[oids.contactInfo]);
    const location = str(varbinds[oids.locationInfo]);
    const trays    = num(varbinds[oids.paperTrayCount]);
    const duplexHw = num(varbinds[oids.duplexInstalled]);
    const finisher = num(varbinds[oids.finisherInstalled]);
    const mem      = num(varbinds[oids.memorySize]);
    const region   = str(varbinds[oids.regionCode]);

    if (model)    meta.modelName = model;
    if (serial)   meta.serialNumber = serial;
    if (fwMain)   meta.firmwareMain = fwMain;
    if (fwSub1)   meta.firmwareSub1 = fwSub1;
    if (fwSub2)   meta.firmwareSub2 = fwSub2;
    if (mac)      meta.macAddress = mac;
    if (node)     meta.nodeName = node;
    if (contact)  meta.contact = contact;
    if (location) meta.location = location;
    if (trays !== null)    meta.paperTrayCount = trays;
    if (duplexHw !== null) meta.duplexInstalled = duplexHw === 1;
    if (finisher !== null) meta.finisherInstalled = finisher === 1;
    if (mem !== null)      meta.memorySizeMb = mem;
    if (region)   meta.regionCode = region;

    if (fwMain && !result.firmware) result.firmware = fwMain;
    if (serial && !result.serialNumber) result.serialNumber = serial;

    // === Status realtime toner (codici 0=OK, 1=Low, 2=NoCart, 3=Empty) ===
    const STATUS_LABELS = { 0: 'OK', 1: 'Low', 2: 'No Cartridge', 3: 'Empty' };
    const tsK = num(varbinds[oids.tonerStatusBlack]);
    const tsC = num(varbinds[oids.tonerStatusCyan]);
    const tsM = num(varbinds[oids.tonerStatusMagenta]);
    const tsY = num(varbinds[oids.tonerStatusYellow]);
    const jam = num(varbinds[oids.jamPlace]);
    const tonerStatus = {};
    if (tsK !== null) {
      tonerStatus.K = { code: tsK, label: STATUS_LABELS[tsK] || `code_${tsK}` };
      readings.push(this.createSupplyReading('toner_status', 'black', `Toner Black Status: ${tonerStatus.K.label}`, null, 'snmp_enterprise_status', tsK, 3));
    }
    if (tsC !== null) {
      tonerStatus.C = { code: tsC, label: STATUS_LABELS[tsC] || `code_${tsC}` };
      readings.push(this.createSupplyReading('toner_status', 'cyan', `Toner Cyan Status: ${tonerStatus.C.label}`, null, 'snmp_enterprise_status', tsC, 3));
    }
    if (tsM !== null) {
      tonerStatus.M = { code: tsM, label: STATUS_LABELS[tsM] || `code_${tsM}` };
      readings.push(this.createSupplyReading('toner_status', 'magenta', `Toner Magenta Status: ${tonerStatus.M.label}`, null, 'snmp_enterprise_status', tsM, 3));
    }
    if (tsY !== null) {
      tonerStatus.Y = { code: tsY, label: STATUS_LABELS[tsY] || `code_${tsY}` };
      readings.push(this.createSupplyReading('toner_status', 'yellow', `Toner Yellow Status: ${tonerStatus.Y.label}`, null, 'snmp_enterprise_status', tsY, 3));
    }
    if (jam !== null && jam !== 0) {
      tonerStatus.jam = jam;
      readings.push(this.createSupplyReading('jam', null, `Paper Jam (location code ${jam})`, null, 'snmp_enterprise_status', jam, null));
    }
    if (Object.keys(tonerStatus).length > 0) meta.tonerStatus = tonerStatus;

    // === Function-lock counters ===
    const pubMono = num(varbinds[oids.publicPrintMono]);
    const pubClr  = num(varbinds[oids.publicPrintColor]);
    if (pubMono !== null) readings.push(this.createSupplyReading('counter', 'public_print_mono', 'Public Print Mono', null, 'snmp_enterprise', pubMono, null));
    if (pubClr !== null)  readings.push(this.createSupplyReading('counter', 'public_print_color', 'Public Print Color', null, 'snmp_enterprise', pubClr, null));

    result.brotherData = meta;

    return { readings, confidence: this.confidence };
  }
}

module.exports = { BrotherParser, BR_BASE, BR_PINFO };
