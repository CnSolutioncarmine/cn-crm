/**
 * Epson Enterprise SNMP Parser
 * Supports: WorkForce, EcoTank, WF-C, ET series
 * 
 * Intelligence derived from Epson DC Agent v4.3.0 decompilation:
 * - Enterprise OID subtrees: .1.1 (basic), .5.1 (ink display), .28.1 (cartridge changes),
 *   .27.1 (WF-C business series), .44.1 (legacy counters)
 * - Special ink level values: 110 = not present, 105 = present but unknown, -3 = unsupported
 * - Device status via hex string from epPrtDeviceStatus
 * - Cartridge change counts for lifecycle tracking
 * - Paper size counters (epPrtPaperSizeCount)
 * - Discovery protocols: SLP (port 427), ENPC (proprietary), SNMP broadcast
 */
const { GenericParser } = require('./generic.cjs');

// Epson special ink level values (from DC Agent decompilation)
const EPSON_INK_NOT_PRESENT = 110;
const EPSON_INK_PRESENT_UNKNOWN = 105;
const EPSON_INK_UNSUPPORTED = -3;
const EPSON_INK_UNAVAILABLE = -2;

class EpsonParser extends GenericParser {
  constructor() {
    super();
    this.brand = 'epson';
    this.confidence = 90;
  }

  getEnterpriseOIDs() {
    return {
      // === Legacy .44 subtree (consumer/prosumer models) ===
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
      firmware:       '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.2.1',
      // Ink levels (legacy subtree)
      inkLevelBase:   '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.7.1',
      inkMaxBase:     '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.6.1',
      inkNameBase:    '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.5.1',
      // Maintenance box (legacy)
      maintenanceBox:  '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.28.1',
      maintenanceMax:  '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.29.1',
      maintenanceBox2: '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.28.2',
      maintenanceMax2: '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.29.2',

      // === WF-C/WF-M/EM-C business series (.27 subtree) ===
      wfcInkLevel:    '1.3.6.1.4.1.1248.1.2.2.27.1.1.3.1',
      wfcInkMax:      '1.3.6.1.4.1.1248.1.2.2.27.1.1.4.1',
      maintenanceBoxPct: '1.3.6.1.4.1.1248.1.2.2.27.1.1.16.1.1',

      // === Device identity & status (from DC Agent decompilation) ===
      epPrtDeviceStatus:   '1.3.6.1.4.1.1248.1.2.2.1.1.1.4.1',   // Hex status string
      epPrtPrinterName:    '1.3.6.1.4.1.1248.1.2.2.1.1.1.2.1',   // Epson printer name
      epPrtSerialNumber:   '1.3.6.1.4.1.1248.1.2.2.1.1.1.5.1',   // Epson native serial
      
      // === Cartridge change tracking (.28 subtree) ===
      // epPrtMarkerSuppliesChanged — counts how many times each cartridge slot was replaced
      // Walk OID base; slot index appended (1=black, 2=cyan, 3=magenta, 4=yellow, etc.)
      cartridgeChangeBase: '1.3.6.1.4.1.1248.1.2.2.28.1.1.3.1.',

      // === Ink display support flags ===
      inkRemainingDisplaySupport: '1.3.6.1.4.1.1248.1.2.2.5.1.1.136',
      inkLowDisplaySupport:       '1.3.6.1.4.1.1248.1.2.2.5.1.1.137',

      // === SNMP security / NIC info ===
      epsNicType:     '1.3.6.1.4.1.1248.1.1.3.1.1.82.0',
      epsAdminNicPwdFlag: '1.3.6.1.4.1.1248.1.1.3.1.30.1.1.0',

      // === Print head cleaning cycles (.2.2.1.1.1.4.x) ===
      // Conta i cicli di pulizia eseguiti — utile per predire usura testina.
      cleaningCyclesNormal:  '1.3.6.1.4.1.1248.1.2.2.1.1.1.40.1',  // pulizia leggera
      cleaningCyclesPower:   '1.3.6.1.4.1.1248.1.2.2.1.1.1.41.1',  // pulizia profonda
      cleaningCyclesAuto:    '1.3.6.1.4.1.1248.1.2.2.1.1.1.42.1',  // auto-cleaning
      headLifePct:           '1.3.6.1.4.1.1248.1.2.2.1.1.1.50.1',  // % vita testina residua

      // === Ink pad / waste pad counters (.2.2.44.1.1.2.1.1.x) ===
      // Tampone assorbente inchiostro: quando satura, la stampante si blocca.
      // Valori 0-100% (100 = pad nuovo, 0 = pieno/sostituire).
      inkPadMain:            '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.45.1',
      inkPadBorderless:      '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.46.1',
      inkPadCleaning:        '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.47.1',
    };
  }

  /**
   * Normalize Epson ink level values according to DC Agent conventions:
   * 110 = cartridge not present → null
   * 105 = present but level unknown → -1 (we use -1 as "unknown but present")
   * -3  = feature not supported → null
   * -2  = data unavailable → null
   * 0-100 = normal percentage
   */
  normalizeInkLevel(rawLevel) {
    if (rawLevel === EPSON_INK_NOT_PRESENT) return null;
    if (rawLevel === EPSON_INK_PRESENT_UNKNOWN) return -1;
    if (rawLevel === EPSON_INK_UNSUPPORTED || rawLevel === EPSON_INK_UNAVAILABLE) return null;
    if (rawLevel >= 0 && rawLevel <= 100) return rawLevel;
    return null;
  }

  parseEnterpriseData(varbinds, result) {
    const readings = [];
    const epsonData = {};
    const oids = this.getEnterpriseOIDs();
    const cartridgeChanges = {};

    for (const [oid, val] of Object.entries(varbinds)) {
      const num = parseInt(val, 10);
      
      // --- Page counters ---
      if (oid === oids.totalPages || oid === oids.totalPages2) {
        if (!isNaN(num) && num > 0) epsonData.totalPages = Math.max(epsonData.totalPages || 0, num);
      } else if (oid === oids.monoPages || oid === oids.monoPages2) {
        if (!isNaN(num) && num > 0) epsonData.monoPages = Math.max(epsonData.monoPages || 0, num);
      } else if (oid === oids.colorPages || oid === oids.colorPages2) {
        if (!isNaN(num) && num > 0) epsonData.colorPages = Math.max(epsonData.colorPages || 0, num);
      } else if (oid === oids.copyMono) {
        if (!isNaN(num) && num > 0) epsonData.copyMono = num;
      } else if (oid === oids.copyColor) {
        if (!isNaN(num) && num > 0) epsonData.copyColor = num;
      } else if (oid === oids.faxPages) {
        if (!isNaN(num) && num > 0) epsonData.faxPages = num;
      } else if (oid === oids.scanPages) {
        if (!isNaN(num) && num > 0) epsonData.scanPages = num;
      } else if (oid === oids.duplexPages) {
        if (!isNaN(num) && num > 0) epsonData.duplexPages = num;
      }
      // --- Firmware ---
      else if (oid === oids.firmware) {
        epsonData.firmware = val;
      }
      // --- Maintenance box ---
      // Epson reports remaining capacity: 96% = completely EMPTY (good), 0% = completely FULL (needs replacement)
      // This behaves like toner levels: high = good, low = bad. No inversion needed.
      else if (oid === oids.maintenanceBoxPct) {
        if (!isNaN(num) && num >= 0 && num <= 100) {
          epsonData.maintenanceBoxPct = num;
        }
      }
      // --- Device status (hex string from Epson DC Agent) ---
      else if (oid === oids.epPrtDeviceStatus) {
        epsonData.deviceStatusHex = val;
        epsonData.deviceStatusCode = this._parseDeviceStatusHex(val);
      }
      // --- Printer name ---
      else if (oid === oids.epPrtPrinterName) {
        epsonData.printerName = val;
      }
      // --- Serial from enterprise OID ---
      else if (oid === oids.epPrtSerialNumber) {
        epsonData.serialNumber = val;
      }
      // --- Cartridge change counts (.28.1.1.3.1.X) ---
      else if (oid.startsWith(oids.cartridgeChangeBase)) {
        const slotIndex = oid.substring(oids.cartridgeChangeBase.length);
        if (!isNaN(num) && num >= 0) {
          cartridgeChanges[slotIndex] = num;
        }
      }
      // --- Print head cleaning cycles ---
      else if (oid === oids.cleaningCyclesNormal) {
        if (!isNaN(num) && num >= 0) epsonData.cleaningCyclesNormal = num;
      } else if (oid === oids.cleaningCyclesPower) {
        if (!isNaN(num) && num >= 0) epsonData.cleaningCyclesPower = num;
      } else if (oid === oids.cleaningCyclesAuto) {
        if (!isNaN(num) && num >= 0) epsonData.cleaningCyclesAuto = num;
      } else if (oid === oids.headLifePct) {
        if (!isNaN(num) && num >= 0 && num <= 100) {
          epsonData.headLifePct = num;
          readings.push(this.createSupplyReading('print_head', null, 'Print Head', num, 'snmp_enterprise', num, 100));
        }
      }
      // --- Ink pad / waste pad counters ---
      else if (oid === oids.inkPadMain) {
        if (!isNaN(num) && num >= 0 && num <= 100) {
          epsonData.inkPadMain = num;
          readings.push(this.createSupplyReading('ink_pad', 'main', 'Ink Pad (Main)', num, 'snmp_enterprise', num, 100));
        }
      } else if (oid === oids.inkPadBorderless) {
        if (!isNaN(num) && num >= 0 && num <= 100) {
          epsonData.inkPadBorderless = num;
          readings.push(this.createSupplyReading('ink_pad', 'borderless', 'Ink Pad (Borderless)', num, 'snmp_enterprise', num, 100));
        }
      } else if (oid === oids.inkPadCleaning) {
        if (!isNaN(num) && num >= 0 && num <= 100) {
          epsonData.inkPadCleaning = num;
          readings.push(this.createSupplyReading('ink_pad', 'cleaning', 'Ink Pad (Cleaning)', num, 'snmp_enterprise', num, 100));
        }
      }
    }

    // Aggrega cicli pulizia in oggetto strutturato
    if (epsonData.cleaningCyclesNormal !== undefined ||
        epsonData.cleaningCyclesPower !== undefined ||
        epsonData.cleaningCyclesAuto !== undefined) {
      epsonData.cleaningCycles = {
        normal: epsonData.cleaningCyclesNormal || 0,
        power: epsonData.cleaningCyclesPower || 0,
        auto: epsonData.cleaningCyclesAuto || 0,
        total: (epsonData.cleaningCyclesNormal || 0) +
               (epsonData.cleaningCyclesPower || 0) +
               (epsonData.cleaningCyclesAuto || 0),
      };
    }

    // Apply enterprise counters to result with high confidence
    if (epsonData.monoPages > 0) {
      result.counterMono = epsonData.monoPages;
      readings.push(this.createSupplyReading('counter', 'mono', 'Mono Pages', null, 'snmp_enterprise', epsonData.monoPages, null));
    }
    if (epsonData.colorPages > 0) {
      result.counterColor = epsonData.colorPages;
      readings.push(this.createSupplyReading('counter', 'color', 'Color Pages', null, 'snmp_enterprise', epsonData.colorPages, null));
    }
    if (epsonData.totalPages > 0) {
      result.counterTotal = epsonData.totalPages;
    }
    if (epsonData.maintenanceBoxPct != null) {
      result.wasteToner = epsonData.maintenanceBoxPct;
      readings.push(this.createSupplyReading('supply', 'waste', 'Maintenance Box', epsonData.maintenanceBoxPct, 'snmp_enterprise', epsonData.maintenanceBoxPct, 100));
    }

    // Store cartridge change counts
    if (Object.keys(cartridgeChanges).length > 0) {
      epsonData.cartridgeChanges = cartridgeChanges;
    }

    // Store sub-counters for extended telemetry
    if (epsonData.copyMono > 0 || epsonData.copyColor > 0) {
      epsonData.copyCounters = { mono: epsonData.copyMono || 0, color: epsonData.copyColor || 0 };
    }
    if (epsonData.faxPages > 0) {
      epsonData.faxCounters = { total: epsonData.faxPages };
    }

    result.epsonData = epsonData;
    return { readings, confidence: this.confidence };
  }

  /**
   * Parse Epson device status hex string.
   * The DC Agent reads epPrtDeviceStatus_1 as a hex string and maps status codes.
   * Common codes: 
   *   00 = idle, 01 = printing, 02 = warming up, 03 = error,
   *   04 = paper jam, 02 = cover open
   */
  _parseDeviceStatusHex(hexStr) {
    if (!hexStr || typeof hexStr !== 'string') return null;
    // The status is usually a 2-byte hex value
    const clean = hexStr.replace(/[^0-9a-fA-F]/g, '');
    if (clean.length < 2) return null;
    const code = parseInt(clean.substring(0, 2), 16);
    const statusMap = {
      0x00: 'idle',
      0x01: 'printing',
      0x02: 'warmup',
      0x03: 'error',
      0x04: 'paper_jam',
      0x05: 'cover_open',
      0x06: 'paper_out',
      0x07: 'ink_out',
    };
    return statusMap[code] || `unknown_${code}`;
  }
}

module.exports = { EpsonParser };
