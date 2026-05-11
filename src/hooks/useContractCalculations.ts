import { useMemo } from "react";
import { differenceInMonths, differenceInDays, addMonths } from "date-fns";
import type { BillingFrequency } from "@/hooks/useContracts";

// Billing frequency multipliers
export const BILLING_FREQUENCY_MULTIPLIERS: Record<BillingFrequency, number> = {
  mensile: 1,
  trimestrale: 3,
  semestrale: 6,
  annuale: 12,
  biennale: 24,
  quinquennale: 60,
};

export const BILLING_FREQUENCY_LABELS: Record<BillingFrequency, string> = {
  mensile: "Mensile",
  trimestrale: "Trimestrale",
  semestrale: "Semestrale",
  annuale: "Annuale",
  biennale: "Biennale",
  quinquennale: "Quinquennale",
};

export interface PriceTierPreview {
  from: number;
  to: number | null;
  pricePerCopy: number;
  label: string;
}

export interface CounterGroupPreview {
  name: string;
  type: "bw" | "color";
  frequency: BillingFrequency;
  includedCopiesPerPeriod: number;
  extraCopyCost: number;
  tiers: PriceTierPreview[];
}

export interface AbsoluteThresholdInfo {
  totalThreshold: number;
  periodsInContract: number;
  copiesPerPeriod: number;
  type: "bw" | "color";
  tiers: PriceTierPreview[];
}

export interface EarlyTerminationCalculation {
  remainingMonths: number;
  monthlyFee: number;
  penaltyAmount: number;
  proRataAbsoluteThresholdMono: number;
  proRataAbsoluteThresholdColor: number;
}

interface ContractCalculationInput {
  startDate: Date;
  durationMonths: number;
  monthlyFee: number;
  includedCopiesBw: number;
  includedCopiesColor: number;
  extraCopyCostBw: number;
  extraCopyCostColor: number;
  copiesBillingFrequencyMono: BillingFrequency;
  copiesBillingFrequencyColor: BillingFrequency;
  thresholdType: "relative" | "absolute";
  absoluteThresholdMono: number;
  absoluteThresholdColor: number;
  currentDate?: Date;
}

/**
 * Calculate the number of copies included per billing period
 */
export function calculateIncludedCopiesPerPeriod(
  monthlyIncludedCopies: number,
  billingFrequency: BillingFrequency
): number {
  const multiplier = BILLING_FREQUENCY_MULTIPLIERS[billingFrequency];
  return monthlyIncludedCopies * multiplier;
}

/**
 * Calculate remaining months from current date to contract end
 */
export function calculateRemainingMonths(
  startDate: Date,
  durationMonths: number,
  currentDate: Date = new Date()
): number {
  const endDate = addMonths(startDate, durationMonths);
  const remaining = differenceInMonths(endDate, currentDate);
  return Math.max(0, remaining);
}

/**
 * Calculate early termination penalty
 * Formula: Penalty = Monthly fee × Remaining months
 */
export function calculateEarlyTerminationPenalty(
  monthlyFee: number,
  remainingMonths: number
): number {
  return monthlyFee * remainingMonths;
}

/**
 * Calculate pro-rata absolute threshold for early termination
 */
export function calculateProRataThreshold(
  totalThreshold: number,
  durationMonths: number,
  elapsedMonths: number
): number {
  if (durationMonths <= 0) return 0;
  return Math.round((totalThreshold / durationMonths) * elapsedMonths);
}

/**
 * Generate price tier preview for counter groups
 */
export function generatePriceTiersPreview(
  includedCopiesPerPeriod: number,
  extraCopyCost: number
): PriceTierPreview[] {
  return [
    {
      from: 0,
      to: includedCopiesPerPeriod,
      pricePerCopy: 0,
      label: `Incluse (0 - ${includedCopiesPerPeriod.toLocaleString("it-IT")} copie)`,
    },
    {
      from: includedCopiesPerPeriod + 1,
      to: null,
      pricePerCopy: extraCopyCost,
      label: `Eccedenze (da ${(includedCopiesPerPeriod + 1).toLocaleString("it-IT")} copie)`,
    },
  ];
}

/**
 * Generate absolute threshold price tiers
 */
export function generateAbsoluteThresholdTiers(
  absoluteThreshold: number,
  extraCopyCost: number
): PriceTierPreview[] {
  if (absoluteThreshold <= 0) return [];
  
  return [
    {
      from: 0,
      to: absoluteThreshold,
      pricePerCopy: 0,
      label: `Incluse nella soglia (0 - ${absoluteThreshold.toLocaleString("it-IT")} copie)`,
    },
    {
      from: absoluteThreshold + 1,
      to: null,
      pricePerCopy: extraCopyCost,
      label: `Eccedenze (da ${(absoluteThreshold + 1).toLocaleString("it-IT")} copie)`,
    },
  ];
}

/**
 * Main hook for contract calculations
 */
export function useContractCalculations(input: ContractCalculationInput) {
  const {
    startDate,
    durationMonths,
    monthlyFee,
    includedCopiesBw,
    includedCopiesColor,
    extraCopyCostBw,
    extraCopyCostColor,
    copiesBillingFrequencyMono,
    copiesBillingFrequencyColor,
    thresholdType,
    absoluteThresholdMono,
    absoluteThresholdColor,
    currentDate = new Date(),
  } = input;

  // Included copies per billing period
  const includedCopiesBwPerPeriod = useMemo(
    () => calculateIncludedCopiesPerPeriod(includedCopiesBw, copiesBillingFrequencyMono),
    [includedCopiesBw, copiesBillingFrequencyMono]
  );

  const includedCopiesColorPerPeriod = useMemo(
    () => calculateIncludedCopiesPerPeriod(includedCopiesColor, copiesBillingFrequencyColor),
    [includedCopiesColor, copiesBillingFrequencyColor]
  );

  // Counter group previews for relative thresholds
  const counterGroupsBw = useMemo((): CounterGroupPreview => ({
    name: "Gruppo Contatori B/N",
    type: "bw",
    frequency: copiesBillingFrequencyMono,
    includedCopiesPerPeriod: includedCopiesBwPerPeriod,
    extraCopyCost: extraCopyCostBw,
    tiers: generatePriceTiersPreview(includedCopiesBwPerPeriod, extraCopyCostBw),
  }), [copiesBillingFrequencyMono, includedCopiesBwPerPeriod, extraCopyCostBw]);

  const counterGroupsColor = useMemo((): CounterGroupPreview => ({
    name: "Gruppo Contatori Colore",
    type: "color",
    frequency: copiesBillingFrequencyColor,
    includedCopiesPerPeriod: includedCopiesColorPerPeriod,
    extraCopyCost: extraCopyCostColor,
    tiers: generatePriceTiersPreview(includedCopiesColorPerPeriod, extraCopyCostColor),
  }), [copiesBillingFrequencyColor, includedCopiesColorPerPeriod, extraCopyCostColor]);

  // Absolute threshold info
  const absoluteThresholdBwInfo = useMemo((): AbsoluteThresholdInfo | null => {
    if (thresholdType !== "absolute" || absoluteThresholdMono <= 0) return null;
    
    const multiplierMono = BILLING_FREQUENCY_MULTIPLIERS[copiesBillingFrequencyMono];
    const periodsInContract = Math.ceil(durationMonths / multiplierMono);
    
    return {
      totalThreshold: absoluteThresholdMono,
      periodsInContract,
      copiesPerPeriod: Math.round(absoluteThresholdMono / periodsInContract),
      type: "bw",
      tiers: generateAbsoluteThresholdTiers(absoluteThresholdMono, extraCopyCostBw),
    };
  }, [thresholdType, absoluteThresholdMono, durationMonths, copiesBillingFrequencyMono, extraCopyCostBw]);

  const absoluteThresholdColorInfo = useMemo((): AbsoluteThresholdInfo | null => {
    if (thresholdType !== "absolute" || absoluteThresholdColor <= 0) return null;
    
    const multiplierColor = BILLING_FREQUENCY_MULTIPLIERS[copiesBillingFrequencyColor];
    const periodsInContract = Math.ceil(durationMonths / multiplierColor);
    
    return {
      totalThreshold: absoluteThresholdColor,
      periodsInContract,
      copiesPerPeriod: Math.round(absoluteThresholdColor / periodsInContract),
      type: "color",
      tiers: generateAbsoluteThresholdTiers(absoluteThresholdColor, extraCopyCostColor),
    };
  }, [thresholdType, absoluteThresholdColor, durationMonths, copiesBillingFrequencyColor, extraCopyCostColor]);

  // Early termination calculation
  const earlyTerminationCalc = useMemo((): EarlyTerminationCalculation => {
    const remainingMonths = calculateRemainingMonths(startDate, durationMonths, currentDate);
    const elapsedMonths = durationMonths - remainingMonths;
    
    return {
      remainingMonths,
      monthlyFee,
      penaltyAmount: calculateEarlyTerminationPenalty(monthlyFee, remainingMonths),
      proRataAbsoluteThresholdMono: calculateProRataThreshold(absoluteThresholdMono, durationMonths, elapsedMonths),
      proRataAbsoluteThresholdColor: calculateProRataThreshold(absoluteThresholdColor, durationMonths, elapsedMonths),
    };
  }, [startDate, durationMonths, monthlyFee, absoluteThresholdMono, absoluteThresholdColor, currentDate]);

  // Current penalty (calculated from today)
  const currentPenalty = useMemo(() => {
    return calculateEarlyTerminationPenalty(monthlyFee, durationMonths);
  }, [monthlyFee, durationMonths]);

  return {
    // Included copies per period
    includedCopiesBwPerPeriod,
    includedCopiesColorPerPeriod,
    
    // Counter group previews
    counterGroupsBw,
    counterGroupsColor,
    
    // Absolute threshold info
    absoluteThresholdBwInfo,
    absoluteThresholdColorInfo,
    
    // Early termination
    earlyTerminationCalc,
    currentPenalty,
    
    // Utilities
    billingMultipliers: BILLING_FREQUENCY_MULTIPLIERS,
    billingLabels: BILLING_FREQUENCY_LABELS,
  };
}
