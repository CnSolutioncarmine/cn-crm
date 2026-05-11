/**
 * Tipi condivisi della suite "Il Dottore delle Stampanti".
 */

export type PrinterFamily =
  | "mono_printer"
  | "mono_mfp"
  | "color_printer"
  | "color_mfp"
  | "high_end_a3";

export type PrinterTier = "entry" | "mid" | "high";
export type Configuration = "standard" | "medium" | "full";
export type Listino = "DLL" | "GRENKE";
export type Duration = 36 | 60;

export interface PrinterModel {
  id: string;
  code: string;
  family: PrinterFamily;
  display_name: string;
  description: string | null;
  image_url: string | null;
  tier: PrinterTier;
  supports_a3: boolean;
  supports_high_scan_volume: boolean;
  sort_order: number;
  active: boolean;
  notes: string | null;
}

export interface RentalRate {
  id: string;
  model_code: string;
  configuration: Configuration;
  duration_months: Duration;
  mono_copies_included: number;
  color_copies_included: number;
  monthly_fee: number;
  vendor_compensation: number;
  listino: Listino;
  active_from: string;
  active_to: string | null;
  is_active: boolean;
  needs_review: boolean;
  review_notes: string | null;
  source_file: string | null;
  min_cost_per_copy_mono: number | null;
  min_cost_per_copy_color: number | null;
}

export type PaperFormat = "A4" | "A3" | "A3+" | "banner";

/** Input del motore di raccomandazione. */
export interface RecommendationInput {
  needs: {
    print: boolean;
    copy: boolean;
    scan: boolean;
    fax: boolean;
  };
  color: boolean;
  monthlyVolume: {
    mono: number;
    color: number;
    scan: number;
  };
  paperFormat: PaperFormat[];
  highCapacityPaper: boolean;
  needsCabinet: boolean;
  needsExtraTray: boolean;
  finishing: boolean;
  securityFeatures: boolean;
  perUserAccount: boolean;
  highScanVolume: boolean;
  sector?: string;
  openToPublic?: boolean;
  /** Override manuale del modello (forza la raccomandazione). */
  forceModelCode?: string;
}

export interface RecommendationOption {
  duration: Duration;
  monthly_fee: number;
  vendor_compensation: number;
  rate_id: string;
}

export interface RecommendationWarning {
  level: "info" | "warning" | "error";
  message: string;
}

export interface RecommendationResult {
  recommendedModel: string;
  configuration: Configuration;
  copyPackage: { mono: number; color: number };
  options: RecommendationOption[];
  warnings: RecommendationWarning[];
  alternatives: string[];
  reasoning: string[];
}