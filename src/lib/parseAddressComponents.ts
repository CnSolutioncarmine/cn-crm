/**
 * Parses an Italian address string to extract CAP, city, province, and street number.
 * Examples:
 *   "Via Roma Verso Scampia 54/C 54/D - 80144 NAPOLI"
 *   "Viale della Resistenza 227, 80145 Napoli (NA)"
 */
export interface ParsedAddress {
  via: string;
  nr: string;
  cap: string;
  citta: string;
  provincia: string;
}

export function parseAddressComponents(address: string | null | undefined): ParsedAddress {
  const result: ParsedAddress = { via: "", nr: "", cap: "", citta: "", provincia: "" };
  if (!address) return result;

  const trimmed = address.trim();

  // Extract province: (XX) pattern — 2 uppercase letters in parentheses
  const provMatch = trimmed.match(/\(([A-Za-z]{2})\)/);
  if (provMatch) {
    result.provincia = provMatch[1].toUpperCase();
  }

  // Extract CAP: 5 consecutive digits
  const capMatch = trimmed.match(/\b(\d{5})\b/);
  if (capMatch) {
    result.cap = capMatch[1];
  }

  // Extract city: text after CAP (cleaned of province parentheses and trailing punctuation)
  if (capMatch) {
    const afterCap = trimmed.substring(trimmed.indexOf(capMatch[1]) + 5).trim();
    // Remove province in parentheses, dashes, commas
    const cityClean = afterCap
      .replace(/\([A-Za-z]{2}\)/, "")
      .replace(/^[\s,\-–—]+/, "")
      .replace(/[\s,\-–—]+$/, "")
      .trim();
    if (cityClean) {
      result.citta = cityClean;
    }
  }

  // Extract street (everything before the CAP or province, minus trailing separators)
  if (capMatch) {
    const beforeCap = trimmed.substring(0, trimmed.indexOf(capMatch[1])).trim();
    result.via = beforeCap.replace(/[\s,\-–—]+$/, "").trim();
  } else {
    // No CAP found — use full address as via
    result.via = trimmed.replace(/\([A-Za-z]{2}\)/, "").trim();
  }

  // Try to extract street number from the via portion
  // Patterns: "Via Roma 54/C", "Via Roma, 227", "Via Roma n. 12"
  const nrMatch = result.via.match(/[\s,]+(?:n\.?\s*)?(\d+(?:\s*[\/\\]\s*[A-Za-z0-9]+)*)\s*$/i);
  if (nrMatch) {
    result.nr = nrMatch[1].trim();
    result.via = result.via.substring(0, result.via.lastIndexOf(nrMatch[1])).replace(/[\s,]+$/, "").trim();
  }

  return result;
}
