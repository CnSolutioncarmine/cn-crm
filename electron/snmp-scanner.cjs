/**
 * SNMP Scanner — Scansione stampanti via SNMP v1/v2c
 * 
 * v4.3.6: Full MPS Monitor DCA-style OID Registry with command_type support.
 * Each OID has a command type (Get/Walk/GetThenWalk) loaded from the backend.
 * Agent executes the correct SNMP operation per OID, collects raw data,
 * and sends everything to the server for interpretation.
 */

const snmp = require('net-snmp');
const { ToshibaParser } = require('./snmp-parsers/toshiba.cjs');

const OID = {
  sysDescr: '1.3.6.1.2.1.1.1.0',
  sysName: '1.3.6.1.2.1.1.5.0',
  hrDeviceDescr: '1.3.6.1.2.1.25.3.2.1.3.1',
  serialNumber: '1.3.6.1.2.1.43.5.1.1.17.1',
  markerCounterBase: '1.3.6.1.2.1.43.10.2.1.4',
  supplyLevelBase: '1.3.6.1.2.1.43.11.1.1.9',
  supplyMaxLevelBase: '1.3.6.1.2.1.43.11.1.1.8',
  supplyDescriptionBase: '1.3.6.1.2.1.43.11.1.1.6',
  supplyClassBase: '1.3.6.1.2.1.43.11.1.1.5',
  supplyTypeBase: '1.3.6.1.2.1.43.11.1.1.4',
  supplyColorantIndexBase: '1.3.6.1.2.1.43.11.1.1.3', // maps supply→colorant index
  colorantValueBase: '1.3.6.1.2.1.43.12.1.1.4',
  macAddress: '1.3.6.1.2.1.2.2.1.6.1',
  alertDescriptionBase: '1.3.6.1.2.1.43.18.1.1.8',
};

// RFC 3805 diagnostic OID bases — display panel + alert table + printer status
const DIAG_OID = {
  alertSeverityBase:    '1.3.6.1.2.1.43.18.1.1.7',  // sev: 1=other, 3=critical, 4=warning
  alertDescriptionBase: '1.3.6.1.2.1.43.18.1.1.8',  // human-readable alert text
  alertGroupBase:       '1.3.6.1.2.1.43.18.1.1.4',  // alert group code
  alertCodeBase:        '1.3.6.1.2.1.43.18.1.1.6',  // alert code
  consoleDisplayBase:   '1.3.6.1.2.1.43.16.5.1.2',  // LCD display buffer text
  consoleNumRows:       '1.3.6.1.2.1.43.16.5.1.3',  // rows of LCD
  printerStatus:        '1.3.6.1.2.1.25.3.5.1.1.1', // hrPrinterStatus (1=other,2=unknown,3=idle,4=printing,5=warmup)
  printerDetectedErr:   '1.3.6.1.2.1.25.3.5.1.2.1', // hrPrinterDetectedErrorState (bit field)
};

// Epson Enterprise OIDs
const EPSON_OID = {
  totalPages:     '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.20.1',
  monoPages:      '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.21.1',
  colorPages:     '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.22.1',
  totalPages2:    '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.20.2',
  monoPages2:     '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.21.2',
  colorPages2:    '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.22.2',
  copyMono:       '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.23.1',
  copyColor:      '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.24.1',
  faxPages:       '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.25.1',
  scanPages:      '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.26.1',
  duplexPages:    '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.30.1',
  inkLevelBase:   '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.7.1',
  inkMaxBase:     '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.6.1',
  maintenanceBox:  '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.28.1',
  maintenanceMax:  '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.29.1',
  maintenanceBox2: '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.28.2',
  maintenanceMax2: '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.29.2',
  maintenanceBox3: '1.3.6.1.4.1.1248.1.2.2.27.1.1.5.1.1',
  maintenanceMax3: '1.3.6.1.4.1.1248.1.2.2.27.1.1.6.1.1',
  // WF-C undocumented maintenance box percentage (reverse engineered - returns 0-100 directly)
  maintenanceBoxPct: '1.3.6.1.4.1.1248.1.2.2.27.1.1.16.1.1',
  inkNameBase:    '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.5.1',
  // WF-C enterprise counters (.27 subtree) — dual purpose: ink levels on small models, page counters on WF-C17590+
  wfcCounter1:    '1.3.6.1.4.1.1248.1.2.2.27.1.1.3.1',  // mono pages (or ink level if value < 1000)
  wfcCounter2:    '1.3.6.1.4.1.1248.1.2.2.27.1.1.4.1',  // color pages (or ink max if value < 1000)
  wfcInkLevel:    '1.3.6.1.4.1.1248.1.2.2.27.1.1.3.1',
  wfcInkMax:      '1.3.6.1.4.1.1248.1.2.2.27.1.1.4.1',
  wfcInkName:     '1.3.6.1.4.1.1248.1.2.2.27.1.1.2.1',
  firmware:       '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.2.1',
};

const SUPPLY_TYPE = {
  toner: 3, wasteToner: 4, ink: 5, inkCartridge: 6, inkRibbon: 7,
  wasteInk: 8, opc: 9, fuser: 15, fuserOil: 11, wasteWater: 24,
  wastePaper: 26, fuserCleaningPad: 19, tonerCartridge: 21, fuserOiler: 22,
};

const SUPPLY_CLASS_CONSUMED = 3;
const SUPPLY_CLASS_FILLED = 4;
const SUPPLY_CLASS_TONER = 3;
const SUPPLY_CLASS_DRUM = 4;
const SUPPLY_CLASS_INK = 5;
const SUPPLY_CLASS_WASTE = 8;
const SUPPLY_CLASS_FUSER = 15;
const SUPPLY_CLASS_WASTE_INK = 20;

const MAX_SUPPLY_FALLBACK = 20;

/**
 * Identifica la stampante Epson WF-C17590 Series (e varianti enterprise affini)
 * che utilizza 5 cartucce: 2 inchiostri neri (BK1, BK2) + Ciano + Magenta + Giallo + vaschetta.
 */
function isEpsonWfc17590(model) {
  if (!model) return false;
  const m = String(model).toUpperCase().replace(/[\s-]/g, '');
  return m.includes('WFC17590') || m.includes('WFC20590') || m.includes('WFC20600') || m.includes('WFC21000');
}

class SNMPScanner {
  constructor(community = 'public', timeout = 5000, oidRegistry = null) {
    this.community = community;
    this.timeout = timeout;
    this.oidRegistry = oidRegistry; // OIDRegistry instance for dynamic OID commands
  }

  async scanSubnet(subnetPrefix, onProgress) {
    const printers = [];
    const total = 254;
    const MAX_CONCURRENCY = 10;
    let current = 0;
    let found = 0;
    const active = new Set();

    const report = (ip) => {
      if (typeof onProgress === 'function') {
        onProgress({ current, total, ip, found, phase: 'scanning' });
      }
    };

    for (let i = 1; i <= total; i++) {
      const ip = `${subnetPrefix}.${i}`;
      if (active.size >= MAX_CONCURRENCY) {
        await Promise.race(active);
      }
      const p = this.scanSingleDevice(ip)
        .then(result => { if (result) { printers.push(result); found++; } })
        .catch(() => {})
        .finally(() => { current++; active.delete(p); report(ip); });
      active.add(p);
    }
    if (active.size > 0) await Promise.allSettled(active);
    if (typeof onProgress === 'function') {
      onProgress({ current: total, total, ip: '', found, phase: 'complete' });
    }
    return printers;
  }

  scanSingleDevice(ip) {
    return new Promise((resolve, reject) => {
      const session = snmp.createSession(ip, this.community, {
        timeout: this.timeout, retries: 1, version: snmp.Version2c,
      });

      const oids = [OID.sysDescr, OID.sysName, OID.hrDeviceDescr, OID.serialNumber, OID.macAddress];

      session.get(oids, (error, varbinds) => {
        if (error) { session.close(); reject(error); return; }

        const result = {
          ip, status: 'online',
          description: null, hostname: null, model: null, brand: null, serial: null,
          counterMono: null, counterColor: null, counterTotal: null,
          tonerBlack: null, tonerBlack2: null, tonerCyan: null, tonerMagenta: null, tonerYellow: null,
          drumBlack: null, drumCyan: null, drumMagenta: null, drumYellow: null,
          wasteToner: null, macAddress: null, panelMessage: null,
          consoleDisplay: null, rfcAlerts: null, printerStatus: null, printerErrorState: null,
          allSupplies: [], allCounters: [],
          // NEW: Raw OID data for server-side interpretation
          rawOids: {},
        };

        let isPrinter = false;

        for (const vb of varbinds) {
          if (snmp.isVarbindError(vb)) continue;
          const val = vb.value ? vb.value.toString() : '';
          
          // Collect raw OID
          result.rawOids[vb.oid] = val;

          if (vb.oid === OID.sysDescr) {
            result.description = val;
            const lower = val.toLowerCase();
            if (lower.includes('printer') || lower.includes('mfp') || lower.includes('laserjet') ||
                lower.includes('imagerunner') || lower.includes('bizhub') || lower.includes('ricoh') ||
                lower.includes('xerox') || lower.includes('brother') || lower.includes('epson') ||
                lower.includes('canon') || lower.includes('kyocera') || lower.includes('lexmark') ||
                lower.includes('sharp') || lower.includes('konica') || lower.includes('toshiba') ||
                lower.includes('oki') || lower.includes('samsung') || lower.includes('hp ') ||
                lower.includes('workcentre') || lower.includes('workforce') || lower.includes('ecosys') ||
                lower.includes('taskalfa') || lower.includes('pagewide') || lower.includes('officejet') ||
                lower.includes('colorqube') || lower.includes('phaser')) {
              isPrinter = true;
              result.brand = extractBrand(lower);
            }
          }
          if (vb.oid === OID.sysName) result.hostname = val;
          if (vb.oid === OID.hrDeviceDescr) {
            result.model = val;
            if (!isPrinter) {
              const lower = val.toLowerCase();
              if (lower.includes('printer') || lower.includes('mfp') || lower.includes('series') ||
                  lower.includes('workforce') || lower.includes('wf-')) isPrinter = true;
            }
          }
          if (vb.oid === OID.serialNumber) {
            result.serial = val;
            if (val && val.length > 3) isPrinter = true;
          }
          if (vb.oid === OID.macAddress) {
            if (Buffer.isBuffer(vb.value) && vb.value.length === 6) {
              result.macAddress = Array.from(vb.value).map(b => b.toString(16).padStart(2, '0').toUpperCase()).join(':');
            } else if (val && val.length > 5) {
              result.macAddress = val;
            }
          }
        }

        if (!isPrinter) { session.close(); resolve(null); return; }

        // Chain SEQUENTIALLY: markers → supplies → panel → Epson-specific → extra enterprise OIDs
        this.walkMarkerCounters(session, result)
          .then(() => this.walkSupplyLevelsSequential(session, result))
          .then(() => this.getPanelMessages(session, result))
          .then(() => this.probeEpsonOids(session, result))
          .then(() => this.probeToshibaOids(session, result))
          .then(() => this.probeExtraEnterpriseOids(session, result))
          .then(() => {
            console.log(`[SNMP] ${ip} scan complete: mono=${result.counterMono}, color=${result.counterColor}, total=${result.counterTotal}, supplies=${result.allSupplies.length}, rawOids=${Object.keys(result.rawOids).length}`);
            session.close();
            resolve(result);
          })
          .catch((err) => {
            console.error(`[SNMP] ${ip} chain error:`, err.message);
            session.close();
            resolve(result);
          });
      });
    });
  }

  walkMarkerCounters(session, result) {
    return new Promise((resolve) => {
      const counters = [];
      const timeoutId = setTimeout(() => {
        console.log(`[SNMP] ${result.ip} marker walk timeout, trying fallback`);
        this.fallbackMarkerCounters(session, result).then(resolve);
      }, 5000);

      session.subtree(OID.markerCounterBase, (varbinds) => {
        for (const vb of varbinds) {
          if (snmp.isVarbindError(vb)) continue;
          const val = parseInt(vb.value.toString(), 10);
          if (isNaN(val) || val < 0) continue;
          const parts = vb.oid.split('.');
          const markerIndex = parseInt(parts[parts.length - 1], 10);
          counters.push({ index: markerIndex, value: val, oid: vb.oid });
          // Collect raw OID
          result.rawOids[vb.oid] = vb.value.toString();
          console.log(`[SNMP] ${result.ip} marker[${markerIndex}] = ${val}`);
        }
      }, (error) => {
        clearTimeout(timeoutId);
        if (error) console.log(`[SNMP] ${result.ip} marker walk error:`, error.message);
        if (counters.length > 0) {
          result.allCounters = counters;
          this.assignCounters(result, counters);
          resolve();
        } else {
          this.fallbackMarkerCounters(session, result).then(resolve);
        }
      });
    });
  }

  fallbackMarkerCounters(session, result) {
    return new Promise((resolve) => {
      const oids = [];
      for (let i = 1; i <= 4; i++) {
        oids.push(`${OID.markerCounterBase}.1.${i}`);
      }
      session.get(oids, (error, varbinds) => {
        if (error) { resolve(); return; }
        const counters = [];
        for (const vb of varbinds) {
          if (snmp.isVarbindError(vb)) continue;
          const val = parseInt(vb.value.toString(), 10);
          if (isNaN(val) || val < 0) continue;
          const parts = vb.oid.split('.');
          const markerIndex = parseInt(parts[parts.length - 1], 10);
          counters.push({ index: markerIndex, value: val, oid: vb.oid });
          result.rawOids[vb.oid] = vb.value.toString();
        }
        if (counters.length > 0) {
          result.allCounters = counters;
          this.assignCounters(result, counters);
        }
        resolve();
      });
    });
  }

  assignCounters(result, counters) {
    counters.sort((a, b) => a.index - b.index);
    if (counters.length === 1) {
      result.counterTotal = counters[0].value;
      result.counterMono = counters[0].value;
    } else if (counters.length >= 2) {
      result.counterTotal = counters[0].value;
      result.counterColor = counters[1].value;
      if (counters[0].value > counters[1].value) {
        result.counterMono = counters[0].value - counters[1].value;
      } else {
        result.counterMono = counters[0].value;
      }
    }
  }

  async walkSupplyLevelsSequential(session, result) {
    const levels = {};
    const maxLevels = {};
    const descriptions = {};
    const classes = {};
    const types = {};
    const colorants = {};        // colorant table: colorantIndex → colorantName
    const supplyColorantIdx = {}; // supply table: supplyIndex → colorantIndex

    await this.walkSubtree(session, OID.supplyDescriptionBase, result.ip, 'descriptions', result.rawOids).then(data => {
      for (const [idx, val] of Object.entries(data)) descriptions[idx] = val;
    });
    await this.walkSubtree(session, OID.supplyLevelBase, result.ip, 'levels', result.rawOids).then(data => {
      for (const [idx, val] of Object.entries(data)) {
        const n = parseInt(val, 10);
        levels[idx] = isNaN(n) ? null : n;
      }
    });
    await this.walkSubtree(session, OID.supplyMaxLevelBase, result.ip, 'maxLevels', result.rawOids).then(data => {
      for (const [idx, val] of Object.entries(data)) {
        const n = parseInt(val, 10);
        maxLevels[idx] = isNaN(n) ? null : n;
      }
    });
    await this.walkSubtree(session, OID.supplyClassBase, result.ip, 'classes', result.rawOids).then(data => {
      for (const [idx, val] of Object.entries(data)) classes[idx] = parseInt(val, 10);
    });
    await this.walkSubtree(session, OID.supplyTypeBase, result.ip, 'types', result.rawOids).then(data => {
      for (const [idx, val] of Object.entries(data)) types[idx] = parseInt(val, 10);
    });
    // Walk prtMarkerSuppliesColorantIndex: maps supply slot → colorant index
    await this.walkSubtree(session, OID.supplyColorantIndexBase, result.ip, 'supplyColorantIdx', result.rawOids).then(data => {
      for (const [idx, val] of Object.entries(data)) supplyColorantIdx[idx] = parseInt(val, 10);
    });
    // Walk colorant value table (colorant index → name like "black", "cyan")
    await this.walkSubtree(session, OID.colorantValueBase, result.ip, 'colorants', result.rawOids).then(data => {
      for (const [idx, val] of Object.entries(data)) colorants[idx] = val;
    });

    if (Object.keys(descriptions).length === 0 && Object.keys(levels).length === 0) {
      console.log(`[SNMP] ${result.ip} supply walks returned nothing, trying fallback GETs`);
      await this.fallbackSupplyGets(session, result, levels, maxLevels, descriptions, classes, types);
    }

    const supplies = [];
    const allIndexes = new Set([...Object.keys(levels), ...Object.keys(descriptions), ...Object.keys(maxLevels)]);
    console.log(`[SNMP] ${result.ip} discovered ${allIndexes.size} supply slots: [${[...allIndexes].join(',')}]`);

    for (const idxStr of allIndexes) {
      const idx = idxStr;
      const level = levels[idx];
      const maxLevel = maxLevels[idx];
      const description = descriptions[idx] || '';
      const supplyClass = classes[idx] || 0;
      const supplyType = types[idx] || 0;

      // Resolve colorant: supply→colorantIndex→colorantValue
      const colorantRefIdx = supplyColorantIdx[idx];
      const colorant = (colorantRefIdx && colorants[colorantRefIdx]) ? colorants[colorantRefIdx] : (colorants[idx] || '');

      if ((level === undefined || level === null) && (maxLevel === undefined || maxLevel === null) && !description) continue;

      let pct = null;
      if (level != null && maxLevel != null && maxLevel > 0) {
        if (level === -2) pct = null;
        else if (level === -3) pct = 1;
        else pct = Math.round((level / maxLevel) * 100);
      } else if (level != null && level >= 0 && level <= 100) {
        pct = level;
      }
      if (pct !== null) { if (pct < 0) pct = 0; if (pct > 100) pct = 100; }
      if (isNaN(pct)) pct = null;

      const supply = {
        index: parseInt(idx), pct, description, supplyClass, supplyType, colorant,
        rawLevel: level != null ? level : null,
        rawMaxLevel: maxLevel != null ? maxLevel : null,
      };
      supplies.push(supply);
      console.log(`[SNMP] ${result.ip} supply[${idx}]: desc="${description}", class=${supplyClass}, type=${supplyType}, level=${level}/${maxLevel}=${pct}%, colorant="${colorant}"`);
    }

    result.allSupplies = supplies;

    for (const s of supplies) {
      if (s.pct === null) continue;
      const desc = s.description.toLowerCase();
      const col = s.colorant.toLowerCase();
      const st = s.supplyType;

      const isWaste = st === SUPPLY_TYPE.wasteToner || st === SUPPLY_TYPE.wasteInk ||
        st === SUPPLY_TYPE.wasteWater || st === SUPPLY_TYPE.wastePaper ||
        s.supplyClass === SUPPLY_CLASS_WASTE || s.supplyClass === SUPPLY_CLASS_WASTE_INK ||
        desc.includes('waste') || desc.includes('residuo') || desc.includes('récupér') ||
        desc.includes('maintenance box') || desc.includes('maint') || desc.includes('ink collector') ||
        desc.includes('used ink') || desc.includes('raccolta');
      const isDrum = st === SUPPLY_TYPE.opc || s.supplyClass === SUPPLY_CLASS_DRUM ||
        desc.includes('drum') || desc.includes('opc') || desc.includes('photoconductor') || desc.includes('imaging');
      const isFuser = st === SUPPLY_TYPE.fuser || st === SUPPLY_TYPE.fuserOil ||
        st === SUPPLY_TYPE.fuserCleaningPad || st === SUPPLY_TYPE.fuserOiler ||
        s.supplyClass === SUPPLY_CLASS_FUSER || desc.includes('fuser') || desc.includes('fusore');
      const isToner = st === SUPPLY_TYPE.toner || st === SUPPLY_TYPE.tonerCartridge ||
        st === SUPPLY_TYPE.ink || st === SUPPLY_TYPE.inkCartridge ||
        s.supplyClass === SUPPLY_CLASS_TONER || s.supplyClass === SUPPLY_CLASS_INK ||
        desc.includes('toner') || desc.includes('ink') || desc.includes('cartridge') || desc.includes('cart');

      if (isWaste) { result.wasteToner = s.pct; continue; }
      if (isFuser) continue;

      // Priority: description text first, then colorant, then index-based fallback
      const color = detectColor(desc, col, s.index, supplies.length);
      if (isDrum) {
        if (color === 'black' && result.drumBlack === null) result.drumBlack = s.pct;
        else if (color === 'cyan' && result.drumCyan === null) result.drumCyan = s.pct;
        else if (color === 'magenta' && result.drumMagenta === null) result.drumMagenta = s.pct;
        else if (color === 'yellow' && result.drumYellow === null) result.drumYellow = s.pct;
      } else if (isToner || (!isDrum && !isWaste && !isFuser)) {
        if (color === 'black') {
          // WF-C17590 Series: 2 inchiostri neri (BK1, BK2) — primo va in tonerBlack, secondo in tonerBlack2
          if (result.tonerBlack === null) result.tonerBlack = s.pct;
          else if (result.tonerBlack2 === null && isEpsonWfc17590(result.model)) result.tonerBlack2 = s.pct;
        }
        else if (color === 'cyan' && result.tonerCyan === null) result.tonerCyan = s.pct;
        else if (color === 'magenta' && result.tonerMagenta === null) result.tonerMagenta = s.pct;
        else if (color === 'yellow' && result.tonerYellow === null) result.tonerYellow = s.pct;
      }
    }

    console.log(`[SNMP] ${result.ip} final supplies: TB=${result.tonerBlack}${result.tonerBlack2 != null ? `, TB2=${result.tonerBlack2}` : ''}, TC=${result.tonerCyan}, TM=${result.tonerMagenta}, TY=${result.tonerYellow}, waste=${result.wasteToner}`);
  }

  walkSubtree(session, oid, ip, label, rawOidsCollector) {
    return new Promise((resolve) => {
      const data = {};
      const timeoutId = setTimeout(() => {
        console.log(`[SNMP] ${ip} ${label} walk timeout`);
        resolve(data);
      }, 5000);

      try {
        session.subtree(oid, (varbinds) => {
          for (const vb of varbinds) {
            if (snmp.isVarbindError(vb)) continue;
            const parts = vb.oid.split('.');
            const idx = parts[parts.length - 1];
            const val = vb.value ? vb.value.toString() : '';
            data[idx] = val;
            // Collect raw OID
            if (rawOidsCollector) rawOidsCollector[vb.oid] = val;
          }
        }, (error) => {
          clearTimeout(timeoutId);
          if (error) console.log(`[SNMP] ${ip} ${label} walk completed with error:`, error.message || error);
          else console.log(`[SNMP] ${ip} ${label} walk found ${Object.keys(data).length} entries`);
          resolve(data);
        });
      } catch (err) {
        clearTimeout(timeoutId);
        console.error(`[SNMP] ${ip} ${label} walk exception:`, err.message);
        resolve(data);
      }
    });
  }

  fallbackSupplyGets(session, result, levels, maxLevels, descriptions, classes, types) {
    return new Promise((resolve) => {
      const oids = [];
      for (let i = 1; i <= MAX_SUPPLY_FALLBACK; i++) {
        oids.push(`${OID.supplyDescriptionBase}.1.${i}`);
        oids.push(`${OID.supplyLevelBase}.1.${i}`);
        oids.push(`${OID.supplyMaxLevelBase}.1.${i}`);
        oids.push(`${OID.supplyClassBase}.1.${i}`);
        oids.push(`${OID.supplyTypeBase}.1.${i}`);
      }

      const batchSize = 40;
      const batches = [];
      for (let i = 0; i < oids.length; i += batchSize) {
        batches.push(oids.slice(i, i + batchSize));
      }

      let batchIdx = 0;
      const processBatch = () => {
        if (batchIdx >= batches.length) { resolve(); return; }
        session.get(batches[batchIdx], (error, varbinds) => {
          if (!error && varbinds) {
            for (const vb of varbinds) {
              if (snmp.isVarbindError(vb)) continue;
              const parts = vb.oid.split('.');
              const idx = parts[parts.length - 1];
              const parentOid = parts.slice(0, -2).join('.');
              // Collect raw OID
              result.rawOids[vb.oid] = vb.value ? vb.value.toString() : '';

              if (parentOid.endsWith('.6')) descriptions[idx] = vb.value ? vb.value.toString() : '';
              else if (parentOid.endsWith('.9')) levels[idx] = parseInt(vb.value.toString(), 10);
              else if (parentOid.endsWith('.8')) maxLevels[idx] = parseInt(vb.value.toString(), 10);
              else if (parentOid.endsWith('.5')) classes[idx] = parseInt(vb.value.toString(), 10);
              else if (parentOid.endsWith('.4')) { if (types) types[idx] = parseInt(vb.value.toString(), 10); }
            }
          }
          batchIdx++;
          processBatch();
        });
      };
      processBatch();
    });
  }

  getPanelMessages(session, result) {
    return new Promise((resolve) => {
      // Walk RFC 3805 diagnostic subtrees: alerts (severity+desc), LCD console, printer status
      const SEVERITY_LABELS = { 1: 'other', 3: 'critical', 4: 'warning' };
      const alertSeverities = {};   // index → severity int
      const alertDescriptions = {}; // index → text
      const consoleLines = {};      // index → text
      let printerStatus = null;
      let printerErrorState = null;

      const walkOne = (baseOid, label) => new Promise((res) => {
        const tid = setTimeout(() => res(), 2500);
        try {
          session.subtree(baseOid, (vbs) => {
            for (const vb of vbs) {
              if (snmp.isVarbindError(vb)) continue;
              const val = vb.value != null ? vb.value.toString() : '';
              result.rawOids[vb.oid] = val;
              const idxMatch = vb.oid.slice(baseOid.length + 1);
              const idx = idxMatch || '0';
              const trimmed = val.trim();
              if (label === 'alertSeverity') {
                const n = parseInt(trimmed, 10);
                if (!isNaN(n)) alertSeverities[idx] = n;
              } else if (label === 'alertDesc' && trimmed) {
                alertDescriptions[idx] = trimmed;
              } else if (label === 'console' && trimmed) {
                consoleLines[idx] = trimmed;
              }
            }
          }, () => { clearTimeout(tid); res(); });
        } catch { clearTimeout(tid); res(); }
      });

      const getOne = (oid) => new Promise((res) => {
        const tid = setTimeout(() => res(null), 1500);
        try {
          session.get([oid], (err, vbs) => {
            clearTimeout(tid);
            if (err || !vbs || !vbs[0] || snmp.isVarbindError(vbs[0])) return res(null);
            const val = vbs[0].value != null ? vbs[0].value.toString() : '';
            result.rawOids[oid] = val;
            res(val);
          });
        } catch { clearTimeout(tid); res(null); }
      });

      Promise.all([
        walkOne(DIAG_OID.alertSeverityBase, 'alertSeverity'),
        walkOne(DIAG_OID.alertDescriptionBase, 'alertDesc'),
        walkOne(DIAG_OID.consoleDisplayBase, 'console'),
        getOne(DIAG_OID.printerStatus).then(v => { if (v != null) printerStatus = parseInt(v, 10); }),
        getOne(DIAG_OID.printerDetectedErr).then(v => { if (v != null) printerErrorState = v; }),
      ]).then(() => {
        // Build alerts array combining severity + description by index
        const alerts = [];
        const allIdx = new Set([...Object.keys(alertSeverities), ...Object.keys(alertDescriptions)]);
        for (const idx of allIdx) {
          const sev = alertSeverities[idx];
          const desc = alertDescriptions[idx];
          if (!desc && !sev) continue;
          alerts.push({
            index: idx,
            severity: sev || null,
            severity_label: sev ? (SEVERITY_LABELS[sev] || `sev_${sev}`) : null,
            description: desc || null,
          });
        }

        // Compose human-readable panel message: critical/warning alerts first, then descriptions
        const panelParts = [];
        const criticalAlerts = alerts.filter(a => a.severity === 3 && a.description);
        const warningAlerts = alerts.filter(a => a.severity === 4 && a.description);
        const otherAlerts = alerts.filter(a => a.severity !== 3 && a.severity !== 4 && a.description);
        for (const a of criticalAlerts) panelParts.push(`⚠ ${a.description}`);
        for (const a of warningAlerts) panelParts.push(`⚡ ${a.description}`);
        for (const a of otherAlerts) panelParts.push(a.description);

        // Console (LCD display buffer) — what user sees on the physical screen
        const consoleText = Object.values(consoleLines).filter(Boolean).join(' ').trim();
        if (consoleText) result.consoleDisplay = consoleText;

        if (panelParts.length > 0) result.panelMessage = panelParts.join(' | ');
        else if (consoleText) result.panelMessage = consoleText;

        if (alerts.length > 0) result.rfcAlerts = alerts;
        if (printerStatus != null && !isNaN(printerStatus)) result.printerStatus = printerStatus;
        if (printerErrorState != null) result.printerErrorState = printerErrorState;

        if (alerts.length > 0 || consoleText) {
          console.log(`[SNMP] ${result.ip} RFC diag: ${alerts.length} alerts, console="${consoleText.slice(0, 80)}"`);
        }
        resolve();
      });
    });
  }

  /**
   * Probe enterprise OIDs using the dynamic OID Registry (MPS Monitor style).
   * Executes Get/Walk/GetThenWalk per OID based on command_type from registry.
   */
  probeExtraEnterpriseOids(session, result) {
    const brand = (result.brand || '').toLowerCase();
    if (!brand || !this.oidRegistry) return Promise.resolve();

    // Get enterprise OID commands for this brand from the registry
    const commands = this.oidRegistry.getEnterpriseOIDsForBrand(brand);
    if (commands.length === 0) return Promise.resolve();

    console.log(`[SNMP] ${result.ip} Registry: ${commands.length} enterprise OID commands for ${brand}`);

    // Execute each command with the correct SNMP operation
    return this._executeOIDCommands(session, result, commands);
  }

  /**
   * Execute a list of OID commands with correct Get/Walk/GetThenWalk semantics.
   * This mirrors MPS Monitor's SnmpCommandPerformer.PerformSnmpJob()
   */
  _executeOIDCommands(session, result, commands) {
    let idx = 0;
    const executeNext = () => {
      if (idx >= commands.length) return Promise.resolve();
      const cmd = commands[idx++];
      
      switch (cmd.command_type) {
        case 'Walk':
          return this.walkSubtree(session, cmd.oid, result.ip, `reg_${cmd.field_name}`, result.rawOids)
            .then(() => executeNext());
        
        case 'GetThenWalk':
          return this._snmpGet(session, [cmd.oid], result.rawOids)
            .then(gotValues => {
              if (Object.keys(gotValues).length === 0) {
                // GET failed, fallback to WALK (exactly like MPS Monitor)
                return this.walkSubtree(session, cmd.oid, result.ip, `reg_${cmd.field_name}`, result.rawOids);
              }
            })
            .then(() => executeNext());
        
        case 'Get':
        default:
          return this._snmpGet(session, [cmd.oid], result.rawOids)
            .then(() => executeNext());
      }
    };

    return executeNext().then(() => {
      this._applyRegistryCounterMappings(result, commands);
      const enterpriseOids = commands.filter(c => result.rawOids[c.oid] !== undefined).length;
      if (enterpriseOids > 0) {
        console.log(`[SNMP] ${result.ip} Registry: ${enterpriseOids}/${commands.length} enterprise OIDs returned values`);
      }
    }).catch(err => {
      console.log(`[SNMP] ${result.ip} Registry probe error:`, err.message);
    });
  }

  /**
   * SNMP GET helper — returns map of oid->value
   */
  _snmpGet(session, oids, rawOidsCollector) {
    return new Promise((resolve) => {
      const values = {};
      session.get(oids, (error, varbinds) => {
        if (error) { resolve(values); return; }
        for (const vb of varbinds) {
          if (snmp.isVarbindError(vb)) continue;
          const val = vb.value ? vb.value.toString() : '';
          values[vb.oid] = val;
          if (rawOidsCollector) rawOidsCollector[vb.oid] = val;
        }
        resolve(values);
      });
    });
  }

  _applyRegistryCounterMappings(result, commands) {
    const counters = {
      total: [],
      mono: [],
      color: [],
      copyMono: [],
      copyColor: [],
      printMono: [],
      printColor: [],
    };

    const pushValue = (bucket, value) => {
      const n = parseInt(String(value ?? '').trim(), 10);
      if (!Number.isFinite(n) || n < 0) return;
      counters[bucket].push(n);
    };

    for (const cmd of commands) {
      const field = String(cmd.field_name || '').toLowerCase();
      if (!field) continue;

      const values = [];
      if (result.rawOids?.[cmd.oid] !== undefined) values.push(result.rawOids[cmd.oid]);
      if (cmd.command_type === 'Walk') {
        for (const [oid, value] of Object.entries(result.rawOids || {})) {
          if (oid.startsWith(`${cmd.oid}.`)) values.push(value);
        }
      }

      if (values.length === 0) continue;

      let bucket = null;
      if (field === 'counter_copy_mono') bucket = 'copyMono';
      else if (field === 'counter_copy_color') bucket = 'copyColor';
      else if (field === 'counter_print_mono') bucket = 'printMono';
      else if (field === 'counter_print_color') bucket = 'printColor';
      else if (field === 'prt_marker_life_color') bucket = 'color';
      else if (/^counter_total(?:_|$)/.test(field)) bucket = 'total';
      else if (/^counter_mono(?:_|$)/.test(field)) bucket = 'mono';
      else if (/^counter_color(?:_|$)/.test(field)) bucket = 'color';

      if (!bucket) continue;
      values.forEach(value => pushValue(bucket, value));
    }

    const maxOf = (items) => items.length ? Math.max(...items) : null;
    const totalCandidate = maxOf(counters.total);
    const monoDirect = maxOf(counters.mono);
    const colorDirect = maxOf(counters.color);
    const monoFromParts = (maxOf(counters.copyMono) || 0) + (maxOf(counters.printMono) || 0);
    const colorFromParts = (maxOf(counters.copyColor) || 0) + (maxOf(counters.printColor) || 0);
    const monoCandidate = monoDirect ?? (monoFromParts > 0 ? monoFromParts : null);
    const colorCandidate = colorDirect ?? (colorFromParts > 0 ? colorFromParts : null);

    let changed = false;

    if ((result.counterColor == null || result.counterColor === 0) && colorCandidate != null && colorCandidate > 0) {
      result.counterColor = colorCandidate;
      changed = true;
    }

    if ((result.counterMono == null || result.counterMono === 0) && monoCandidate != null && monoCandidate > 0) {
      result.counterMono = monoCandidate;
      changed = true;
    }

    if ((result.counterTotal == null || result.counterTotal === 0) && totalCandidate != null && totalCandidate > 0) {
      result.counterTotal = totalCandidate;
      changed = true;
    }

    if ((result.counterTotal == null || result.counterTotal === 0) && result.counterMono != null && result.counterColor != null) {
      result.counterTotal = result.counterMono + result.counterColor;
      changed = true;
    }

    if (
      result.counterTotal != null && result.counterColor != null && result.counterColor > 0 &&
      (result.counterMono == null || result.counterMono === 0 || result.counterMono === result.counterTotal) &&
      result.counterTotal >= result.counterColor
    ) {
      result.counterMono = result.counterTotal - result.counterColor;
      changed = true;
    }

    if (changed) {
      console.log(`[SNMP] ${result.ip} Registry-derived counters: total=${result.counterTotal}, mono=${result.counterMono}, color=${result.counterColor}`);
    }
  }

  probeEpsonOids(session, result) {
    const brand = (result.brand || '').toLowerCase();
    const desc = (result.description || '').toLowerCase();
    const model = (result.model || '').toLowerCase();
    const isEpson = brand === 'epson' || desc.includes('epson') || model.includes('epson') ||
                    model.includes('wf-') || model.includes('workforce') || model.includes('ecotank') ||
                    model.includes('et-') || desc.includes('seiko epson');

    if (!isEpson) return Promise.resolve();

    // (Toshiba probe handled separately in probeToshibaOids)

    console.log(`[SNMP] ${result.ip} Epson detected — probing enterprise OIDs...`);
    result.epsonData = {};

    return this.probeEpsonCounters(session, result)
      .then(() => this.probeEpsonInkLevels(session, result))
      .then(() => this.probeEpsonMaintenanceBox(session, result))
      .then(() => {
        const ep = result.epsonData;
        console.log(`[SNMP] ${result.ip} Epson enterprise raw: total=${ep.totalPages}, mono=${ep.monoPages}, color=${ep.colorPages}`);

        if (ep.monoPages > 0 && ep.colorPages > 0) {
          result.counterMono = ep.monoPages;
          result.counterColor = ep.colorPages;
          result.counterTotal = ep.totalPages > 0 ? ep.totalPages : (ep.monoPages + ep.colorPages);
        } else if (ep.totalPages > 0) {
          const genCounters = result.allCounters || [];
          if (genCounters.length >= 2) {
            const genTotal = genCounters[0].value;
            const genSecond = genCounters[1].value;
            if (genTotal > genSecond && genSecond > 0) {
              result.counterTotal = ep.totalPages;
              result.counterColor = genSecond;
              result.counterMono = ep.totalPages - genSecond;
            } else {
              result.counterTotal = ep.totalPages;
              result.counterMono = null;
              result.counterColor = null;
            }
          } else {
            result.counterTotal = ep.totalPages;
          }
        } else if (ep.monoPages > 0) {
          result.counterMono = ep.monoPages;
          if (result.counterTotal == null) result.counterTotal = ep.monoPages;
        }

        console.log(`[SNMP] ${result.ip} Epson final: total=${result.counterTotal}, mono=${result.counterMono}, color=${result.counterColor}`);
      })
      .catch(err => {
        console.log(`[SNMP] ${result.ip} Epson probe error (non-fatal):`, err.message);
      });
  }

  probeEpsonCounters(session, result) {
    return new Promise((resolve) => {
      const oids = [
        EPSON_OID.totalPages, EPSON_OID.monoPages, EPSON_OID.colorPages,
        EPSON_OID.totalPages2, EPSON_OID.monoPages2, EPSON_OID.colorPages2,
        EPSON_OID.copyMono, EPSON_OID.copyColor,
        EPSON_OID.faxPages, EPSON_OID.scanPages, EPSON_OID.duplexPages,
        EPSON_OID.firmware,
      ];
      session.get(oids, (error, varbinds) => {
        if (error) { 
          console.log(`[SNMP] ${result.ip} Epson counter GET error, trying walk...`);
          this._walkEpsonCounters(session, result).then(resolve);
          return; 
        }
        const ep = result.epsonData;
        let foundAny = false;
        for (const vb of varbinds) {
          if (snmp.isVarbindError(vb)) continue;
          const val = vb.value ? vb.value.toString() : '';
          const num = parseInt(val, 10);
          result.rawOids[vb.oid] = val;

          if (vb.oid === EPSON_OID.totalPages || vb.oid === EPSON_OID.totalPages2) {
            if (!isNaN(num) && num > 0 && (ep.totalPages == null || num > ep.totalPages)) { ep.totalPages = num; foundAny = true; }
          } else if (vb.oid === EPSON_OID.monoPages || vb.oid === EPSON_OID.monoPages2) {
            if (!isNaN(num) && num > 0 && (ep.monoPages == null || num > ep.monoPages)) { ep.monoPages = num; foundAny = true; }
          } else if (vb.oid === EPSON_OID.colorPages || vb.oid === EPSON_OID.colorPages2) {
            if (!isNaN(num) && num > 0 && (ep.colorPages == null || num > ep.colorPages)) { ep.colorPages = num; foundAny = true; }
          } else if (vb.oid === EPSON_OID.copyMono && !isNaN(num)) ep.copyMono = num;
          else if (vb.oid === EPSON_OID.copyColor && !isNaN(num)) ep.copyColor = num;
          else if (vb.oid === EPSON_OID.faxPages && !isNaN(num)) ep.faxPages = num;
          else if (vb.oid === EPSON_OID.scanPages && !isNaN(num)) ep.scanPages = num;
          else if (vb.oid === EPSON_OID.duplexPages && !isNaN(num)) ep.duplexPages = num;
          else if (vb.oid === EPSON_OID.firmware && val.length > 0) ep.firmware = val;
        }
        // If GET returned nothing useful, try walking the Epson counter subtree
        if (!foundAny) {
          console.log(`[SNMP] ${result.ip} Epson counter GETs returned no data, trying walk...`);
          this._walkEpsonCounters(session, result).then(resolve);
          return;
        }
        console.log(`[SNMP] ${result.ip} Epson counters: total=${ep.totalPages}, mono=${ep.monoPages}, color=${ep.colorPages}`);
        resolve();
      });
    });
  }

  /**
   * Walk the Epson enterprise counter subtree as fallback when GETs fail.
   * Some WF-C / ET / EcoTank models only respond to walks on the parent OID.
   */
  _walkEpsonCounters(session, result) {
    // Try multiple Epson enterprise subtrees — different models use different OID trees
    const subtrees = [
      '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1',  // Standard Epson counter tree
      '1.3.6.1.4.1.1248.1.2.2.17.3.1.1',       // Alternative counter tree (some WF/ET models)
      '1.3.6.1.4.1.1248.1.2.2.27.1.1',          // WF-C specific tree
    ];
    
    return new Promise(async (resolve) => {
      const ep = result.epsonData;
      
      for (const subtree of subtrees) {
        if (ep.totalPages != null || ep.monoPages != null) break; // Found data, stop
        
        const isWfcTree = subtree.includes('.27.1.1');
        
        try {
          await new Promise((res) => {
            const tid = setTimeout(() => { res(); }, 5000);
            session.subtree(subtree, (varbinds) => {
              for (const vb of varbinds) {
                if (snmp.isVarbindError(vb)) continue;
                const val = vb.value ? vb.value.toString() : '';
                const num = parseInt(val, 10);
                result.rawOids[vb.oid] = val;
                
                const oidStr = vb.oid;
                
                if (isWfcTree) {
                  // WF-C tree: .27.1.1.3.1.X = mono/ink-level, .27.1.1.4.1.X = color/ink-max
                  // Values > 1000 are page counters, not ink levels
                  if (oidStr.match(/\.27\.1\.1\.3\.1\.\d+$/) && !isNaN(num) && num > 0) {
                    if (num > 1000) {
                      // This is a page counter (mono), not an ink level
                      if (ep.monoPages == null || num > ep.monoPages) ep.monoPages = num;
                      console.log(`[SNMP] ${result.ip} WF-C tree: .27.1.1.3 = ${num} (mono pages)`);
                    }
                  } else if (oidStr.match(/\.27\.1\.1\.4\.1\.\d+$/) && !isNaN(num) && num > 0) {
                    if (num > 1000) {
                      // This is a page counter (color), not an ink max
                      if (ep.colorPages == null || num > ep.colorPages) ep.colorPages = num;
                      console.log(`[SNMP] ${result.ip} WF-C tree: .27.1.1.4 = ${num} (color pages)`);
                    }
                  } else if (oidStr.match(/\.27\.1\.1\.10\.1\.\d+$/) && !isNaN(num) && num > 0) {
                    // .27.1.1.10 = total feeds (some models)
                    console.log(`[SNMP] ${result.ip} WF-C tree: .27.1.1.10 = ${num} (total feeds)`);
                  }
                } else {
                  // Standard tree: .20.X = total, .21.X = mono, .22.X = color
                  if (oidStr.match(/\.20\.\d+$/) && !isNaN(num) && num > 0) {
                    if (ep.totalPages == null || num > ep.totalPages) ep.totalPages = num;
                  } else if (oidStr.match(/\.21\.\d+$/) && !isNaN(num) && num > 0) {
                    if (ep.monoPages == null || num > ep.monoPages) ep.monoPages = num;
                  } else if (oidStr.match(/\.22\.\d+$/) && !isNaN(num) && num > 0) {
                    if (ep.colorPages == null || num > ep.colorPages) ep.colorPages = num;
                  }
                }
              }
            }, (error) => {
              clearTimeout(tid);
              res();
            });
          });
        } catch (err) {
          // Continue to next subtree
        }
      }
      
      console.log(`[SNMP] ${result.ip} Epson counter walk: total=${ep.totalPages}, mono=${ep.monoPages}, color=${ep.colorPages}`);
      resolve();
    });
  }

  probeEpsonInkLevels(session, result) {
    return new Promise((resolve) => {
      const oids = [];
      for (let i = 1; i <= 6; i++) {
        oids.push(`${EPSON_OID.inkLevelBase}.${i}`, `${EPSON_OID.inkMaxBase}.${i}`, `${EPSON_OID.inkNameBase}.${i}`);
      }
      for (let i = 1; i <= 6; i++) {
        oids.push(`${EPSON_OID.wfcInkLevel}.${i}`, `${EPSON_OID.wfcInkMax}.${i}`, `${EPSON_OID.wfcInkName}.${i}`);
      }
      session.get(oids, (error, varbinds) => {
        if (error) { resolve(); return; }
        const inkSlots = {};
        for (const vb of varbinds) {
          if (snmp.isVarbindError(vb)) continue;
          const val = vb.value ? vb.value.toString() : '';
          const parts = vb.oid.split('.');
          const slotIdx = parts[parts.length - 1];
          const oidPrefix = parts.slice(0, -1).join('.');
          if (!inkSlots[slotIdx]) inkSlots[slotIdx] = {};
          result.rawOids[vb.oid] = val;
          
          if (oidPrefix === EPSON_OID.inkLevelBase) { const n = parseInt(val,10); if (!isNaN(n)) { inkSlots[slotIdx].level = n; inkSlots[slotIdx].source = 'std'; } }
          else if (oidPrefix === EPSON_OID.inkMaxBase) { const n = parseInt(val,10); if (!isNaN(n)) inkSlots[slotIdx].max = n; }
          else if (oidPrefix === EPSON_OID.inkNameBase) { if (val.length > 0) inkSlots[slotIdx].name = val; }
          else if (oidPrefix === EPSON_OID.wfcInkLevel) {
            const n = parseInt(val,10);
            if (!isNaN(n)) {
              if (n > 1000) {
                // Value too large to be ink level — it's a page counter (mono pages)
                // Store as page counter in epsonData, NOT as ink level
                const ep = result.epsonData;
                if (ep.monoPages == null || n > ep.monoPages) ep.monoPages = n;
                console.log(`[SNMP] ${result.ip} wfcInkLevel=${n} detected as mono page counter`);
              } else if (!inkSlots[slotIdx].level) {
                inkSlots[slotIdx].level = n; inkSlots[slotIdx].source = 'wfc';
              }
            }
          }
          else if (oidPrefix === EPSON_OID.wfcInkMax) {
            const n = parseInt(val,10);
            if (!isNaN(n)) {
              if (n > 1000) {
                // Value too large to be ink max — it's a page counter (color pages)
                const ep = result.epsonData;
                if (ep.colorPages == null || n > ep.colorPages) ep.colorPages = n;
                console.log(`[SNMP] ${result.ip} wfcInkMax=${n} detected as color page counter`);
              } else if (!inkSlots[slotIdx].max) {
                inkSlots[slotIdx].max = n;
              }
            }
          }
          else if (oidPrefix === EPSON_OID.wfcInkName) { if (val.length > 0 && !inkSlots[slotIdx].name) inkSlots[slotIdx].name = val; }
        }
        const ep = result.epsonData;
        ep.inkSlots = [];
        for (const [idx, slot] of Object.entries(inkSlots)) {
          if (slot.level == null) continue;
          let pct = null;
          if (slot.max && slot.max > 0) { pct = Math.max(0, Math.min(100, Math.round((slot.level / slot.max) * 100))); }
          else if (slot.level >= 0 && slot.level <= 100) { pct = slot.level; }
          ep.inkSlots.push({ index: parseInt(idx), pct, name: slot.name || `Ink ${idx}`, rawLevel: slot.level, rawMax: slot.max });
          if (pct != null) {
            const color = detectColor((slot.name || '').toLowerCase(), '', parseInt(idx), 6);
            if (color === 'black') {
              // WF-C17590 Series: 2 inchiostri neri — primo nel tonerBlack, secondo in tonerBlack2
              if (result.tonerBlack == null) result.tonerBlack = pct;
              else if (result.tonerBlack2 == null && isEpsonWfc17590(result.model)) result.tonerBlack2 = pct;
            }
            else if (color === 'cyan' && result.tonerCyan == null) result.tonerCyan = pct;
            else if (color === 'magenta' && result.tonerMagenta == null) result.tonerMagenta = pct;
            else if (color === 'yellow' && result.tonerYellow == null) result.tonerYellow = pct;
          }
          result.allSupplies.push({ index: 100 + parseInt(idx), pct, description: `Epson ${slot.name || 'Ink '+idx}`, supplyClass: SUPPLY_CLASS_INK, colorant: slot.name||'', rawLevel: slot.level, rawMaxLevel: slot.max, source: 'epson_enterprise' });
        }
        resolve();
      });
    });
  }

  probeEpsonMaintenanceBox(session, result) {
    const oidPairs = [
      [EPSON_OID.maintenanceBox, EPSON_OID.maintenanceMax],
      [EPSON_OID.maintenanceBox2, EPSON_OID.maintenanceMax2],
      [EPSON_OID.maintenanceBox3, EPSON_OID.maintenanceMax3],
    ];
    return this._tryEpsonMaintenanceOids(session, result, oidPairs, 0)
      .then(() => {
        // Fallback: try undocumented WF-C/WF-M OID .16.1.1 (returns direct percentage 0-100).
        // We retry whenever the documented pairs failed to return a usable percentage,
        // including the degenerate case where level=0 and max=0 (typical on WF-M5799).
        const mb = result.epsonData.maintenanceBox;
        if (mb == null || mb === 0) {
          return this._tryEpsonMaintenanceBoxPct(session, result);
        }
      });
  }

  /**
   * Fallback probe for undocumented Epson WF-C maintenance box OID.
   * OID .27.1.1.16.1.1 returns a direct percentage (0-100) on WF-C17590+.
   * This OID is not documented by MPS Monitor DCA — discovered via reverse engineering.
   */
  _tryEpsonMaintenanceBoxPct(session, result) {
    return new Promise((resolve) => {
      session.get([EPSON_OID.maintenanceBoxPct], (error, varbinds) => {
        if (error) { resolve(); return; }
        for (const vb of varbinds) {
          if (snmp.isVarbindError(vb)) continue;
          const num = parseInt(vb.value.toString(), 10);
          result.rawOids[vb.oid] = vb.value.toString();
          if (!isNaN(num) && num >= 0 && num <= 100) {
            console.log(`[SNMP] Epson WF-C maintenance box via undocumented OID .16.1.1: ${num}%`);
            result.epsonData.maintenanceBox = num;
            if (result.wasteToner === null) result.wasteToner = num;
            result.allSupplies.push({ index: 200, pct: num, description: 'Epson Maintenance Box (WF-C)', supplyClass: SUPPLY_CLASS_WASTE, colorant: '', rawLevel: num, rawMaxLevel: 100, source: 'epson_enterprise_undocumented' });
          }
        }
        resolve();
      });
    });
  }

  _tryEpsonMaintenanceOids(session, result, oidPairs, idx) {
    if (idx >= oidPairs.length) return Promise.resolve();
    const [levelOid, maxOid] = oidPairs[idx];
    return new Promise((resolve) => {
      session.get([levelOid, maxOid], (error, varbinds) => {
        if (error) { this._tryEpsonMaintenanceOids(session, result, oidPairs, idx + 1).then(resolve); return; }
        let level = null; let max = null;
        for (const vb of varbinds) {
          if (snmp.isVarbindError(vb)) continue;
          const num = parseInt(vb.value.toString(), 10);
          result.rawOids[vb.oid] = vb.value.toString();
          if (!isNaN(num)) {
            if (vb.oid === levelOid) level = num;
            if (vb.oid === maxOid) max = num;
          }
        }
        // Compute pct only when we have a meaningful pair (level>0 OR max>0).
        // A bare level=0 with max=0/null is a "device returned no data" case — try next pair.
        const hasUsableData = (level != null && level > 0) || (max != null && max > 0);
        if (hasUsableData) {
          const pct = (max && max > 0)
            ? Math.max(0, Math.min(100, Math.round((level / max) * 100)))
            : (level >= 0 && level <= 100 ? level : null);
          if (pct != null) {
            result.epsonData.maintenanceBox = pct;
            if (result.wasteToner === null) result.wasteToner = pct;
            result.allSupplies.push({ index: 200, pct, description: 'Epson Maintenance Box', supplyClass: SUPPLY_CLASS_WASTE, colorant: '', rawLevel: level, rawMaxLevel: max, source: 'epson_enterprise' });
            resolve();
            return;
          }
        }
        this._tryEpsonMaintenanceOids(session, result, oidPairs, idx + 1).then(resolve);
      });
    });
  }

  /**
   * v5.2.0 — Probe esplicito OID enterprise Toshiba e-STUDIO.
   * Lo Standard MIB espone solo `prtMarkerLifeCount` (totale), quindi senza
   * questo probe i contatori mono/colore restano nulli e la dashboard
   * mostra il totale come "mono". Interroghiamo la tabella ufficiale
   * 1.3.6.1.4.1.1129.2.3.50.1.3.21.1.1.x usando ToshibaParser come fonte
   * canonica degli OID. Se il device non li espone, il fallback successivo
   * sarà lo scraping TopAccess (vedi service.cjs._processDiscoveredDevice).
   */
  probeToshibaOids(session, result) {
    const brand = (result.brand || '').toLowerCase();
    const desc = (result.description || '').toLowerCase();
    const model = (result.model || '').toLowerCase();
    const isToshiba =
      brand === 'toshiba' ||
      desc.includes('toshiba') || desc.includes('e-studio') || desc.includes('estudio') ||
      model.includes('toshiba') || model.includes('e-studio') || model.includes('estudio');

    if (!isToshiba) return Promise.resolve();

    const parser = new ToshibaParser();
    const oidsMap = parser.getEnterpriseOIDs();
    const oidList = Object.values(oidsMap);
    if (!oidList.length) return Promise.resolve();

    console.log(`[SNMP] ${result.ip} Toshiba detected — probing ${oidList.length} enterprise OIDs...`);

    // Chunk: net-snmp limita una GET multipla a ~25 OID per pacchetto
    const CHUNK = 20;
    const chunks = [];
    for (let i = 0; i < oidList.length; i += CHUNK) chunks.push(oidList.slice(i, i + CHUNK));

    const varbinds = {};
    let idx = 0;
    const next = () => {
      if (idx >= chunks.length) return Promise.resolve();
      const ch = chunks[idx++];
      return this._snmpGet(session, ch, result.rawOids).then((vals) => {
        Object.assign(varbinds, vals);
        return next();
      });
    };

    // v5.4.2: Walk anche la sotto-tabella contatori .1.3.21 perché su molti
    // modelli e-STUDIO recenti (330AC, 2010AC, 2515AC, 2525AC, 3025AC, 4525AC,
    // 4528A, ecc.) gli indici reali variano per modello e una GET puntuale
    // a `.21.1.1.x.1.1` ritorna noSuchInstance. Il walk cattura tutta la
    // tabella e il parser estrae mono/colore dagli indici corretti.
    const COUNTER_SUBTREE = '1.3.6.1.4.1.1129.2.3.50.1.3.21';
    return next()
      .then(() => this.walkSubtree(session, COUNTER_SUBTREE, result.ip, 'Toshiba counters', result.rawOids))
      .then((walkData) => {
        // walkData usa solo l'ultimo indice come chiave, ma rawOids contiene
        // tutto l'OID completo: passiamo i raw al parser via varbinds.
        for (const [oid, val] of Object.entries(result.rawOids || {})) {
          if (oid.startsWith(COUNTER_SUBTREE + '.')) varbinds[oid] = val;
        }
      })
      .then(() => {
      try {
        const out = parser.parseEnterpriseData(varbinds, result);
        const got = Object.keys(varbinds).length;
        console.log(`[SNMP] ${result.ip} Toshiba enterprise: ${got}/${oidList.length} OIDs returned, mono=${result.counterMono}, color=${result.counterColor}`);
        if (out && out.readings && Array.isArray(out.readings) && out.readings.length) {
          result.allSupplies = result.allSupplies || [];
          for (const r of out.readings) {
            // r già nel formato standardizzato dal parser
            result.allSupplies.push({
              index: 300 + result.allSupplies.length,
              pct: r.pct,
              description: r.description || 'Toshiba supply',
              supplyClass: r.supplyClass || '',
              colorant: r.color || '',
              rawLevel: r.rawLevel,
              rawMaxLevel: r.rawMaxLevel,
              source: r.source || 'snmp_toshiba_status',
            });
          }
        }
      } catch (err) {
        console.warn(`[SNMP] ${result.ip} Toshiba parse error: ${err.message}`);
      }
    })
    .then(() => this._toshibaCommunityFallback(result, parser, varbinds))
    .catch((err) => {
      console.warn(`[SNMP] ${result.ip} Toshiba probe error: ${err.message}`);
    });
  }

  /**
   * v5.4.4 — Option B: se dopo la probe SNMP standard i contatori colore/mono
   * Toshiba sono ancora null/0 su un device che dichiara supporto colore,
   * ritenta con community alternative ('private', 'cnsadmin', 'admin').
   * Molti uffici riconfigurano la community SNMP enterprise per non lasciare
   * 'public' attiva: in quel caso le tabelle .1.3.21.x sono leggibili solo
   * con la community amministrativa.
   */
  _toshibaCommunityFallback(result, parser, varbinds) {
    const isColorModel = /(?:ac|cs)\b|color|colou?r/i.test(result.model || result.description || '');
    const hasColorCounter = result.counterColor != null && result.counterColor > 0;
    if (hasColorCounter || !isColorModel) return Promise.resolve();

    const fallbackCommunities = ['private', 'cnsadmin', 'admin']
      .filter(c => c !== this.community);
    if (!fallbackCommunities.length) return Promise.resolve();

    console.log(`[SNMP] ${result.ip} Toshiba color counter ancora nullo — retry con community: ${fallbackCommunities.join(', ')}`);

    const oidsMap = parser.getEnterpriseOIDs();
    const oidList = Object.values(oidsMap);
    const COUNTER_SUBTREE = '1.3.6.1.4.1.1129.2.3.50.1.3.21';
    const CHUNK = 20;

    const tryCommunity = (community) => {
      return new Promise((resolveTry) => {
        let altSession;
        try {
          altSession = snmp.createSession(result.ip, community, {
            timeout: this.timeout, retries: 1, version: snmp.Version2c,
          });
        } catch (e) {
          resolveTry(false); return;
        }
        const chunks = [];
        for (let i = 0; i < oidList.length; i += CHUNK) chunks.push(oidList.slice(i, i + CHUNK));
        const altVarbinds = {};
        let i = 0;
        const next = () => {
          if (i >= chunks.length) return Promise.resolve();
          return this._snmpGet(altSession, chunks[i++], result.rawOids).then((v) => {
            Object.assign(altVarbinds, v);
            return next();
          });
        };
        next()
          .then(() => this.walkSubtree(altSession, COUNTER_SUBTREE, result.ip, `Toshiba counters (${community})`, result.rawOids))
          .then(() => {
            for (const [oid, val] of Object.entries(result.rawOids || {})) {
              if (oid.startsWith(COUNTER_SUBTREE + '.')) altVarbinds[oid] = val;
            }
            try {
              parser.parseEnterpriseData(altVarbinds, result);
              const ok = result.counterColor != null && result.counterColor > 0;
              console.log(`[SNMP] ${result.ip} fallback community '${community}': ${ok ? 'OK' : 'no color'}, mono=${result.counterMono}, color=${result.counterColor}`);
              if (result.toshibaData) result.toshibaData.snmpCommunityUsed = community;
              try { altSession.close(); } catch {}
              resolveTry(ok);
            } catch (e) {
              try { altSession.close(); } catch {}
              resolveTry(false);
            }
          })
          .catch(() => { try { altSession.close(); } catch {} ; resolveTry(false); });
      });
    };

    return fallbackCommunities.reduce(
      (chain, comm) => chain.then((found) => found ? true : tryCommunity(comm)),
      Promise.resolve(false)
    );
  }
}

function detectColor(description, colorant, index, totalSupplies) {
  // 1. Check description text first (most reliable)
  if (description.includes('black') || description.includes('nero') || description.includes('schwarz') || description.includes('noir') || description.includes(' bk') || description.includes('(bk)') || description.includes('photo black') || description.includes('matte black')) return 'black';
  if (description.includes('cyan') || description.includes('ciano')) return 'cyan';
  if (description.includes('magenta')) return 'magenta';
  if (description.includes('yellow') || description.includes('giallo') || description.includes('jaune') || description.includes('gelb')) return 'yellow';
  // 2. Check colorant value from RFC 3805 colorant table
  if (colorant) {
    if (colorant.includes('black')) return 'black';
    if (colorant.includes('cyan')) return 'cyan';
    if (colorant.includes('magenta')) return 'magenta';
    if (colorant.includes('yellow')) return 'yellow';
  }
  // 3. Fallback to index-based guess (CMYK order)
  const colorMap = ['black', 'cyan', 'magenta', 'yellow'];
  if (index >= 1 && index <= 4) return colorMap[index - 1];
  if (index === 5) return 'black';
  return 'black';
}

function extractBrand(description) {
  const brands = ['hp', 'ricoh', 'xerox', 'canon', 'kyocera', 'konica', 'brother', 'epson', 'lexmark', 'sharp', 'toshiba', 'oki', 'samsung'];
  for (const b of brands) {
    if (description.includes(b)) return b.charAt(0).toUpperCase() + b.slice(1);
  }
  return null;
}

module.exports = { SNMPScanner };
