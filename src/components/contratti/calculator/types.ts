import { EPPContractType, EPPModel } from "../types/epp";

export type BillingType = "mensile" | "trimestrale";
export type PaymentTerms = "aVista" | "30gg" | "60gg" | "90gg";

export type ShippingMethod = "courier" | "technician";

export interface CalculatorInput {
  clientName: string;
  eppModelId: string;
  eppContractType: EPPContractType;
  monthlyMono: number;
  monthlyColor: number;
  durationMonths: 24 | 36 | 48 | 60 | 72;
  billingType: BillingType;
  paymentTerms: PaymentTerms;
  fee: number;
  cppMonoEpson: number;
  cppColorEpson: number;
  eppMonthlyFee: number;
  coveragePercent: number; // Default 5%, range 5-50
  shippingMethod: ShippingMethod; // Metodo consegna toner
  clientDistanceKm: number; // Distanza cliente in km per calcolo costo consegna
  // Installation address fields
  installationAddress: string;
  installationCity: string;
  installationCap: string;
  installationProvince: string;
  installationLat: number | null;
  installationLon: number | null;
  // Route info from Mapbox Directions API
  routeDistanceKm: number | null;    // Real road distance (more accurate than Haversine)
  routeDurationMinutes: number | null; // Travel time from Mapbox (based on speed limits)
  // Calculated toner consumption
  calculatedShippingsPerYear: number | null; // Spedizioni calcolate in base al consumo toner
}

export interface ScenarioResult {
  name: string;
  revenue: number;
  cost: number;
  margin: number;
  marginPercent: number;
  risk: "low" | "medium" | "high";
  recommended: boolean;
}

export interface CostBreakdown {
  printerCost: number;
  assistanceCost: number;
  tonerCost: number;
  partsCost: number;
  eppCopyCost: number;
  eppMonthlyFee: number;
  accessoryCost: number;
  extensionFee: number;
  totalCost: number;
}

export interface DLLCalculation {
  financedValue: number;
  coefficient: number;
  band: string;
}

export interface EPPComparison {
  type: EPPContractType;
  cost: {
    monoCost: number;
    colorCost: number;
    monthlyFee: number;
    total: number;
  } | null;
}
