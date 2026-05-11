// ==================== TIPI BANCHE/FINANZIARIE ====================

export type BillingType = "mensile" | "trimestrale";
export type PaymentTerms = "aVista" | "30gg" | "60gg" | "90gg";

export interface DLLCoefficient {
  minAmount: number;
  maxAmount: number;
  months: number;
  aVista: number;
  giorni30: number;
  giorni60?: number;
  giorni90?: number;
}

export type InsuranceType = "gratuita" | "omaggiata" | "cliente";

export interface BankFees {
  mensile: { collectionFee: number };
  trimestrale: { collectionFee: number };
  contractFee: number;
  insurance: {
    type: InsuranceType;
    annualAmount: number; // Importo annuale se omaggiata o cliente
  };
}

export interface Bank {
  id: string;
  name: string;
  shortName: string;
  coefficientsMonthly: DLLCoefficient[];
  coefficientsQuarterly: DLLCoefficient[];
  fees: BankFees;
  isDefault?: boolean;
  color?: string;
}

// ==================== COEFFICIENTI DLL MENSILI (Default) ====================
export const DLL_COEFFICIENTS_MONTHLY: DLLCoefficient[] = [
  { minAmount: 1000, maxAmount: 2500, months: 24, aVista: 4.506, giorni30: 4.543 },
  { minAmount: 1000, maxAmount: 2500, months: 36, aVista: 3.123, giorni30: 3.146 },
  { minAmount: 1000, maxAmount: 2500, months: 48, aVista: 2.450, giorni30: 2.468 },
  { minAmount: 1000, maxAmount: 2500, months: 60, aVista: 2.045, giorni30: 2.060 },
  { minAmount: 1000, maxAmount: 2500, months: 72, aVista: 1.794, giorni30: 1.808 },
  { minAmount: 2500, maxAmount: 10000, months: 24, aVista: 4.497, giorni30: 4.533 },
  { minAmount: 2500, maxAmount: 10000, months: 36, aVista: 3.093, giorni30: 3.115 },
  { minAmount: 2500, maxAmount: 10000, months: 48, aVista: 2.419, giorni30: 2.436 },
  { minAmount: 2500, maxAmount: 10000, months: 60, aVista: 2.010, giorni30: 2.023 },
  { minAmount: 2500, maxAmount: 10000, months: 72, aVista: 1.751, giorni30: 1.763 },
  { minAmount: 10000, maxAmount: 25000, months: 24, aVista: 4.491, giorni30: 4.526 },
  { minAmount: 10000, maxAmount: 25000, months: 36, aVista: 3.089, giorni30: 3.110 },
  { minAmount: 10000, maxAmount: 25000, months: 48, aVista: 2.417, giorni30: 2.434 },
  { minAmount: 10000, maxAmount: 25000, months: 60, aVista: 2.007, giorni30: 2.021 },
  { minAmount: 10000, maxAmount: 25000, months: 72, aVista: 1.748, giorni30: 1.759 },
  { minAmount: 25000, maxAmount: 50000, months: 24, aVista: 4.471, giorni30: 4.507 },
  { minAmount: 25000, maxAmount: 50000, months: 36, aVista: 3.082, giorni30: 3.105 },
  { minAmount: 25000, maxAmount: 50000, months: 48, aVista: 2.396, giorni30: 2.412 },
  { minAmount: 25000, maxAmount: 50000, months: 60, aVista: 1.988, giorni30: 2.001 },
  { minAmount: 25000, maxAmount: 50000, months: 72, aVista: 1.726, giorni30: 1.737 },
  { minAmount: 50000, maxAmount: 100000, months: 24, aVista: 4.471, giorni30: 4.505 },
  { minAmount: 50000, maxAmount: 100000, months: 36, aVista: 3.082, giorni30: 3.103 },
  { minAmount: 50000, maxAmount: 100000, months: 48, aVista: 2.394, giorni30: 2.409 },
  { minAmount: 50000, maxAmount: 100000, months: 60, aVista: 1.988, giorni30: 2.000 },
  { minAmount: 50000, maxAmount: 100000, months: 72, aVista: 1.723, giorni30: 1.734 },
];

// ==================== COEFFICIENTI DLL TRIMESTRALI (Default) ====================
export const DLL_COEFFICIENTS_QUARTERLY: DLLCoefficient[] = [
  { minAmount: 1000, maxAmount: 2500, months: 24, aVista: 13.404, giorni30: 13.513, giorni60: 13.621, giorni90: 13.729 },
  { minAmount: 1000, maxAmount: 2500, months: 36, aVista: 9.292, giorni30: 9.361, giorni60: 9.430, giorni90: 9.499 },
  { minAmount: 1000, maxAmount: 2500, months: 48, aVista: 7.288, giorni30: 7.342, giorni60: 7.396, giorni90: 7.449 },
  { minAmount: 1000, maxAmount: 2500, months: 60, aVista: 6.084, giorni30: 6.129, giorni60: 6.173, giorni90: 6.218 },
  { minAmount: 1000, maxAmount: 2500, months: 72, aVista: 5.333, giorni30: 5.373, giorni60: 5.414, giorni90: 5.454 },
  { minAmount: 2500, maxAmount: 10000, months: 24, aVista: 13.381, giorni30: 13.487, giorni60: 13.593, giorni90: 13.699 },
  { minAmount: 2500, maxAmount: 10000, months: 36, aVista: 9.211, giorni30: 9.275, giorni60: 9.338, giorni90: 9.401 },
  { minAmount: 2500, maxAmount: 10000, months: 48, aVista: 7.203, giorni30: 7.252, giorni60: 7.302, giorni90: 7.351 },
  { minAmount: 2500, maxAmount: 10000, months: 60, aVista: 5.983, giorni30: 6.023, giorni60: 6.063, giorni90: 6.103 },
  { minAmount: 2500, maxAmount: 10000, months: 72, aVista: 5.210, giorni30: 5.246, giorni60: 5.281, giorni90: 5.317 },
  { minAmount: 10000, maxAmount: 25000, months: 24, aVista: 13.317, giorni30: 13.416, giorni60: 13.515, giorni90: 13.614 },
  { minAmount: 10000, maxAmount: 25000, months: 36, aVista: 9.187, giorni30: 9.248, giorni60: 9.310, giorni90: 9.371 },
  { minAmount: 10000, maxAmount: 25000, months: 48, aVista: 7.197, giorni30: 7.245, giorni60: 7.294, giorni90: 7.343 },
  { minAmount: 10000, maxAmount: 25000, months: 60, aVista: 5.976, giorni30: 6.016, giorni60: 6.056, giorni90: 6.096 },
  { minAmount: 10000, maxAmount: 25000, months: 72, aVista: 5.201, giorni30: 5.236, giorni60: 5.271, giorni90: 5.306 },
  { minAmount: 25000, maxAmount: 50000, months: 24, aVista: 13.311, giorni30: 13.410, giorni60: 13.508, giorni90: 13.607 },
  { minAmount: 25000, maxAmount: 50000, months: 36, aVista: 9.180, giorni30: 9.241, giorni60: 9.303, giorni90: 9.364 },
  { minAmount: 25000, maxAmount: 50000, months: 48, aVista: 7.138, giorni30: 7.184, giorni60: 7.230, giorni90: 7.276 },
  { minAmount: 25000, maxAmount: 50000, months: 60, aVista: 5.923, giorni30: 5.960, giorni60: 5.997, giorni90: 6.035 },
  { minAmount: 25000, maxAmount: 50000, months: 72, aVista: 5.138, giorni30: 5.171, giorni60: 5.204, giorni90: 5.237 },
  { minAmount: 50000, maxAmount: 100000, months: 24, aVista: 13.311, giorni30: 13.410, giorni60: 13.508, giorni90: 13.607 },
  { minAmount: 50000, maxAmount: 100000, months: 36, aVista: 9.180, giorni30: 9.241, giorni60: 9.303, giorni90: 9.364 },
  { minAmount: 50000, maxAmount: 100000, months: 48, aVista: 7.132, giorni30: 7.177, giorni60: 7.223, giorni90: 7.268 },
  { minAmount: 50000, maxAmount: 100000, months: 60, aVista: 5.920, giorni30: 5.957, giorni60: 5.995, giorni90: 6.032 },
  { minAmount: 50000, maxAmount: 100000, months: 72, aVista: 5.131, giorni30: 5.164, giorni60: 5.196, giorni90: 5.229 },
];

// Spese contrattuali DLL (Default)
export const DLL_FEES: BankFees = {
  mensile: { collectionFee: 3 },
  trimestrale: { collectionFee: 4 },
  contractFee: 60,
  insurance: {
    type: "gratuita",
    annualAmount: 0
  }
};

// Banca DLL di default
export const DEFAULT_DLL_BANK: Bank = {
  id: "dll",
  name: "De Lage Landen",
  shortName: "DLL",
  coefficientsMonthly: DLL_COEFFICIENTS_MONTHLY,
  coefficientsQuarterly: DLL_COEFFICIENTS_QUARTERLY,
  fees: DLL_FEES,
  isDefault: true,
  color: "#0066cc"
};

// Funzioni helper per i calcoli
export const getAmountBand = (amount: number): string => {
  if (amount < 1000) return "< €1.000";
  if (amount < 2500) return "€1.000 - €2.500";
  if (amount < 10000) return "€2.500 - €10.000";
  if (amount < 25000) return "€10.000 - €25.000";
  if (amount < 50000) return "€25.000 - €50.000";
  if (amount < 100000) return "€50.000 - €100.000";
  return "> €100.000";
};

export const getBankCoefficient = (
  bank: Bank,
  financedValue: number,
  months: number,
  billingType: BillingType,
  paymentTerms: PaymentTerms
): number | null => {
  const coefficients = billingType === "mensile" 
    ? bank.coefficientsMonthly 
    : bank.coefficientsQuarterly;
  
  const coeff = coefficients.find(
    c => financedValue >= c.minAmount && financedValue < c.maxAmount && c.months === months
  );
  
  if (!coeff) return null;
  
  switch (paymentTerms) {
    case "aVista": return coeff.aVista;
    case "30gg": return coeff.giorni30;
    case "60gg": return coeff.giorni60 ?? coeff.giorni30;
    case "90gg": return coeff.giorni90 ?? coeff.giorni30;
    default: return coeff.aVista;
  }
};

export const calculateBankFinancedValue = (
  bank: Bank,
  fee: number,
  months: number,
  billingType: BillingType,
  paymentTerms: PaymentTerms
): { financedValue: number; coefficient: number; band: string } | null => {
  let prevValue = 0;
  let financedValue = fee * 100 / 5;
  let coefficient = getBankCoefficient(bank, financedValue, months, billingType, paymentTerms);
  
  if (!coefficient) {
    coefficient = getBankCoefficient(bank, 1000, months, billingType, paymentTerms);
    if (!coefficient) return null;
  }
  
  financedValue = (fee / coefficient) * 100;
  
  let iterations = 0;
  while (Math.abs(financedValue - prevValue) > 1 && iterations < 10) {
    prevValue = financedValue;
    const newCoefficient = getBankCoefficient(bank, financedValue, months, billingType, paymentTerms);
    if (newCoefficient) {
      coefficient = newCoefficient;
      financedValue = (fee / coefficient) * 100;
    }
    iterations++;
  }
  
  return {
    financedValue,
    coefficient,
    band: getAmountBand(financedValue)
  };
};

// Genera un ID univoco per nuove banche
export const generateBankId = (): string => {
  return `bank_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
};
