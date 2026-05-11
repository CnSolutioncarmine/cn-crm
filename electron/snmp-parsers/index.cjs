/**
 * SNMP Parser Registry — Modular brand-specific OID parsers
 * Each parser provides enterprise OIDs and parsing logic for a specific brand.
 */

const { GenericParser } = require('./generic.cjs');
const { EpsonParser } = require('./epson.cjs');
const { KyoceraParser } = require('./kyocera.cjs');
const { RicohParser } = require('./ricoh.cjs');
const { BrotherParser } = require('./brother.cjs');
const { HPParser } = require('./hp.cjs');
const { XeroxParser } = require('./xerox.cjs');
const { CanonParser } = require('./canon.cjs');
const { KonicaParser } = require('./konica.cjs');
const { SharpParser } = require('./sharp.cjs');
const { OkiParser } = require('./oki.cjs');
const { ToshibaParser } = require('./toshiba.cjs');

const PARSERS = {
  epson: new EpsonParser(),
  kyocera: new KyoceraParser(),
  ricoh: new RicohParser(),
  brother: new BrotherParser(),
  hp: new HPParser(),
  xerox: new XeroxParser(),
  canon: new CanonParser(),
  konica: new KonicaParser(),
  sharp: new SharpParser(),
  oki: new OkiParser(),
  toshiba: new ToshibaParser(),
};

const GENERIC = new GenericParser();

function getParser(brand) {
  if (!brand) return GENERIC;
  const b = brand.toLowerCase();
  for (const [key, parser] of Object.entries(PARSERS)) {
    if (b.includes(key)) return parser;
  }
  // Aliases
  if (b.includes('hewlett')) return PARSERS.hp;
  if (b.includes('lanier') || b.includes('savin')) return PARSERS.ricoh;
  if (b.includes('develop') || b.includes('minolta')) return PARSERS.konica;
  if (b.includes('e-studio') || b.includes('estudio')) return PARSERS.toshiba;
  return GENERIC;
}

module.exports = { getParser, PARSERS, GENERIC };
