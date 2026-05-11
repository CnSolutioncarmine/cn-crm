/**
 * Toshiba e-STUDIO Enterprise SNMP Parser
 *
 * Toshiba enterprise OID base: 1.3.6.1.4.1.1129
 *
 * STRATEGIA RICAMBI (v4.9.1):
 *   • Fonte primaria: TopAccess HTTP scraping (Counter.htm + Parts.htm) →
 *     vedi `topaccess-scraper.cjs` (richiede credenziali admin/123456).
 *   • Fallback SNMP sperimentale: tabella .2.3.50.1.2.5.1.x per opzioni
 *     installate e .2.3.50.1.2.7.1.x per status (NON contatori reali, sono
 *     codici di stato usurabili 0=OK / 1=warning / 2=replace).
 *
 * Questo parser estrae anche i metadati ricchi disponibili sotto
 * 1.3.6.1.4.1.1129.2.3.50.1.2.x:
 *   - .3.1.x  → Identità device (modello, firmware, motore, NIC)
 *   - .4.1.x  → Configurazione hardware (vassoi, finitore, NIC firmware,
 *                 PCB serial, MAC, PJL/PCL string, opzioni installate)
 *   - .5.1.x  → Opzioni installate (booklet, ADF, etc.)
 *   - .7.1.x  → Status ricambi (codici 0/1/2, fallback se scraping fallisce)
 */

const { GenericParser } = require('./generic.cjs');

const TOSHIBA_BASE = '1.3.6.1.4.1.1129.2.3.50.1.2';
// Counter table base (parallel branch, .1.3.x instead of .1.2.x)
const TOSHIBA_COUNTERS_BASE = '1.3.6.1.4.1.1129.2.3.50.1.3';

class ToshibaParser extends GenericParser {
  constructor() {
    super();
    this.brand = 'toshiba';
    this.confidence = 85;
  }

  getEnterpriseOIDs() {
    return {
      // === Identità device (.2.3.1.x) ===
      pcbSerial:       `${TOSHIBA_BASE}.3.1.2.1.1`,   // MFP14033264
      modelName:       `${TOSHIBA_BASE}.3.1.3.1.1`,   // TOSHIBA e-STUDIO330AC
      firmwareVersion: `${TOSHIBA_BASE}.3.1.4.1.1`,   // V34.3.0.652.00
      engineFirmware:  `${TOSHIBA_BASE}.3.1.5.1.1`,   // V0.159.5.0
      regionCode:      `${TOSHIBA_BASE}.3.1.7.1.1`,   // 6 = EU
      countryCode:     `${TOSHIBA_BASE}.3.1.11.1.1`,  // 4
      colorSupport:    `${TOSHIBA_BASE}.3.1.12.1.1`,  // 22 = colore + altre flag
      printSpeedBw:    `${TOSHIBA_BASE}.3.1.13.1.1`,
      maxPaperSize:    `${TOSHIBA_BASE}.3.1.15.1.1`,
      duplexSupport:   `${TOSHIBA_BASE}.3.1.16.1.1`,
      finisherCode:    `${TOSHIBA_BASE}.3.1.17.1.1`,
      printSpeedColor: `${TOSHIBA_BASE}.3.1.18.1.1`,
      copySpeed:       `${TOSHIBA_BASE}.3.1.19.1.1`,
      systemFirmware1: `${TOSHIBA_BASE}.3.1.26.1.1`,
      systemFirmware2: `${TOSHIBA_BASE}.3.1.27.1.1`,
      systemFirmware3: `${TOSHIBA_BASE}.3.1.28.1.1`,
      bootRomVersion:  `${TOSHIBA_BASE}.3.1.29.1.1`,
      ipsFirmware:     `${TOSHIBA_BASE}.3.1.31.1.1`,
      panelFirmware:   `${TOSHIBA_BASE}.3.1.33.1.1`,
      uiVersion:       `${TOSHIBA_BASE}.3.1.34.1.1`,
      tonerSupport:    `${TOSHIBA_BASE}.3.1.36.1.1`,

      // === Configurazione hardware (.2.4.1.x) ===
      hwModelCode:     `${TOSHIBA_BASE}.4.1.2.1.1`,   // H440 (e-STUDIO 330AC)
      modelLong:       `${TOSHIBA_BASE}.4.1.3.1.1`,   // TOSHIBA e-STUDIO330AC
      mainBoardFw:     `${TOSHIBA_BASE}.4.1.5.1.1`,   // 440M-09
      systemFw:        `${TOSHIBA_BASE}.4.1.14.1.1`,  // 440S-06
      langPackFw:      `${TOSHIBA_BASE}.4.1.18.1.1`,  // 440L-03
      nicFirmware:     `${TOSHIBA_BASE}.4.1.21.1.1`,  // TP01NIC0W0111
      productSerial:   `${TOSHIBA_BASE}.4.1.28.1.1`,  // CRGL24972
      pjlIdString:     `${TOSHIBA_BASE}.4.1.32.1.1`,  // MANUFACTURER:TOSHIBA;MODEL:...;
      finisherFw:      `${TOSHIBA_BASE}.4.1.37.1.1`,  // 440F-01
      regionLanguage:  `${TOSHIBA_BASE}.4.1.20.1.1`,

      // === Status ricambi sperimentali (.2.7.1.x) ===
      // Codici status: 0=OK, 1=Near End, 2=Replace, 3=Not Installed
      // Fallback usato solo se TopAccess scraping non disponibile.
      partStatusDrumK:       `${TOSHIBA_BASE}.7.1.2.1.1`,
      partStatusDrumC:       `${TOSHIBA_BASE}.7.1.2.1.2`,
      partStatusDrumM:       `${TOSHIBA_BASE}.7.1.2.1.3`,
      partStatusDrumY:       `${TOSHIBA_BASE}.7.1.2.1.4`,
      partStatusDeveloperK:  `${TOSHIBA_BASE}.7.1.2.1.5`,
      partStatusDeveloperC:  `${TOSHIBA_BASE}.7.1.2.1.6`,
      partStatusDeveloperM:  `${TOSHIBA_BASE}.7.1.2.1.7`,
      partStatusDeveloperY:  `${TOSHIBA_BASE}.7.1.2.1.8`,
      partStatusFuser:       `${TOSHIBA_BASE}.7.1.2.1.9`,
      partStatusTransferBelt:`${TOSHIBA_BASE}.7.1.2.1.10`,
      partStatusWasteBox:    `${TOSHIBA_BASE}.7.1.2.1.11`,

      // === Contatori print/copy/fax/scan (.1.3.21.1.1.x) ===
      // Tabella Toshiba e-STUDIO Print Counter (somma per categoria).
      // Disponibili sui modelli enterprise (e-STUDIO 330AC, 2515AC,
      // 3025AC, 4525AC, ecc.) come fallback al TopAccess scraping.
      counterCopyColor:  `${TOSHIBA_COUNTERS_BASE}.21.1.1.3.1.1`,
      counterCopyMono:   `${TOSHIBA_COUNTERS_BASE}.21.1.1.4.1.1`,
      counterTotalColor: `${TOSHIBA_COUNTERS_BASE}.21.1.1.5.1.1`,
      counterTotalMono:  `${TOSHIBA_COUNTERS_BASE}.21.1.1.6.1.1`,
      counterPrintColor: `${TOSHIBA_COUNTERS_BASE}.21.1.1.7.1.1`,
      counterPrintMono:  `${TOSHIBA_COUNTERS_BASE}.21.1.1.8.1.1`,
      counterFax:        `${TOSHIBA_COUNTERS_BASE}.21.2.1.3.1.1`,
      counterScan:       `${TOSHIBA_COUNTERS_BASE}.21.2.1.4.1.1`,

      // === Variante community-confirmed (.1.3.21.6.1.2.1.x) ===
      // Layout reale verificato sulla e-STUDIO 330AC (firmware V34.3.0.652.00 / IP 192.168.1.213)
      // confrontando con la pagina TopAccess "Contatore totale":
      //   .1 = COLORE (Full Color) cumulative (Total = Print + Copy)
      //   .2 = riservato/Twin Color (sempre 0 sui modelli AC entry-level)
      //   .3 = MONO (Nero) cumulative (Total = Print + Copy)
      //   .4 = TOTALE generale (= .1 + .2 + .3, combacia con prtMarkerLifeCount = 90999)
      //   .8 = riservato
      // Sotto-rami:
      //   .21.6.1.3.1.x = Print only
      //   .21.6.1.4.1.x = Copy only
      //   .21.6.1.5/6/7.1.x = altri (Fax, Scan, ecc., spesso a 0)
      counterColorAlt:      `${TOSHIBA_COUNTERS_BASE}.21.6.1.2.1.1`,
      counterTwinColorAlt:  `${TOSHIBA_COUNTERS_BASE}.21.6.1.2.1.2`,
      counterMonoAlt:       `${TOSHIBA_COUNTERS_BASE}.21.6.1.2.1.3`,
      counterTotalAlt:      `${TOSHIBA_COUNTERS_BASE}.21.6.1.2.1.4`,
      // Print-only breakdown
      counterPrintColorAlt: `${TOSHIBA_COUNTERS_BASE}.21.6.1.3.1.1`,
      counterPrintMonoAlt:  `${TOSHIBA_COUNTERS_BASE}.21.6.1.3.1.3`,
      counterPrintTotalAlt: `${TOSHIBA_COUNTERS_BASE}.21.6.1.3.1.4`,
      // Copy-only breakdown
      counterCopyColorAlt:  `${TOSHIBA_COUNTERS_BASE}.21.6.1.4.1.1`,
      counterCopyMonoAlt:   `${TOSHIBA_COUNTERS_BASE}.21.6.1.4.1.3`,
      counterCopyTotalAlt:  `${TOSHIBA_COUNTERS_BASE}.21.6.1.4.1.4`,
    };
  }

  /**
   * Mappa codice status Toshiba → percentuale stimata.
   * Toshiba non espone percentuali precise via SNMP, solo stati discreti.
   *   0 = OK            → 100%
   *   1 = Near End      → 20%
   *   2 = Replace Now   → 5%
   *   3 = Not Installed → null
   */
  _statusCodeToPct(code) {
    const n = parseInt(code, 10);
    if (isNaN(n)) return null;
    switch (n) {
      case 0: return 100;
      case 1: return 20;
      case 2: return 5;
      case 3: return null;
      default: return null;
    }
  }

  /**
   * Estrai metadati Toshiba dai varbinds raccolti.
   * I contatori veri arrivano via TopAccess scraping (vedi `topaccess-scraper.cjs`)
   * — qui popoliamo metadati, firmware e supply come fallback.
   */
  parseEnterpriseData(varbinds, result) {
    const readings = [];
    const oids = this.getEnterpriseOIDs();
    const meta = {};

    for (const [oid, val] of Object.entries(varbinds)) {
      if (val === null || val === undefined || val === '') continue;
      const trimmed = String(val).trim();
      if (!trimmed) continue;

      switch (oid) {
        case oids.pcbSerial:       meta.pcbSerial = trimmed; break;
        case oids.modelName:       meta.modelName = trimmed; break;
        case oids.firmwareVersion: meta.firmwareVersion = trimmed; break;
        case oids.engineFirmware:  meta.engineFirmware = trimmed; break;
        case oids.systemFw:        meta.systemFw = trimmed; break;
        case oids.mainBoardFw:     meta.mainBoardFw = trimmed; break;
        case oids.langPackFw:      meta.langPackFw = trimmed; break;
        case oids.nicFirmware:     meta.nicFirmware = trimmed; break;
        case oids.productSerial:   meta.productSerial = trimmed; break;
        case oids.pjlIdString:     meta.pjlIdString = trimmed; break;
        case oids.finisherFw:      meta.finisherFw = trimmed; break;
        case oids.hwModelCode:     meta.hwModelCode = trimmed; break;
        case oids.modelLong:       meta.modelLong = trimmed; break;
        case oids.bootRomVersion:  meta.bootRomVersion = trimmed; break;
        case oids.ipsFirmware:     meta.ipsFirmware = trimmed; break;
        case oids.panelFirmware:   meta.panelFirmware = trimmed; break;
        case oids.uiVersion:       meta.uiVersion = trimmed; break;
      }

      // Capacità colore: bit-flag in regione .12 (es. 22 indica supporto colore)
      if (oid === oids.colorSupport) {
        const num = parseInt(trimmed, 10);
        if (!isNaN(num)) meta.colorSupportCode = num;
      }
    }

    // === Fallback supply via SNMP status codes (.7.1.2.1.x) ===
    // Solo se TopAccess scraping non ha già popolato i ricambi.
    const supplyMap = [
      { oid: oids.partStatusDrumK,       type: 'drum',         color: 'black',   name: 'Drum Black' },
      { oid: oids.partStatusDrumC,       type: 'drum',         color: 'cyan',    name: 'Drum Cyan' },
      { oid: oids.partStatusDrumM,       type: 'drum',         color: 'magenta', name: 'Drum Magenta' },
      { oid: oids.partStatusDrumY,       type: 'drum',         color: 'yellow',  name: 'Drum Yellow' },
      { oid: oids.partStatusDeveloperK,  type: 'developer',    color: 'black',   name: 'Developer Black' },
      { oid: oids.partStatusDeveloperC,  type: 'developer',    color: 'cyan',    name: 'Developer Cyan' },
      { oid: oids.partStatusDeveloperM,  type: 'developer',    color: 'magenta', name: 'Developer Magenta' },
      { oid: oids.partStatusDeveloperY,  type: 'developer',    color: 'yellow',  name: 'Developer Yellow' },
      { oid: oids.partStatusFuser,       type: 'fuser',        color: null,      name: 'Fuser Unit' },
      { oid: oids.partStatusTransferBelt,type: 'belt',         color: null,      name: 'Transfer Belt' },
      { oid: oids.partStatusWasteBox,    type: 'waste_toner',  color: null,      name: 'Waste Toner Box' },
    ];

    const partStatus = {};
    for (const s of supplyMap) {
      const raw = varbinds[s.oid];
      if (raw === undefined || raw === null || raw === '') continue;
      const pct = this._statusCodeToPct(raw);
      if (pct === null) continue;
      partStatus[`${s.type}_${s.color || 'unit'}`] = { code: parseInt(raw, 10), pct };
      readings.push(this.createSupplyReading(s.type, s.color, s.name, pct, 'snmp_enterprise_status', pct, 100));
    }
    if (Object.keys(partStatus).length > 0) {
      meta.partStatusFallback = partStatus;
    }

    // Firmware "principale" composto (più informativo della sola firmwareVersion)
    if (meta.firmwareVersion || meta.mainBoardFw || meta.systemFw) {
      result.firmware = result.firmware || meta.firmwareVersion || meta.mainBoardFw || meta.systemFw;
    }

    // === Estrai contatori print/copy/fax/scan dalla tabella .1.3.21.x ===
    // Questi contatori sono "sticky" sui modelli e-STUDIO recenti e
    // rappresentano la fonte SNMP più attendibile quando TopAccess non è
    // disponibile o richiede credenziali admin.
    const parseIntSafe = (v) => {
      if (v === null || v === undefined || v === '') return null;
      const n = parseInt(String(v).trim(), 10);
      return isNaN(n) || n < 0 ? null : n;
    };

    const cTotalMono  = parseIntSafe(varbinds[oids.counterTotalMono]);
    const cTotalColor = parseIntSafe(varbinds[oids.counterTotalColor]);
    const cPrintMono  = parseIntSafe(varbinds[oids.counterPrintMono]);
    const cPrintColor = parseIntSafe(varbinds[oids.counterPrintColor]);
    const cCopyMono   = parseIntSafe(varbinds[oids.counterCopyMono]);
    const cCopyColor  = parseIntSafe(varbinds[oids.counterCopyColor]);
    const cFax        = parseIntSafe(varbinds[oids.counterFax]);
    const cScan       = parseIntSafe(varbinds[oids.counterScan]);

    // Total = print + copy se non disponibile direttamente
    const totalMono = cTotalMono != null ? cTotalMono :
      ((cPrintMono != null || cCopyMono != null) ? (cPrintMono || 0) + (cCopyMono || 0) : null);
    const totalColor = cTotalColor != null ? cTotalColor :
      ((cPrintColor != null || cCopyColor != null) ? (cPrintColor || 0) + (cCopyColor || 0) : null);

    if (totalMono != null) result.counterMono = totalMono;
    if (totalColor != null) result.counterColor = totalColor;
    if (totalMono != null && totalColor != null) result.counterTotal = totalMono + totalColor;

    // === Fallback variante .21.6.1.2.1.x (community-confirmed Copytechnet) ===
    // Usata su e-STUDIO 3015AC e modelli che non popolano .21.1.x.
    if (result.counterColor == null || result.counterColor === 0) {
      const altColor = parseIntSafe(varbinds[oids.counterColorAlt]);
      if (altColor != null && altColor > 0) {
        result.counterColor = altColor;
        meta.counterColorSource = 'snmp_alt_21.6';
      }
    }
    if (result.counterMono == null || result.counterMono === 0) {
      const altMono = parseIntSafe(varbinds[oids.counterMonoAlt]);
      if (altMono != null && altMono > 0) {
        result.counterMono = altMono;
        meta.counterMonoSource = 'snmp_alt_21.6';
      }
    }
    if (result.counterTotal == null || result.counterTotal === 0) {
      const altTotal = parseIntSafe(varbinds[oids.counterTotalAlt]);
      if (altTotal != null && altTotal > 0) {
        result.counterTotal = altTotal;
      }
    }

    // Breakdown print/copy dalla variante .21.6 (popola metadati per dashboard)
    const altPrintColor = parseIntSafe(varbinds[oids.counterPrintColorAlt]);
    const altPrintMono  = parseIntSafe(varbinds[oids.counterPrintMonoAlt]);
    const altCopyColor  = parseIntSafe(varbinds[oids.counterCopyColorAlt]);
    const altCopyMono   = parseIntSafe(varbinds[oids.counterCopyMonoAlt]);
    if (altPrintColor != null && meta.counterPrintColor == null) meta.counterPrintColor = altPrintColor;
    if (altPrintMono  != null && meta.counterPrintMono  == null) meta.counterPrintMono  = altPrintMono;
    if (altCopyColor  != null && meta.counterCopyColor  == null) meta.counterCopyColor  = altCopyColor;
    if (altCopyMono   != null && meta.counterCopyMono   == null) meta.counterCopyMono   = altCopyMono;

    // Se il `.2` (totale alt) è vuoto ma abbiamo mono+color, derivalo come somma.
    // Questo è il caso tipico delle e-STUDIO 330AC.
    if ((result.counterTotal == null || result.counterTotal === 0) &&
        result.counterMono != null && result.counterColor != null) {
      result.counterTotal = result.counterMono + result.counterColor;
      meta.counterTotalSource = 'derived_mono_plus_color';
    }

    // Salva i breakdown per dashboard avanzate
    if (cPrintMono != null) meta.counterPrintMono = cPrintMono;
    if (cPrintColor != null) meta.counterPrintColor = cPrintColor;
    if (cCopyMono != null) meta.counterCopyMono = cCopyMono;
    if (cCopyColor != null) meta.counterCopyColor = cCopyColor;
    if (cFax != null) meta.counterFax = cFax;
    if (cScan != null) meta.counterScan = cScan;

    // === v5.4.2: Discovery dinamica contatori da walk sotto-tabella .1.3.21.3.1 ===
    // Su molti e-STUDIO la tabella contatori usa indici variabili. Il walk
    // (eseguito dallo scanner) popola varbinds con OID nella forma
    // `1.3.6.1.4.1.1129.2.3.50.1.3.21.3.1.<colonna>.1.<rigaIdx>` dove:
    //   - colonna 8 = label testuale ("Print", "Copy", "Total", "Color", "Black", ecc.)
    //   - colonna 9 = tipologia (codice numerico stabile per modello)
    //   - colonna 6 = valore contatore
    // Strategia: raccogliamo (label, valore) per riga e classifichiamo via regex.
    const COUNTER_BASE = '1.3.6.1.4.1.1129.2.3.50.1.3.21.3.1';
    const rowsByIdx = {};
    for (const [oid, val] of Object.entries(varbinds)) {
      if (!oid.startsWith(COUNTER_BASE + '.')) continue;
      const tail = oid.slice(COUNTER_BASE.length + 1).split('.');
      // tail = [colonna, '1', rigaIdx]
      if (tail.length < 3) continue;
      const col = tail[0];
      const rowIdx = tail[2];
      if (!rowsByIdx[rowIdx]) rowsByIdx[rowIdx] = {};
      rowsByIdx[rowIdx][col] = String(val ?? '').trim();
    }
    let walkMono = 0, walkColor = 0, walkCopyColor = 0, walkCopyMono = 0;
    let walkPrintMono = 0, walkPrintColor = 0, found = false;
    for (const row of Object.values(rowsByIdx)) {
      const label = (row['8'] || row['2'] || '').toLowerCase();
      const value = parseIntSafe(row['6'] || row['7'] || row['5']);
      if (!label || value == null) continue;
      const isColor = /color|colou?r|colore|full\s*color/.test(label);
      const isMono  = /black|mono|b\/w|b&w|nero|bw\b/.test(label);
      const isCopy  = /copy|copia/.test(label);
      const isPrint = /print|stampa|pcl|ps/.test(label);
      if (isColor && isCopy)  { walkCopyColor  = Math.max(walkCopyColor,  value); found = true; }
      if (isMono  && isCopy)  { walkCopyMono   = Math.max(walkCopyMono,   value); found = true; }
      if (isColor && isPrint) { walkPrintColor = Math.max(walkPrintColor, value); found = true; }
      if (isMono  && isPrint) { walkPrintMono  = Math.max(walkPrintMono,  value); found = true; }
      if (isColor && !isCopy && !isPrint) { walkColor = Math.max(walkColor, value); found = true; }
      if (isMono  && !isCopy && !isPrint) { walkMono  = Math.max(walkMono,  value); found = true; }
    }
    if (found) {
      const sumColor = walkColor || (walkCopyColor + walkPrintColor);
      const sumMono  = walkMono  || (walkCopyMono  + walkPrintMono);
      if (sumColor > 0 && (result.counterColor == null || result.counterColor === 0)) {
        result.counterColor = sumColor;
      }
      if (sumMono > 0 && (result.counterMono == null || result.counterMono === 0)) {
        result.counterMono = sumMono;
      }
      if (walkCopyColor > 0)  meta.counterCopyColor  = walkCopyColor;
      if (walkCopyMono > 0)   meta.counterCopyMono   = walkCopyMono;
      if (walkPrintColor > 0) meta.counterPrintColor = walkPrintColor;
      if (walkPrintMono > 0)  meta.counterPrintMono  = walkPrintMono;
      meta.counterDiscoverySource = 'snmp_walk_21.3.1';
    }

    // Salva metadati strutturati per uso lato server (extended_telemetry)
    result.toshibaData = meta;

    return { readings, confidence: this.confidence };
  }
}

module.exports = { ToshibaParser, TOSHIBA_BASE };
