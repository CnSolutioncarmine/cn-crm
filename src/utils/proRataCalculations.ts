/**
 * Pro-rata calculations utility for billing periods
 * Handles precise calculations for partial periods (first and last)
 */
import { getDaysInMonth, differenceInDays, eachMonthOfInterval, startOfMonth, endOfMonth, addMonths } from 'date-fns';

/**
 * Calculate the expected number of days in a billing period based on actual calendar months
 * @param periodStart - Start date of the period
 * @param frequencyMonths - Number of months in the billing frequency
 * @returns Total number of days expected in the full billing period
 */
export function getExpectedDaysInPeriod(periodStart: Date, frequencyMonths: number): number {
  const periodEnd = addMonths(periodStart, frequencyMonths);
  const months = eachMonthOfInterval({ start: periodStart, end: new Date(periodEnd.getTime() - 1) });
  
  return months.reduce((total, month) => total + getDaysInMonth(month), 0);
}

/**
 * Calculate the actual number of days in a period
 * @param periodStart - Start date of the period
 * @param periodEnd - End date of the period
 * @returns Number of days (inclusive of both start and end)
 */
export function getActualDaysInPeriod(periodStart: Date, periodEnd: Date): number {
  return differenceInDays(periodEnd, periodStart) + 1;
}

/**
 * Calculate the pro-rata factor for a billing period
 * @param actualDays - Actual days in the partial period
 * @param expectedDays - Expected days for a full period
 * @returns Pro-rata factor between 0 and 1
 */
export function calculateProRataFactor(actualDays: number, expectedDays: number): number {
  if (expectedDays <= 0) return 1;
  const factor = actualDays / expectedDays;
  return Math.min(factor, 1); // Cap at 100%
}

/**
 * Apply pro-rata to a monetary amount
 * @param amount - Base amount for a full period
 * @param proRataFactor - Factor to apply (0-1)
 * @returns Amount with pro-rata applied, rounded to 2 decimal places
 */
export function applyProRataToAmount(amount: number, proRataFactor: number): number {
  return Math.round(amount * proRataFactor * 100) / 100;
}

/**
 * Apply pro-rata to copies count
 * @param copies - Base copies count for a full period
 * @param proRataFactor - Factor to apply (0-1)
 * @returns Copies with pro-rata applied, rounded to nearest integer
 */
export function applyProRataToCopies(copies: number, proRataFactor: number): number {
  return Math.round(copies * proRataFactor);
}

/**
 * Check if a period is partial (pro-rata applies)
 * @param periodStart - Actual period start date
 * @param periodEnd - Actual period end date
 * @param frequencyMonths - Number of months in the billing frequency
 * @param isFirstPeriod - Whether this is the first period
 * @param isLastPeriod - Whether this is the last period
 * @returns Object with isProRata flag and calculation details
 */
export function analyzeProRataPeriod(
  periodStart: Date,
  periodEnd: Date,
  frequencyMonths: number,
  isFirstPeriod: boolean = false,
  isLastPeriod: boolean = false
): {
  isProRata: boolean;
  actualDays: number;
  expectedDays: number;
  proRataFactor: number;
  proRataPercent: number;
} {
  const actualDays = getActualDaysInPeriod(periodStart, periodEnd);
  const expectedDays = getExpectedDaysInPeriod(periodStart, frequencyMonths);
  const proRataFactor = calculateProRataFactor(actualDays, expectedDays);
  const proRataPercent = Math.round(proRataFactor * 1000) / 10; // One decimal place
  
  // Consider it pro-rata if factor is less than 99% (accounting for small rounding)
  const isProRata = proRataFactor < 0.99 && (isFirstPeriod || isLastPeriod);
  
  return {
    isProRata,
    actualDays,
    expectedDays,
    proRataFactor,
    proRataPercent,
  };
}

/**
 * Generate a pro-rata note for the billing row
 * @param proRataPercent - The percentage applied
 * @param actualDays - Days in the partial period
 * @param expectedDays - Days expected in full period
 * @param standardAmount - Standard amount/copies for full period
 * @param type - 'fee' or 'copies'
 * @returns Technical note string
 */
export function generateProRataNote(
  proRataPercent: number,
  actualDays: number,
  expectedDays: number,
  standardAmount: number,
  type: 'fee' | 'copies'
): string {
  const label = type === 'fee' ? 'canone standard' : 'copie standard';
  const valueFormat = type === 'fee' 
    ? `€${standardAmount.toFixed(2)}` 
    : standardAmount.toLocaleString('it-IT');
  
  return `Pro-rata ${proRataPercent.toFixed(1)}% (${actualDays}/${expectedDays} giorni). ${label.charAt(0).toUpperCase() + label.slice(1)}: ${valueFormat}`;
}

/**
 * Append pro-rata suffix to a description
 * @param description - Original description
 * @returns Description with "(pro-rata)" suffix
 */
export function appendProRataSuffix(description: string): string {
  if (description.includes('(pro-rata)')) return description;
  return `${description} (pro-rata)`;
}

/**
 * Check if a notes field indicates a pro-rata period
 * @param notes - The notes field content
 * @returns True if notes contain pro-rata information
 */
export function isProRataPeriod(notes: string | null): boolean {
  if (!notes) return false;
  return notes.toLowerCase().includes('pro-rata');
}

/**
 * Get frequency in months from frequency string
 * @param frequency - Frequency string (e.g., 'mensile', 'trimestrale')
 * @returns Number of months
 */
export function getFrequencyMonths(frequency: string): number {
  switch (frequency) {
    case 'mensile': return 1;
    case 'bimestrale': return 2;
    case 'trimestrale': return 3;
    case 'quadrimestrale': return 4;
    case 'semestrale': return 6;
    case 'annuale': return 12;
    case 'biennale': return 24;
    case 'quinquennale': return 60;
    default: return 1;
  }
}
