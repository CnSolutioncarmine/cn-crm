/**
 * Billing Period Generator with Calendar Alignment
 * 
 * Periods are always aligned to calendar months:
 * - Standard periods: 1st of month to end of month (e.g., 1 Jan - 31 Mar for quarterly)
 * - First period (pro-rata): contract start to end of first standard period
 * - Last period (pro-rata): start of period to contract end (if mid-period)
 */
import { addMonths, endOfMonth, startOfMonth, differenceInDays, format, getDaysInMonth, eachMonthOfInterval } from 'date-fns';

export interface BillingPeriod {
  periodStart: Date;
  periodEnd: Date;
  isFirstPeriod: boolean;
  isLastPeriod: boolean;
  isProRata: boolean;
  actualDays: number;
  expectedDays: number;
  proRataFactor: number;
  proRataPercent: number;
}

/**
 * Get the standard period end date based on frequency
 * Periods are quarterly-aligned: Jan-Mar, Apr-Jun, Jul-Sep, Oct-Dec
 * For monthly: each month is a period
 * For bimonthly: Jan-Feb, Mar-Apr, May-Jun, etc.
 */
function getStandardPeriodEnd(date: Date, frequencyMonths: number): Date {
  // Find which "slot" this date falls into
  const month = date.getMonth(); // 0-11
  const year = date.getFullYear();
  
  // Calculate the period slot (0-indexed)
  const periodSlot = Math.floor(month / frequencyMonths);
  
  // The last month of this period
  const lastMonthOfPeriod = (periodSlot + 1) * frequencyMonths - 1;
  
  // If lastMonthOfPeriod > 11, it wraps to next year
  if (lastMonthOfPeriod > 11) {
    return endOfMonth(new Date(year + 1, lastMonthOfPeriod - 12, 1));
  }
  
  return endOfMonth(new Date(year, lastMonthOfPeriod, 1));
}

/**
 * Get the next standard period start (1st of the next period)
 */
function getNextStandardPeriodStart(currentPeriodEnd: Date): Date {
  const nextDay = new Date(currentPeriodEnd);
  nextDay.setDate(nextDay.getDate() + 1);
  return startOfMonth(nextDay);
}

/**
 * Calculate expected days for a full period (based on actual calendar months)
 */
function getExpectedDaysForPeriod(periodStart: Date, frequencyMonths: number): number {
  // For aligned periods, expected is the sum of days in each month of the frequency
  const periodEnd = endOfMonth(addMonths(startOfMonth(periodStart), frequencyMonths - 1));
  const months = eachMonthOfInterval({ start: startOfMonth(periodStart), end: periodEnd });
  return months.reduce((total, month) => total + getDaysInMonth(month), 0);
}

/**
 * Calculate expected days for a specific period's standard duration
 * Uses the target period end to determine which months should be counted
 */
function getExpectedDaysForStandardPeriod(targetPeriodEnd: Date, frequencyMonths: number): number {
  // Work backwards from the period end to find the standard period start
  const standardPeriodStart = startOfMonth(addMonths(startOfMonth(targetPeriodEnd), -(frequencyMonths - 1)));
  const months = eachMonthOfInterval({ start: standardPeriodStart, end: targetPeriodEnd });
  return months.reduce((total, month) => total + getDaysInMonth(month), 0);
}

/**
 * Generate calendar-aligned billing periods
 * 
 * @param contractStart - Contract start date
 * @param contractEnd - Contract end date
 * @param frequencyMonths - Number of months per billing period (1=monthly, 3=quarterly, etc.)
 * @param options - { alignedEnd?: boolean } — se `true` (default), assume che `contractEnd`
 *   coincida già con la fine di un periodo calendariale (caso standard dopo
 *   l'introduzione di `calculateEffectiveEndDate`). Disattivare solo per
 *   cessazioni anticipate reali in cui serve un ultimo pro-rata.
 * @returns Array of billing periods with pro-rata information
 */
export function generateCalendarAlignedPeriods(
  contractStart: Date,
  contractEnd: Date,
  frequencyMonths: number,
  options: { alignedEnd?: boolean } = {}
): BillingPeriod[] {
  const { alignedEnd = true } = options;
  const periods: BillingPeriod[] = [];
  
  // First period: from contract start to end of standard period
  const firstPeriodEnd = getStandardPeriodEnd(contractStart, frequencyMonths);
  
  // Ensure first period doesn't exceed contract end
  const actualFirstPeriodEnd = firstPeriodEnd > contractEnd ? contractEnd : firstPeriodEnd;
  
  // Calculate if first period is pro-rata
  const isFirstDayOfMonth = contractStart.getDate() === 1;
  const expectedFirstPeriodDays = getExpectedDaysForStandardPeriod(actualFirstPeriodEnd, frequencyMonths);
  const actualFirstPeriodDays = differenceInDays(actualFirstPeriodEnd, contractStart) + 1;
  const firstPeriodProRataFactor = actualFirstPeriodDays / expectedFirstPeriodDays;
  const isFirstPeriodProRata = !isFirstDayOfMonth && firstPeriodProRataFactor < 0.99;
  
  periods.push({
    periodStart: contractStart,
    periodEnd: actualFirstPeriodEnd,
    isFirstPeriod: true,
    isLastPeriod: actualFirstPeriodEnd >= contractEnd,
    isProRata: isFirstPeriodProRata,
    actualDays: actualFirstPeriodDays,
    expectedDays: expectedFirstPeriodDays,
    proRataFactor: isFirstPeriodProRata ? firstPeriodProRataFactor : 1,
    proRataPercent: isFirstPeriodProRata ? Math.round(firstPeriodProRataFactor * 1000) / 10 : 100,
  });
  
  // If first period already covers or exceeds contract end, we're done
  if (actualFirstPeriodEnd >= contractEnd) {
    return periods;
  }
  
  // Generate subsequent standard periods
  let currentPeriodStart = getNextStandardPeriodStart(actualFirstPeriodEnd);
  
  while (currentPeriodStart < contractEnd) {
    // Standard period end: frequencyMonths later, at end of month
    const standardPeriodEnd = endOfMonth(addMonths(currentPeriodStart, frequencyMonths - 1));
    
    // Check if this period exceeds contract end
    const isLastPeriod = standardPeriodEnd >= contractEnd;
    const actualPeriodEnd = isLastPeriod ? contractEnd : standardPeriodEnd;
    
    // Calculate pro-rata for last period
    const expectedDays = getExpectedDaysForPeriod(currentPeriodStart, frequencyMonths);
    const actualDays = differenceInDays(actualPeriodEnd, currentPeriodStart) + 1;
    const proRataFactor = actualDays / expectedDays;
    // Se la fine contratto è allineata al periodo calendariale (default),
    // l'ultimo periodo NON è pro-rata anche se ci sono micro-arrotondamenti.
    const isProRata = isLastPeriod && proRataFactor < 0.99 && !alignedEnd;
    
    periods.push({
      periodStart: new Date(currentPeriodStart),
      periodEnd: actualPeriodEnd,
      isFirstPeriod: false,
      isLastPeriod,
      isProRata,
      actualDays,
      expectedDays,
      proRataFactor: isProRata ? proRataFactor : 1,
      proRataPercent: isProRata ? Math.round(proRataFactor * 1000) / 10 : 100,
    });
    
    // Move to next period
    currentPeriodStart = new Date(standardPeriodEnd);
    currentPeriodStart.setDate(currentPeriodStart.getDate() + 1);
  }

  // Verifica automatica: se la fine contratto è allineata, l'ultimo periodo
  // DEVE essere una rata completa (no pro-rata). Se così non fosse,
  // forziamo la chiusura a fine periodo calendariale e logghiamo l'anomalia
  // così che la business logic non emetta canoni parziali per errore.
  if (alignedEnd && periods.length > 0) {
    const last = periods[periods.length - 1];
    if (last.isLastPeriod) {
      const expectedEnd = getStandardPeriodEnd(last.periodStart, frequencyMonths);
      if (last.periodEnd.getTime() !== expectedEnd.getTime() || last.isProRata) {
        if (typeof console !== 'undefined') {
          console.warn(
            '[billingPeriodGenerator] alignedEnd=true ma l\'ultimo periodo non era ' +
            'allineato/completo. Auto-correzione: rata piena fino a',
            format(expectedEnd, 'dd/MM/yyyy')
          );
        }
        last.periodEnd = expectedEnd;
        last.actualDays = last.expectedDays;
        last.proRataFactor = 1;
        last.proRataPercent = 100;
        last.isProRata = false;
      }
    }
  }

  return periods;
}

/**
 * Verifica che un piano di fatturazione rispetti la policy di chiusura a fine periodo:
 * - nessun ultimo periodo pro-rata
 * - ultima rata completa (proRataFactor=1)
 * - somma dei giorni coerente con start→end
 *
 * Ritorna lista di problemi (vuota se tutto ok). Da usare nei punti di
 * generazione canoni come safety net + per audit log.
 */
export function validateAlignedBillingPlan(
  periods: BillingPeriod[],
  contractStart: Date,
  contractEnd: Date
): string[] {
  const issues: string[] = [];

  if (periods.length === 0) {
    issues.push('Nessun periodo generato');
    return issues;
  }

  const last = periods[periods.length - 1];
  if (last.isProRata || last.proRataFactor < 0.999) {
    issues.push(
      `Ultimo periodo pro-rata (${last.proRataPercent}%): atteso rata completa ` +
      `secondo policy "chiusura a fine periodo".`
    );
  }

  if (last.periodEnd.getTime() !== contractEnd.getTime()) {
    issues.push(
      `Fine ultimo periodo (${format(last.periodEnd, 'dd/MM/yyyy')}) ≠ ` +
      `fine contratto (${format(contractEnd, 'dd/MM/yyyy')}).`
    );
  }

  if (periods[0].periodStart.getTime() !== contractStart.getTime()) {
    issues.push(
      `Inizio primo periodo (${format(periods[0].periodStart, 'dd/MM/yyyy')}) ≠ ` +
      `decorrenza contratto (${format(contractStart, 'dd/MM/yyyy')}).`
    );
  }

  // Continuità: ogni periodo deve iniziare il giorno dopo il precedente
  for (let i = 1; i < periods.length; i++) {
    const prevEnd = new Date(periods[i - 1].periodEnd);
    const expectedStart = new Date(prevEnd);
    expectedStart.setDate(expectedStart.getDate() + 1);
    if (periods[i].periodStart.getTime() !== expectedStart.getTime()) {
      issues.push(
        `Discontinuità tra periodo ${i} e ${i + 1}: gap o sovrapposizione.`
      );
    }
  }

  return issues;
}

/**
 * Format period dates for display
 */
export function formatPeriodRange(periodStart: Date, periodEnd: Date): string {
  return `${format(periodStart, 'dd/MM/yyyy')} - ${format(periodEnd, 'dd/MM/yyyy')}`;
}

/**
 * Generate pro-rata note for billing row
 */
export function generateBillingProRataNote(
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
 * Apply pro-rata to monetary amount
 */
export function applyProRataAmount(amount: number, proRataFactor: number): number {
  return Math.round(amount * proRataFactor * 100) / 100;
}

/**
 * Apply pro-rata to copies count
 */
export function applyProRataCopies(copies: number, proRataFactor: number): number {
  return Math.round(copies * proRataFactor);
}
