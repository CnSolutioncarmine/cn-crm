import type { RecommendationInput } from "@/lib/dottore/types";

export type BillingPeriodicity = "mensile" | "trimestrale" | "semestrale" | "annuale";

// Etichette complete degli allestimenti del listino DLL/GRENKE,
// usate sia in UI sia nei PDF preventivo.
export const CONFIGURATION_LABEL: Record<"standard" | "medium" | "full", string> = {
  standard: "BASE (solo corpo MIF)",
  medium: "MEDIUM con 2° cassetto",
  full: "FULL con 2° cassetto e mobiletto",
};

export const PERIODICITY_MULTIPLIER: Record<BillingPeriodicity, number> = {
  mensile: 1,
  trimestrale: 3,
  semestrale: 6,
  annuale: 12,
};

export const PERIODICITY_LABEL: Record<BillingPeriodicity, string> = {
  mensile: "Mensile",
  trimestrale: "Trimestrale",
  semestrale: "Semestrale",
  annuale: "Annuale",
};

export interface WizardState {
  prospectId: string | null;
  inline_prospect: {
    ragione_sociale: string;
    forma_giuridica: string;
    partita_iva: string;
    email: string;
    telefono: string;
    referente: string;
    settore: string;
  } | null;
  recommendation: RecommendationInput;
  preferredListino: "DLL" | "GRENKE";
  notes: string;
  billingPeriodicity: BillingPeriodicity;
  excessCostMono: number | null;
  excessCostColor: number | null;
}

export const DEFAULT_WIZARD_STATE: WizardState = {
  prospectId: null,
  inline_prospect: null,
  recommendation: {
    needs: { print: true, copy: false, scan: false, fax: false },
    color: false,
    monthlyVolume: { mono: 0, color: 0, scan: 0 },
    paperFormat: ["A4"],
    highCapacityPaper: false,
    needsCabinet: false,
    needsExtraTray: false,
    finishing: false,
    securityFeatures: false,
    perUserAccount: false,
    highScanVolume: false,
    sector: undefined,
    openToPublic: false,
  },
  preferredListino: "DLL",
  notes: "",
  billingPeriodicity: "trimestrale",
  excessCostMono: null,
  excessCostColor: null,
};

export const SECTORS = [
  { value: "ufficio_generico", label: "Ufficio generico" },
  { value: "studio_legale", label: "Studio legale" },
  { value: "studio_commercialista", label: "Studio commercialista" },
  { value: "showroom", label: "Showroom / Vendita al pubblico" },
  { value: "scuola", label: "Scuola / Formazione" },
  { value: "sanitario", label: "Sanitario / Studio medico" },
  { value: "industria", label: "Industria / Magazzino" },
  { value: "altro", label: "Altro" },
];