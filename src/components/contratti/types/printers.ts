// ==================== TIPI STAMPANTI MULTI-BRAND ====================

export type PrinterBrand = "epson" | "brother" | "toshiba";

export type PrinterCategory = "mono" | "color";

export type PrinterContractType = 
  | "epp_standard" 
  | "epp_standard_fixed" 
  | "epp_flex" 
  | "epp_flex_fixed"
  | "parts_only"           // Solo parti di ricambio
  | "parts_assistance";    // Parti + Assistenza

export interface PrinterModel {
  id: string;
  brand: PrinterBrand;
  model: string;
  category: PrinterCategory;
  purchasePrice: number;
  listPrice?: number;
  // Contract availability
  hasEPP: boolean;
  hasParts: boolean;
  hasPartsAssistance: boolean;
  // EPP Pricing (only for Epson)
  epp?: {
    purchasePrice?: number;
    standard?: { costMono: number; costColor?: number };
    standardFixed?: { costMono: number; costColor?: number; monthlyFee: number };
    flex?: { costMono: number; costColor?: number };
    flexFixed?: { costMono: number; costColor?: number; monthlyFee: number };
    serviceExtensionFee?: number;
  };
  // Parts pricing
  parts?: {
    annualCost: number;
    // Per-page costs for parts/repairs (used when no warranty)
    monoCostPerPage?: number;    // €/page for mono parts
    colorCostPerPage?: number;   // €/page for color parts
    // Warranty info
    warrantyIncluded?: boolean;  // true = warranty included (no parts cost)
    warrantyMonths?: number;     // Months of warranty included
    warrantyExtensions?: { months: 12 | 24 | 36 | 48 | 60; cost: number }[];
  };
  // Toner info
  toner?: {
    monoCostPerPage?: number;
    colorCostPerPage?: number;
    monoCartridgePrice?: number;
    colorCartridgePrice?: number;
    monoYield?: number;
    colorYield?: number;
    drumPrice?: number;
    drumYield?: number;
  };
  // Additional info
  notes?: string;
  isActive?: boolean;
}

export interface TonerModel {
  id: string;
  brand: PrinterBrand;
  code: string;
  description: string;
  color: "black" | "cyan" | "magenta" | "yellow" | "drum" | "waste";
  purchasePrice: number;
  listPrice?: number;
  yield: number;
  compatibleModels: string[];
  notes?: string;
}

export interface AccessoryModel {
  id: string;
  brand: PrinterBrand;
  code: string;
  description: string;
  category: string;
  purchasePrice: number;
  listPrice?: number;
  compatibleModels: string[];
  notes?: string;
}

// ==================== DEFAULT DATA ====================

export const DEFAULT_BROTHER_PRINTERS: PrinterModel[] = [
  // Mono Laser L6000 Series
  {
    id: "brother-hl-l6210dw",
    brand: "brother",
    model: "HL-L6210DW",
    category: "mono",
    purchasePrice: 379,
    listPrice: 509,
    hasEPP: false,
    hasParts: true,
    hasPartsAssistance: true,
    parts: {
      annualCost: 0,
      monoCostPerPage: 0,
      colorCostPerPage: 0,
      warrantyIncluded: true,
      warrantyMonths: 60,
      warrantyExtensions: [
        { months: 12, cost: 60 },
        { months: 24, cost: 85 },
        { months: 36, cost: 111 },
        { months: 48, cost: 128 },
        { months: 60, cost: 153 }
      ]
    },
    toner: {
      monoCostPerPage: 0.0061,
      monoCartridgePrice: 90,
      monoYield: 18000,
      drumPrice: 83,
      drumYield: 75000
    }
  },
  {
    id: "brother-hl-l6410dn",
    brand: "brother",
    model: "HL-L6410DN",
    category: "mono",
    purchasePrice: 419,
    hasEPP: false,
    hasParts: true,
    hasPartsAssistance: true,
    parts: {
      annualCost: 0,
      monoCostPerPage: 0,
      colorCostPerPage: 0,
      warrantyIncluded: true,
      warrantyMonths: 60,
      warrantyExtensions: [
        { months: 36, cost: 35 },
        { months: 48, cost: 40 },
        { months: 60, cost: 50 }
      ]
    },
    toner: {
      monoCostPerPage: 0.0049,
      monoCartridgePrice: 95,
      monoYield: 25000,
      drumPrice: 83,
      drumYield: 75000
    }
  },
  // MFC Mono Series
  {
    id: "brother-mfc-l6710dw",
    brand: "brother",
    model: "MFC-L6710DW",
    category: "mono",
    purchasePrice: 529,
    hasEPP: false,
    hasParts: true,
    hasPartsAssistance: true,
    parts: {
      annualCost: 0,
      monoCostPerPage: 0,
      colorCostPerPage: 0,
      warrantyIncluded: true,
      warrantyMonths: 60,
      warrantyExtensions: [
        { months: 36, cost: 50 },
        { months: 48, cost: 75 },
        { months: 60, cost: 100 }
      ]
    },
    toner: {
      monoCostPerPage: 0.0049,
      monoCartridgePrice: 95,
      monoYield: 25000,
      drumPrice: 83,
      drumYield: 75000
    }
  },
  {
    id: "brother-mfc-l6910dn",
    brand: "brother",
    model: "MFC-L6910DN",
    category: "mono",
    purchasePrice: 649,
    hasEPP: false,
    hasParts: true,
    hasPartsAssistance: true,
    parts: {
      annualCost: 0,
      monoCostPerPage: 0,
      colorCostPerPage: 0,
      warrantyIncluded: true,
      warrantyMonths: 60,
      warrantyExtensions: [
        { months: 36, cost: 50 },
        { months: 48, cost: 75 },
        { months: 60, cost: 100 }
      ]
    },
    toner: {
      monoCostPerPage: 0.0049,
      monoCartridgePrice: 95,
      monoYield: 25000,
      drumPrice: 83,
      drumYield: 75000
    }
  },
  // Color Laser L9000 Series
  {
    id: "brother-hl-l9310cdw",
    brand: "brother",
    model: "HL-L9310CDW",
    category: "color",
    purchasePrice: 799,
    hasEPP: false,
    hasParts: true,
    hasPartsAssistance: true,
    parts: {
      annualCost: 0,
      monoCostPerPage: 0,
      colorCostPerPage: 0,
      warrantyIncluded: true,
      warrantyMonths: 60,
      warrantyExtensions: [
        { months: 36, cost: 80 },
        { months: 48, cost: 120 },
        { months: 60, cost: 160 }
      ]
    },
    toner: {
      monoCostPerPage: 0.012,
      colorCostPerPage: 0.06
    }
  },
  {
    id: "brother-mfc-l9577cdw",
    brand: "brother",
    model: "MFC-L9577CDW",
    category: "color",
    purchasePrice: 1199,
    hasEPP: false,
    hasParts: true,
    hasPartsAssistance: true,
    parts: {
      annualCost: 0,
      monoCostPerPage: 0,
      colorCostPerPage: 0,
      warrantyIncluded: true,
      warrantyMonths: 60,
      warrantyExtensions: [
        { months: 36, cost: 100 },
        { months: 48, cost: 150 },
        { months: 60, cost: 200 }
      ]
    },
    toner: {
      monoCostPerPage: 0.012,
      colorCostPerPage: 0.06
    }
  }
];

export const DEFAULT_TOSHIBA_PRINTERS: PrinterModel[] = [
  // Toshiba e-STUDIO Mono
  {
    id: "toshiba-2528a",
    brand: "toshiba",
    model: "e-STUDIO2528A",
    category: "mono",
    purchasePrice: 1627.50,
    listPrice: 3707,
    hasEPP: false,
    hasParts: true,
    hasPartsAssistance: true,
    parts: {
      annualCost: 0,
      monoCostPerPage: 0.004,
      colorCostPerPage: 0,
      warrantyIncluded: false,
      warrantyExtensions: [
        { months: 12, cost: 150 },
        { months: 24, cost: 280 },
        { months: 36, cost: 400 }
      ]
    },
    toner: {
      monoCostPerPage: 0.002,    // T-3028E: €90 ÷ 43,900 pagine
      monoCartridgePrice: 90,    // Prezzo listino Toshiba T-3028E
      monoYield: 43900           // Resa ufficiale Toshiba T-3028E
    }
  },
  {
    id: "toshiba-3028a",
    brand: "toshiba",
    model: "e-STUDIO3028A",
    category: "mono",
    purchasePrice: 2150,
    listPrice: 4642,
    hasEPP: false,
    hasParts: true,
    hasPartsAssistance: true,
    parts: {
      annualCost: 0,
      monoCostPerPage: 0.004,
      colorCostPerPage: 0,
      warrantyIncluded: false,
      warrantyExtensions: [
        { months: 12, cost: 180 },
        { months: 24, cost: 340 },
        { months: 36, cost: 480 }
      ]
    },
    toner: {
      monoCostPerPage: 0.005,
      monoCartridgePrice: 85,
      monoYield: 17000
    }
  },
  {
    id: "toshiba-3528a",
    brand: "toshiba",
    model: "e-STUDIO3528A",
    category: "mono",
    purchasePrice: 2630,
    listPrice: 6182,
    hasEPP: false,
    hasParts: true,
    hasPartsAssistance: true,
    parts: {
      annualCost: 0,
      monoCostPerPage: 0.004,
      colorCostPerPage: 0,
      warrantyIncluded: false,
      warrantyExtensions: [
        { months: 12, cost: 200 },
        { months: 24, cost: 380 },
        { months: 36, cost: 540 }
      ]
    },
    toner: {
      monoCostPerPage: 0.005,
      monoCartridgePrice: 95,
      monoYield: 20000
    }
  },
  {
    id: "toshiba-4528a",
    brand: "toshiba",
    model: "e-STUDIO4528A",
    category: "mono",
    purchasePrice: 3200,
    listPrice: 6668,
    hasEPP: false,
    hasParts: true,
    hasPartsAssistance: true,
    parts: {
      annualCost: 0,
      monoCostPerPage: 0.004,
      colorCostPerPage: 0,
      warrantyIncluded: false
    },
    toner: {
      monoCostPerPage: 0.004,
      monoCartridgePrice: 95,
      monoYield: 24000
    }
  },
  {
    id: "toshiba-5528a",
    brand: "toshiba",
    model: "e-STUDIO5528A",
    category: "mono",
    purchasePrice: 4200,
    listPrice: 8280,
    hasEPP: false,
    hasParts: true,
    hasPartsAssistance: true,
    parts: {
      annualCost: 0,
      monoCostPerPage: 0.004,
      colorCostPerPage: 0,
      warrantyIncluded: false
    },
    toner: {
      monoCostPerPage: 0.004,
      monoCartridgePrice: 110,
      monoYield: 28000
    }
  },
  // Toshiba e-STUDIO Color
  {
    id: "toshiba-2525ac",
    brand: "toshiba",
    model: "e-STUDIO2525AC",
    category: "color",
    purchasePrice: 1706,
    listPrice: 5571,
    hasEPP: false,
    hasParts: true,
    hasPartsAssistance: true,
    parts: {
      annualCost: 0,
      monoCostPerPage: 0.004,
      colorCostPerPage: 0.04,
      warrantyIncluded: false
    },
    toner: {
      monoCostPerPage: 0.006,
      colorCostPerPage: 0.045,
      monoCartridgePrice: 70,
      monoYield: 12000,
      colorCartridgePrice: 95,
      colorYield: 8000
    }
  },
  {
    id: "toshiba-3025ac",
    brand: "toshiba",
    model: "e-STUDIO3025AC",
    category: "color",
    purchasePrice: 2024,
    listPrice: 6027,
    hasEPP: false,
    hasParts: true,
    hasPartsAssistance: true,
    parts: {
      annualCost: 0,
      monoCostPerPage: 0.004,
      colorCostPerPage: 0.04,
      warrantyIncluded: false
    },
    toner: {
      monoCostPerPage: 0.006,
      colorCostPerPage: 0.045,
      monoCartridgePrice: 70,
      monoYield: 12000,
      colorCartridgePrice: 95,
      colorYield: 8000
    }
  },
  {
    id: "toshiba-3525ac",
    brand: "toshiba",
    model: "e-STUDIO3525AC",
    category: "color",
    purchasePrice: 2408,
    listPrice: 7732,
    hasEPP: false,
    hasParts: true,
    hasPartsAssistance: true,
    parts: {
      annualCost: 0,
      monoCostPerPage: 0.004,
      colorCostPerPage: 0.04,
      warrantyIncluded: false
    },
    toner: {
      monoCostPerPage: 0.005,
      colorCostPerPage: 0.04,
      monoCartridgePrice: 80,
      monoYield: 16000,
      colorCartridgePrice: 110,
      colorYield: 10000
    }
  },
  {
    id: "toshiba-4525ac",
    brand: "toshiba",
    model: "e-STUDIO4525AC",
    category: "color",
    purchasePrice: 3078,
    listPrice: 8695,
    hasEPP: false,
    hasParts: true,
    hasPartsAssistance: true,
    parts: {
      annualCost: 0,
      monoCostPerPage: 0.004,
      colorCostPerPage: 0.04,
      warrantyIncluded: false
    },
    toner: {
      monoCostPerPage: 0.005,
      colorCostPerPage: 0.04,
      monoCartridgePrice: 80,
      monoYield: 16000,
      colorCartridgePrice: 110,
      colorYield: 10000
    }
  },
  {
    id: "toshiba-330ac",
    brand: "toshiba",
    model: "e-STUDIO330AC",
    category: "color",
    purchasePrice: 1380,
    listPrice: 2990,
    hasEPP: false,
    hasParts: true,
    hasPartsAssistance: true,
    parts: {
      annualCost: 0,
      monoCostPerPage: 0.004,
      colorCostPerPage: 0.04,
      warrantyIncluded: false
    },
    toner: {
      monoCostPerPage: 0.008,
      colorCostPerPage: 0.055,
      monoCartridgePrice: 55,
      monoYield: 7000,
      colorCartridgePrice: 75,
      colorYield: 5500
    }
  },
  {
    id: "toshiba-400ac",
    brand: "toshiba",
    model: "e-STUDIO400AC",
    category: "color",
    purchasePrice: 1534,
    listPrice: 3450,
    hasEPP: false,
    hasParts: true,
    hasPartsAssistance: true,
    parts: {
      annualCost: 0,
      monoCostPerPage: 0.004,
      colorCostPerPage: 0.04,
      warrantyIncluded: false
    },
    toner: {
      monoCostPerPage: 0.007,
      colorCostPerPage: 0.05,
      monoCartridgePrice: 60,
      monoYield: 8500,
      colorCartridgePrice: 80,
      colorYield: 6000
    }
  }
];

export const DEFAULT_BROTHER_TONERS: TonerModel[] = [
  {
    id: "brother-tn3660p",
    brand: "brother",
    code: "TN3660P",
    description: "Toner da 18.000 pagine (ISO/IEC 19752)",
    color: "black",
    purchasePrice: 90,
    yield: 18000,
    compatibleModels: ["HL-L6210DW"]
  },
  {
    id: "brother-tn3660xlp",
    brand: "brother",
    code: "TN3660XLP",
    description: "Toner da 25.000 pagine (ISO/IEC 19752)",
    color: "black",
    purchasePrice: 95,
    yield: 25000,
    compatibleModels: ["HL-L6410DN", "MFC-L6710DW", "MFC-L6910DN"]
  },
  {
    id: "brother-dr3650p",
    brand: "brother",
    code: "DR3650P",
    description: "Tamburo da 75.000 pagine",
    color: "drum",
    purchasePrice: 83,
    yield: 75000,
    compatibleModels: ["HL-L6210DW", "HL-L6410DN", "MFC-L6710DW", "MFC-L6910DN"]
  }
];

export const DEFAULT_BROTHER_ACCESSORIES: AccessoryModel[] = [
  {
    id: "brother-lt5505",
    brand: "brother",
    code: "LT5505",
    description: "Cassetto carta da 250 fogli",
    category: "tray",
    purchasePrice: 124.21,
    compatibleModels: ["HL-L6210DW", "HL-L6410DN", "MFC-L6710DW", "MFC-L6910DN"]
  },
  {
    id: "brother-lt6505",
    brand: "brother",
    code: "LT6505",
    description: "Cassetto carta da 520 fogli",
    category: "tray",
    purchasePrice: 137.89,
    compatibleModels: ["HL-L6210DW", "HL-L6410DN", "MFC-L6710DW", "MFC-L6910DN"]
  },
  {
    id: "brother-bl6000",
    brand: "brother",
    code: "BL6000",
    description: "Mobiletto inferiore in metallo",
    category: "cabinet",
    purchasePrice: 89,
    compatibleModels: ["HL-L6210DW", "HL-L6410DN", "MFC-L6710DW", "MFC-L6910DN"]
  },
  {
    id: "brother-tt4000",
    brand: "brother",
    code: "TT4000",
    description: "Tower Tray da 4 cassetti da 520 fogli",
    category: "tray",
    purchasePrice: 580,
    compatibleModels: ["HL-L6410DN", "MFC-L6710DW", "MFC-L6910DN"]
  },
  {
    id: "brother-mx4000",
    brand: "brother",
    code: "MX4000",
    description: "Unità Mailbox da 100 fogli x 4 ripiani",
    category: "finisher",
    purchasePrice: 330.53,
    compatibleModels: ["HL-L6410DN", "MFC-L6910DN"]
  },
  {
    id: "brother-sf4000",
    brand: "brother",
    code: "SF4000",
    description: "Pinzatrice automatica da 500 fogli",
    category: "finisher",
    purchasePrice: 330.53,
    compatibleModels: ["HL-L6410DN", "MFC-L6910DN"]
  },
  {
    id: "brother-nc9110w",
    brand: "brother",
    code: "NC9110W",
    description: "Adattatore Wi-Fi 2,4/5GHz",
    category: "network",
    purchasePrice: 37.90,
    compatibleModels: ["HL-L6410DN"]
  }
];

// Brand display info
export const BRAND_INFO: Record<PrinterBrand, { name: string; color: string; logo?: string }> = {
  epson: { name: "Epson", color: "bg-blue-500" },
  brother: { name: "Brother", color: "bg-red-500" },
  toshiba: { name: "Toshiba", color: "bg-orange-500" }
};
