/**
 * Consumable Type Detector
 *
 * Auto-detects the consumable type (toner_black, drum_cyan, ink_yellow, etc.)
 * by analyzing the part number and description text.
 *
 * Returns one of the values used in CONSUMABLE_TYPES on the Consumabili page.
 */

export type ConsumableType =
  | "toner_black"
  | "toner_cyan"
  | "toner_magenta"
  | "toner_yellow"
  | "drum"
  | "drum_black"
  | "drum_cyan"
  | "drum_magenta"
  | "drum_yellow"
  | "maintenance_kit"
  | "waste_toner"
  | "fuser"
  | "belt"
  | "ink_black"
  | "ink_cyan"
  | "ink_magenta"
  | "ink_yellow";

interface DetectionResult {
  type: ConsumableType | null;
  color: string | null;
  confidence: "high" | "medium" | "low";
}

// Color keyword dictionaries (multilingual: IT/EN/DE/FR + common abbreviations)
const COLOR_PATTERNS = {
  black: [
    /\b(black|nero|noir|schwarz|negro|preto)\b/i,
    /\b(bk|blk|k)\b/i,
    /\(k\)/i,
  ],
  cyan: [
    /\b(cyan|ciano|cian|cyaan|cyano)\b/i,
    /\b(cy|cyn|c)\b/i,
    /\(c\)/i,
  ],
  magenta: [
    /\b(magenta|magente)\b/i,
    /\b(mg|mag|m)\b/i,
    /\(m\)/i,
  ],
  yellow: [
    /\b(yellow|giallo|jaune|gelb|amarillo|amarelo)\b/i,
    /\b(yl|ylw|y)\b/i,
    /\(y\)/i,
  ],
} as const;

// Type keywords (ordered by specificity — more specific first)
const TYPE_PATTERNS: Array<{ type: ConsumableType; patterns: RegExp[] }> = [
  // Waste / recovery containers (must come before generic toner)
  {
    type: "waste_toner",
    patterns: [
      /\b(waste|vaschetta|recupero|residu|abfall|maintenance\s*box|wasted?\s*toner)\b/i,
      /\b(wt|wb|mb)\b/i,
    ],
  },
  // Maintenance kits
  {
    type: "maintenance_kit",
    patterns: [
      /\b(maintenance\s*kit|kit\s*manutenzione|wartungs|service\s*kit|kit\s*servizio)\b/i,
      /\b(mk|mtk)[-\s]?\d/i,
    ],
  },
  // Fuser units
  {
    type: "fuser",
    patterns: [
      /\b(fuser|fusore|fixiereinheit|four|fixing\s*unit|fixing\s*assembly)\b/i,
      /\b(fk)[-\s]?\d/i,
    ],
  },
  // Transfer belts
  {
    type: "belt",
    patterns: [
      /\b(belt|cinghia|transferband|courroie|transfer\s*unit|itb|intermediate\s*transfer)\b/i,
    ],
  },
  // Drums
  {
    type: "drum",
    patterns: [
      /\b(drum|tamburo|trommel|imaging\s*unit|photoconductor|opc|image\s*drum)\b/i,
      /\b(dr|du|dk)[-\s]?\d/i,
    ],
  },
  // Ink (inkjet) — must come before "toner" because some lasers use "toner"
  {
    type: "ink_black",
    patterns: [
      /\b(ink\s*cartridge|cartuccia\s*inchiostro|inchiostro|tinte|encre|tinta)\b/i,
    ],
  },
  // Toner (laser)
  {
    type: "toner_black",
    patterns: [
      /\b(toner|cartridge|cartuccia\s*toner)\b/i,
      /\b(tn|tk|cf|ce|cb|cc|q\d{4})/i,
    ],
  },
];

/**
 * Detect the color from a text string.
 */
function detectColor(text: string): "black" | "cyan" | "magenta" | "yellow" | null {
  for (const [color, patterns] of Object.entries(COLOR_PATTERNS)) {
    for (const pattern of patterns) {
      if (pattern.test(text)) {
        return color as "black" | "cyan" | "magenta" | "yellow";
      }
    }
  }
  return null;
}

/**
 * Detect the base consumable family (toner / ink / drum / etc).
 */
function detectFamily(
  text: string
): "toner" | "ink" | "drum" | "maintenance_kit" | "waste_toner" | "fuser" | "belt" | null {
  for (const { type, patterns } of TYPE_PATTERNS) {
    for (const pattern of patterns) {
      if (pattern.test(text)) {
        if (type === "toner_black") return "toner";
        if (type === "ink_black") return "ink";
        if (type === "drum") return "drum";
        if (type === "maintenance_kit") return "maintenance_kit";
        if (type === "waste_toner") return "waste_toner";
        if (type === "fuser") return "fuser";
        if (type === "belt") return "belt";
      }
    }
  }
  return null;
}

/**
 * Combine family + color into the final consumable_type value.
 */
function combine(
  family: ReturnType<typeof detectFamily>,
  color: ReturnType<typeof detectColor>
): ConsumableType | null {
  if (!family) return null;

  // Families without color variants
  if (family === "maintenance_kit") return "maintenance_kit";
  if (family === "waste_toner") return "waste_toner";
  if (family === "fuser") return "fuser";
  if (family === "belt") return "belt";

  // Drum: with or without color
  if (family === "drum") {
    if (color === "black") return "drum_black";
    if (color === "cyan") return "drum_cyan";
    if (color === "magenta") return "drum_magenta";
    if (color === "yellow") return "drum_yellow";
    return "drum";
  }

  // Toner / ink: require a color (default to black if none found)
  const finalColor = color ?? "black";
  if (family === "toner") {
    return (`toner_${finalColor}` as ConsumableType);
  }
  if (family === "ink") {
    return (`ink_${finalColor}` as ConsumableType);
  }

  return null;
}

/**
 * Public API: detect consumable type from part number + description.
 *
 * The two strings are concatenated and normalised before matching.
 * If the description is more descriptive (typical case) it dominates;
 * the part number is used mainly to extract color hints (e.g. "TN-247Y").
 */
export function detectConsumableType(
  partNumber: string,
  description: string
): DetectionResult {
  const pn = (partNumber || "").trim();
  const desc = (description || "").trim();

  if (!pn && !desc) {
    return { type: null, color: null, confidence: "low" };
  }

  const combined = `${desc} ${pn}`;

  // Color: prefer description, fall back to part number
  const color = detectColor(desc) ?? detectColor(pn);

  // Family detection
  const family = detectFamily(combined);
  const type = combine(family, color);

  // Confidence heuristic
  let confidence: DetectionResult["confidence"] = "low";
  if (family && color) confidence = "high";
  else if (family) confidence = "medium";

  // Map color to italian label for the "color" field
  const colorLabel = color
    ? { black: "nero", cyan: "ciano", magenta: "magenta", yellow: "giallo" }[color]
    : null;

  return { type, color: colorLabel, confidence };
}
