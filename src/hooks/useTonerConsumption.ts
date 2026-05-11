import { useMemo } from "react";

export interface TonerData {
  monoCostPerPage?: number;
  monoCartridgePrice?: number;
  monoYield?: number;
  colorCostPerPage?: number;
  colorCartridgePrice?: number;
  colorYield?: number;
}

export interface TonerConsumptionResult {
  // Resa effettiva (adattata alla copertura)
  effectiveMonoYield: number;
  effectiveColorYield: number;
  
  // Copie totali nel periodo
  totalMonoCopies: number;
  totalColorCopies: number;
  
  // Cartucce consumate
  monoCartridgesConsumed: number;
  colorCartridgesConsumed: number;
  totalCartridgesConsumed: number;
  
  // Spedizioni calcolate
  calculatedShippingsPerYear: number;
  totalShippingsInContract: number;
  
  // Costi toner
  monoTonerCost: number;
  colorTonerCost: number;
  totalTonerCost: number;
  
  // Suggerimenti
  coverageImpact: "low" | "medium" | "high" | "very_high";
  suggestion: string;
}

/**
 * Calcola il consumo di toner e le spedizioni in base a:
 * - Volume mensile (mono/colore)
 * - Percentuale di copertura
 * - Resa base del toner (specificata al 5%)
 * - Durata del contratto
 * 
 * Formula resa effettiva: Resa base × (5 / copertura%)
 * Es: 43.900 pagine @ 5% → 10.975 pagine @ 20%
 */
export function useTonerConsumption(
  monthlyMono: number,
  monthlyColor: number,
  coveragePercent: number,
  durationMonths: number,
  tonerData: TonerData | null,
  isColor: boolean = false
): TonerConsumptionResult {
  return useMemo(() => {
    // Default values
    const baseMonoYield = tonerData?.monoYield || 10000;
    const baseColorYield = tonerData?.colorYield || 5000;
    const monoCartridgePrice = tonerData?.monoCartridgePrice || 50;
    const colorCartridgePrice = tonerData?.colorCartridgePrice || 80;
    
    // Assicurati che la copertura sia almeno 1%
    const safeCoverage = Math.max(coveragePercent, 1);
    
    // Calcola resa effettiva (resa base è specificata al 5%)
    // Formula: resa_effettiva = resa_base × (5 / copertura_attuale)
    const effectiveMonoYield = Math.round(baseMonoYield * (5 / safeCoverage));
    const effectiveColorYield = Math.round(baseColorYield * (5 / safeCoverage));
    
    // Copie totali nel periodo
    const totalMonoCopies = monthlyMono * durationMonths;
    const totalColorCopies = isColor ? (monthlyColor * durationMonths) : 0;
    
    // Cartucce consumate
    const monoCartridgesConsumed = effectiveMonoYield > 0 
      ? totalMonoCopies / effectiveMonoYield 
      : 0;
    const colorCartridgesConsumed = (isColor && effectiveColorYield > 0) 
      ? totalColorCopies / effectiveColorYield 
      : 0;
    
    // Per stampanti colore, consideriamo 4 cartucce (CMYK) per set
    // Ma le cartucce colore (CMY) si consumano insieme, il nero separato
    // Semplificazione: conteggiamo le consegne di cartucce
    const totalCartridgesConsumed = monoCartridgesConsumed + colorCartridgesConsumed;
    
    // Anni del contratto
    const durationYears = durationMonths / 12;
    
    // Spedizioni totali = cartucce consumate (arrotondate per eccesso per sicurezza)
    // Ogni spedizione porta 1 set di cartucce
    const totalShippingsInContract = Math.ceil(totalCartridgesConsumed);
    
    // Spedizioni per anno
    const calculatedShippingsPerYear = durationYears > 0 
      ? totalShippingsInContract / durationYears 
      : 0;
    
    // Costi toner
    const monoTonerCost = monoCartridgesConsumed * monoCartridgePrice;
    const colorTonerCost = colorCartridgesConsumed * colorCartridgePrice;
    const totalTonerCost = monoTonerCost + colorTonerCost;
    
    // Valutazione impatto copertura
    let coverageImpact: "low" | "medium" | "high" | "very_high";
    let suggestion: string;
    
    if (safeCoverage <= 5) {
      coverageImpact = "low";
      suggestion = "Copertura standard. Resa toner ottimale.";
    } else if (safeCoverage <= 10) {
      coverageImpact = "medium";
      suggestion = "Copertura media. Consumo toner nella norma.";
    } else if (safeCoverage <= 20) {
      coverageImpact = "high";
      suggestion = "Copertura alta. Prevedi spedizioni più frequenti.";
    } else {
      coverageImpact = "very_high";
      suggestion = "Copertura molto alta. Considera scorte toner presso cliente.";
    }
    
    return {
      effectiveMonoYield,
      effectiveColorYield,
      totalMonoCopies,
      totalColorCopies,
      monoCartridgesConsumed,
      colorCartridgesConsumed,
      totalCartridgesConsumed,
      calculatedShippingsPerYear,
      totalShippingsInContract,
      monoTonerCost,
      colorTonerCost,
      totalTonerCost,
      coverageImpact,
      suggestion,
    };
  }, [monthlyMono, monthlyColor, coveragePercent, durationMonths, tonerData, isColor]);
}
