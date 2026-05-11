import type {
  Configuration,
  PrinterModel,
  RecommendationInput,
  RecommendationResult,
  RecommendationWarning,
  RentalRate,
} from "./types";

/**
 * Motore di raccomandazione "Il Dottore delle Stampanti".
 *
 * Logica:
 *  1. Sceglie la famiglia/modello in base a esigenze + volumi + formati
 *  2. Sceglie l'allestimento (standard/medium/full)
 *  3. Arrotonda i volumi al pacchetto copie successivo presente in listino
 *  4. Estrae le 2 opzioni 36 vs 60 mesi
 *  5. Restituisce alternative (upgrade) e warning su incoerenze
 */

const MONO_PACKAGES = [500, 1000, 2000, 3000, 5000, 7500, 10000];
const COLOR_PACKAGES = [0, 50, 100, 200, 300, 500, 1000];

function roundToPackage(value: number, packages: number[]): number {
  for (const p of packages) {
    if (value <= p) return p;
  }
  return packages[packages.length - 1];
}

function pickModel(input: RecommendationInput, models: PrinterModel[]): { code: string; reasoning: string[] } {
  const reasoning: string[] = [];
  if (input.forceModelCode) {
    reasoning.push(`Modello forzato manualmente: ${input.forceModelCode}`);
    return { code: input.forceModelCode, reasoning };
  }

  const isMfp = input.needs.copy || input.needs.scan || input.needs.fax;
  const needsA3 = input.paperFormat.some((f) => f === "A3" || f === "A3+" || f === "banner");
  const monoVol = input.monthlyVolume.mono;
  const colorVol = input.monthlyVolume.color;
  const scanVol = input.monthlyVolume.scan;
  const totalVol = monoVol + colorVol;

  // La EM-C8101 gestisce i formati oltre A4: in caso di richiesta A3/A3+/banner
  // deve essere proposta come modello corretto, senza warning bloccanti.
  if (needsA3) {
    reasoning.push("Formato oltre A4 richiesto → EM-C8101.");
    return { code: "EM-C8101", reasoning };
  }

  // Colore A4 (gamma EPSON EM-/EP-)
  if (input.color || colorVol > 0) {
    if (input.color && colorVol === 0) {
      reasoning.push("Cliente richiede colore ma non ha indicato volume → presumo basso volume.");
    }
    if (totalVol > 4000 || (input.highScanVolume && isMfp)) {
      reasoning.push("Colore + volumi elevati → EM-C8101 (top di gamma).");
      return { code: "EM-C8101", reasoning };
    }
    if (totalVol > 1500 || (isMfp && totalVol > 800)) {
      reasoning.push("Colore + volumi medio-alti → EM-C8100 (fascia intermedia).");
      return { code: "EM-C8100", reasoning };
    }
    if (isMfp) {
      reasoning.push("Multifunzione colore A4 entry → EM-C800.");
      return { code: "EM-C800", reasoning };
    }
    reasoning.push("Solo stampante colore A4 → EP-C800.");
    return { code: "EP-C800", reasoning };
  }

  // Mono A4 (EPSON WorkForce)
  if (isMfp) {
    reasoning.push("Multifunzione mono A4 → WF-M5899.");
    return { code: "WF-M5899", reasoning };
  }
  reasoning.push("Solo stampante mono A4 → WF-M5399.");
  return { code: "WF-M5399", reasoning };
}

function pickConfiguration(input: RecommendationInput): { configuration: Configuration; reasoning: string[] } {
  const reasoning: string[] = [];
  const totalVol = input.monthlyVolume.mono + input.monthlyVolume.color;

  // Regola esplicita richiesta dal vendor:
  // - cassetto carta aggiuntivo + mobiletto/cabinet → FULL
  // - solo cassetto carta aggiuntivo (o capienza elevata) → MEDIUM
  // - solo mobiletto/cabinet → FULL (il mobiletto richiede il pacchetto completo)
  // - nessuno dei due → BASE
  const extraTray = input.needsExtraTray || input.highCapacityPaper;
  const cabinet = input.needsCabinet;

  if (cabinet && extraTray) {
    reasoning.push("FULL: selezionati sia cassetto carta aggiuntivo sia mobiletto/cabinet.");
    return { configuration: "full", reasoning };
  }
  if (cabinet) {
    reasoning.push("FULL: selezionato mobiletto/cabinet.");
    return { configuration: "full", reasoning };
  }
  if (extraTray) {
    reasoning.push("MEDIUM: selezionato cassetto carta aggiuntivo.");
    return { configuration: "medium", reasoning };
  }
  // Escalation di sicurezza in base al volume / requisiti avanzati
  if (
    input.finishing ||
    input.securityFeatures ||
    input.perUserAccount ||
    input.sector === "studio_legale" ||
    input.sector === "showroom"
  ) {
    reasoning.push("FULL: richiesti finiture/sicurezza/account utente.");
    return { configuration: "full", reasoning };
  }
  if (totalVol > 2000) {
    reasoning.push("MEDIUM: volume mensile > 2.000 copie.");
    return { configuration: "medium", reasoning };
  }
  reasoning.push("BASE (solo corpo MIF): nessun cassetto aggiuntivo né mobiletto richiesto.");
  return { configuration: "standard", reasoning };
}

function detectWarnings(input: RecommendationInput, modelCode: string, models: PrinterModel[]): RecommendationWarning[] {
  const warnings: RecommendationWarning[] = [];

  if (!input.needs.print && !input.needs.copy) {
    warnings.push({ level: "warning", message: "Nessuna esigenza di stampa o copia selezionata." });
  }
  if (!input.needs.copy && !input.needs.scan && !input.needs.fax && (input.needs.scan || input.needs.fax)) {
    warnings.push({ level: "warning", message: "Selezionata 'solo stampa' ma anche scan/fax: incongruenza." });
  }
  if (!input.color && input.monthlyVolume.color > 0) {
    warnings.push({ level: "warning", message: "Modalità B/N selezionata ma volumi colore > 0: ignoro il colore." });
  }
  const m = models.find((x) => x.code === modelCode);
  if (m && !m.supports_a3 && input.paperFormat.some((f) => f !== "A4")) {
    warnings.push({ level: "error", message: `Il modello ${modelCode} non supporta formati diversi da A4.` });
  }
  return warnings;
}

function findAlternatives(modelCode: string, models: PrinterModel[]): string[] {
  const sorted = [...models].sort((a, b) => a.sort_order - b.sort_order);
  const idx = sorted.findIndex((m) => m.code === modelCode);
  if (idx < 0) return [];
  return sorted.slice(idx + 1, idx + 3).map((m) => m.code);
}

/**
 * Trova la riga di listino più vicina per (modello, configurazione, durata, copie).
 * Strategia:
 *  1. Filtra per model+config+duration+listino attivi
 *  2. Cerca la riga col pacchetto >= richiesto (sia mono che color)
 *  3. Se non trovata, prende la più alta disponibile
 */
function findRate(
  rates: RentalRate[],
  modelCode: string,
  configuration: Configuration,
  duration: 36 | 60,
  monoTarget: number,
  colorTarget: number,
  preferredListino: "DLL" | "GRENKE"
): RentalRate | null {
  const candidates = rates
    .filter(
      (r) =>
        r.is_active &&
        r.model_code === modelCode &&
        r.configuration === configuration &&
        r.duration_months === duration
    )
    .sort((a, b) => {
      // Prima il listino preferito
      if (a.listino !== b.listino) {
        if (a.listino === preferredListino) return -1;
        if (b.listino === preferredListino) return 1;
      }
      // Poi pacchetto crescente
      const ka = a.mono_copies_included * 1000 + a.color_copies_included;
      const kb = b.mono_copies_included * 1000 + b.color_copies_included;
      return ka - kb;
    });

  if (candidates.length === 0) return null;

  const match = candidates.find(
    (r) => r.mono_copies_included >= monoTarget && r.color_copies_included >= colorTarget
  );
  return match || candidates[candidates.length - 1];
}

export function runRecommendation(
  input: RecommendationInput,
  models: PrinterModel[],
  rates: RentalRate[],
  preferredListino: "DLL" | "GRENKE" = "DLL"
): RecommendationResult {
  const reasoning: string[] = [];
  const { code: modelCode, reasoning: modelReasoning } = pickModel(input, models);
  reasoning.push(...modelReasoning);

  const { configuration, reasoning: configReasoning } = pickConfiguration(input);
  reasoning.push(...configReasoning);

  const monoTarget = roundToPackage(input.monthlyVolume.mono, MONO_PACKAGES);
  const colorTarget = input.color ? roundToPackage(input.monthlyVolume.color, COLOR_PACKAGES) : 0;

  const rate36 = findRate(rates, modelCode, configuration, 36, monoTarget, colorTarget, preferredListino);
  const rate60 = findRate(rates, modelCode, configuration, 60, monoTarget, colorTarget, preferredListino);

  const options = [];
  if (rate36) {
    options.push({
      duration: 36 as const,
      monthly_fee: Number(rate36.monthly_fee),
      vendor_compensation: Number(rate36.vendor_compensation),
      rate_id: rate36.id,
    });
  }
  if (rate60) {
    options.push({
      duration: 60 as const,
      monthly_fee: Number(rate60.monthly_fee),
      vendor_compensation: Number(rate60.vendor_compensation),
      rate_id: rate60.id,
    });
  }

  const warnings = detectWarnings(input, modelCode, models);
  if (options.length === 0) {
    warnings.push({
      level: "error",
      message: `Nessuna riga di listino trovata per ${modelCode} ${configuration}. Contatta l'amministratore.`,
    });
  }
  if (rate36?.needs_review || rate60?.needs_review) {
    warnings.push({
      level: "warning",
      message: "Una o più righe del listino sono in revisione: prezzo soggetto a verifica.",
    });
  }

  return {
    recommendedModel: modelCode,
    configuration,
    copyPackage: { mono: monoTarget, color: colorTarget },
    options,
    warnings,
    alternatives: findAlternatives(modelCode, models),
    reasoning,
  };
}