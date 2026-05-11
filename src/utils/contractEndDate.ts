/**
 * Contract End Date Calculation
 *
 * Distingue tre date a livello applicativo:
 * - start_date: decorrenza contratto
 * - maturity_date: anniversario puro = start_date + duration_months - 1 giorno
 *   (es. 10/02/2026 + 60 mesi = 09/02/2031)
 * - effective_end_date: fine del periodo di fatturazione calendariale
 *   che contiene la maturity_date. Questa è la data salvata in contracts.end_date.
 *
 * I periodi di billing sono allineati ai trimestri/mesi solari, coerentemente
 * con `billingPeriodGenerator.ts` (vedi `getStandardPeriodEnd`).
 */
import { addMonths, endOfMonth } from "date-fns";

export type ContractBillingFrequency =
  | "mensile"
  | "bimestrale"
  | "trimestrale"
  | "quadrimestrale"
  | "semestrale"
  | "annuale"
  | "biennale"
  | "quinquennale";

/**
 * Numero di mesi per ogni frequenza di canone.
 */
export function getBillingFrequencyMonths(
  frequency: ContractBillingFrequency | string | null | undefined
): number {
  switch (frequency) {
    case "mensile":
      return 1;
    case "bimestrale":
      return 2;
    case "trimestrale":
      return 3;
    case "quadrimestrale":
      return 4;
    case "semestrale":
      return 6;
    case "annuale":
      return 12;
    case "biennale":
      return 24;
    case "quinquennale":
      return 60;
    default:
      return 1; // fallback safe
  }
}

/**
 * Anniversario puro: ultimo giorno coperto dalla durata contrattuale.
 * Es. start 10/02/2026 + 60 mesi → 09/02/2031.
 */
export function calculateMaturityDate(
  startDate: Date,
  durationMonths: number
): Date {
  const anniversary = addMonths(startDate, durationMonths);
  // -1 giorno: il contratto copre fino al giorno precedente l'anniversario successivo
  const maturity = new Date(anniversary);
  maturity.setDate(maturity.getDate() - 1);
  return maturity;
}

/**
 * Trova la fine del periodo calendariale (allineato ai mesi solari, in slot
 * di `frequencyMonths`) che contiene la data passata.
 *
 * Slot:
 *   - mensile (1): ogni mese è un periodo
 *   - bimestrale (2): gen-feb, mar-apr, mag-giu, ...
 *   - trimestrale (3): Q1 gen-mar, Q2 apr-giu, ...
 *   - semestrale (6): H1 gen-giu, H2 lug-dic
 *   - annuale (12): gen-dic dell'anno
 *
 * Per frequenze >12 (biennale, quinquennale) lo slot copre più anni.
 */
export function getCalendarPeriodEnd(date: Date, frequencyMonths: number): Date {
  const months = Math.max(1, frequencyMonths);

  if (months <= 12) {
    const month = date.getMonth(); // 0-11
    const year = date.getFullYear();
    const periodSlot = Math.floor(month / months);
    const lastMonthOfPeriod = (periodSlot + 1) * months - 1;
    if (lastMonthOfPeriod > 11) {
      return endOfMonth(new Date(year + 1, lastMonthOfPeriod - 12, 1));
    }
    return endOfMonth(new Date(year, lastMonthOfPeriod, 1));
  }

  // Frequenze pluriennali: slot ancorati all'anno 0 (multipli di N anni)
  const yearsPerSlot = months / 12;
  const year = date.getFullYear();
  const slot = Math.floor(year / yearsPerSlot);
  const lastYearOfSlot = (slot + 1) * yearsPerSlot - 1;
  return endOfMonth(new Date(lastYearOfSlot, 11, 1)); // 31 dicembre dell'ultimo anno
}

/**
 * Effective end date: fine del periodo di fatturazione che contiene la maturity.
 *
 * Esempio: start 10/02/2026, 60 mesi, trimestrale
 *   maturity = 09/02/2031
 *   trimestre Q1 2031 (gen-mar) → effective_end = 31/03/2031
 */
export function calculateEffectiveEndDate(
  startDate: Date,
  durationMonths: number,
  billingFrequency: ContractBillingFrequency | string | null | undefined
): Date {
  const maturity = calculateMaturityDate(startDate, durationMonths);
  const frequencyMonths = getBillingFrequencyMonths(billingFrequency);
  return getCalendarPeriodEnd(maturity, frequencyMonths);
}