/**
 * Hex/Encoding utilities — Ported from MPS Monitor decompilation
 * Handles HP CodePages, Hex-STRING, OCTET STRING conversions
 */

// HP CodePage prefixes to strip (from OidRef.HP class)
const HP_CODEPAGE_PREFIXES = [
  'FDE8', // CodePage1
  '0115', // CodePage2
  '0001', // CodePage3
  '0015', // CodePage4
];

/**
 * Check if a string contains control characters (non-printable)
 */
function hasControlChars(s) {
  if (!s || typeof s !== 'string') return false;
  return /[^\x20-\x7E\xA0-\xFF]/.test(s);
}

/**
 * Check if a string is a hex-encoded value
 */
function isHexString(s, sep = ' ') {
  if (!s || s.length === 0) return false;
  const pattern = sep === '-' ? /^([0-9A-Fa-f]{2}-)*[0-9A-Fa-f]{2}$/ : /^([0-9A-Fa-f]{2}\s)*[0-9A-Fa-f]{2}$/;
  return pattern.test(s.trim());
}

/**
 * Convert hex string to UTF-8 string
 */
function hexToString(hex) {
  if (!hex) return '';
  const clean = hex.replace(/[-\s]/g, '');
  const bytes = [];
  for (let i = 0; i < clean.length; i += 2) {
    bytes.push(parseInt(clean.substring(i, i + 2), 16));
  }
  return Buffer.from(bytes).toString('utf8').replace(/\0/g, '');
}

/**
 * Convert SNMP value from hex to string, handling HP CodePages
 * Replicates MPS Monitor's ConvertFromHexToString method
 */
function convertFromHexToString(value, isHP = false) {
  if (!value || typeof value !== 'string') return value;
  
  // If it's already a clean string, return as-is
  if (!hasControlChars(value)) return value.trim();

  // Try to interpret as hex
  let hex = value;
  
  // Strip common SNMP type prefixes
  const prefixes = ['STRING: ', 'Hex-STRING: ', 'OCTET STRING HEX: ', 'OCTET STRING: '];
  for (const prefix of prefixes) {
    if (hex.startsWith(prefix)) {
      hex = hex.substring(prefix.length);
      break;
    }
  }

  // Clean hex string
  hex = hex.replace(/[-\s]/g, '').toUpperCase();

  // Strip HP CodePage prefixes
  if (isHP) {
    for (const cp of HP_CODEPAGE_PREFIXES) {
      if (hex.startsWith(cp)) {
        hex = hex.substring(cp.length);
        break;
      }
    }
  }

  // Convert hex bytes to string
  try {
    return hexToString(hex);
  } catch {
    return value.trim();
  }
}

/**
 * Parse Xerox model string — removes firmware version suffix
 * Replicates MPS Monitor's GetXeroxModel method
 */
function parseXeroxModel(modelRaw) {
  if (!modelRaw) return modelRaw;
  
  // Try to remove version pattern (v1.2.3)
  const versionMatch = modelRaw.match(/^(.+?)(?:v[\d.\s])/i);
  if (versionMatch) {
    return versionMatch[1].replace(/[,;]/g, '').trim();
  }
  
  // Fallback: cut at first separator
  for (const sep of [';', ',', '-']) {
    const idx = modelRaw.indexOf(sep);
    if (idx > -1) return modelRaw.substring(0, idx).trim();
  }
  
  return modelRaw;
}

/**
 * Apply model parsing directive (from MPS Monitor discovery)
 * Directives: R-N (remove N from right), L-N (remove N from left), 
 *             D-pattern (delete regex), XEROX (special parsing)
 */
function applyModelDirective(model, directive) {
  if (!model || !directive) return model;
  
  const parts = directive.split('-');
  if (parts.length < 2) return model;
  
  const cmd = parts[0].toUpperCase();
  const param = parts.slice(1).join('-');
  
  switch (cmd) {
    case 'R': {
      const n = parseInt(param);
      return model.substring(0, model.length - n);
    }
    case 'L': {
      const n = parseInt(param);
      return model.substring(n);
    }
    case 'D':
      return model.replace(new RegExp(param, 'gi'), '').trim();
    case 'XEROX':
      return parseXeroxModel(model);
    default:
      return model;
  }
}

module.exports = {
  hasControlChars,
  isHexString,
  hexToString,
  convertFromHexToString,
  parseXeroxModel,
  applyModelDirective,
  HP_CODEPAGE_PREFIXES,
};
