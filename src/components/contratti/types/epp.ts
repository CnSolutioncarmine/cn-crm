// ==================== TIPI EPP/CPP ====================

export type EPPContractType = "standard" | "standard_fixed" | "flex" | "flex_fixed";

export interface EPPModel {
  id: string;
  model: string;
  category: "mono" | "color";
  // Prezzo di acquisto della stampante
  purchasePrice?: number;
  // EPP Standard (Consumabile + Garanzia)
  standard?: {
    costMono: number;
    costColor?: number;
  };
  // EPP Standard Fixed Fees (Consumabile + Garanzia + Fee mensile)
  standardFixed?: {
    costMono: number;
    costColor?: number;
    monthlyFee: number;
  };
  // EPP Flex (Solo Consumabile)
  flex?: {
    costMono: number;
    costColor?: number;
  };
  // EPP Flex Fixed Fees (Consumabile + Fee mensile)
  flexFixed?: {
    costMono: number;
    costColor?: number;
    monthlyFee: number;
  };
  // Fee mensile per estensione garanzia oltre 5 anni
  serviceExtensionFee?: number;
}

// ==================== DATI EPP FY25 (Aprile 2025) ====================

export const EPP_MODELS: EPPModel[] = [
  // Mono
  {
    id: "wf-m5399",
    model: "WF-M5399DW / M5899DWF",
    category: "mono",
    purchasePrice: 350,
    standard: { costMono: 0.0085 },
    standardFixed: { costMono: 0.0045, monthlyFee: 5 },
    flex: { costMono: 0.0065 },
    flexFixed: { costMono: 0.0035, monthlyFee: 5 },
    serviceExtensionFee: 4
  },
  {
    id: "am-m5500",
    model: "AM-M5500",
    category: "mono",
    standard: { costMono: 0.0060 },
    standardFixed: { costMono: 0.0035, monthlyFee: 10 },
    flex: { costMono: 0.0028 },
    flexFixed: { costMono: 0.0020, monthlyFee: 5 },
    serviceExtensionFee: 4
  },
  // Color A4 Entry
  {
    id: "wf-c5390",
    model: "WF-C5390DW / C5890DWF",
    category: "color",
    purchasePrice: 310,
    standard: { costMono: 0.0090, costColor: 0.0600 },
    standardFixed: { costMono: 0.0050, costColor: 0.0420, monthlyFee: 5 },
    serviceExtensionFee: 4
  },
  {
    id: "wf-c800",
    model: "WF-C800",
    category: "color",
    purchasePrice: 490,
    standard: { costMono: 0.0090, costColor: 0.0600 },
    standardFixed: { costMono: 0.0050, costColor: 0.0420, monthlyFee: 5 },
    serviceExtensionFee: 4
  },
  {
    id: "em-c7100",
    model: "EM-C7100 / EP-C7000",
    category: "color",
    standard: { costMono: 0.0060, costColor: 0.0520 },
    standardFixed: { costMono: 0.0050, costColor: 0.0400, monthlyFee: 5 },
    serviceExtensionFee: 4
  },
  // RIPS
  {
    id: "em-c800r",
    model: "EM-C800RDWF / EP-C800RDW",
    category: "color",
    standard: { costMono: 0.0035, costColor: 0.0350 },
    standardFixed: { costMono: 0.0034, costColor: 0.0280, monthlyFee: 10 },
    flex: { costMono: 0.0032, costColor: 0.0290 },
    flexFixed: { costMono: 0.0032, costColor: 0.0215, monthlyFee: 5 },
    serviceExtensionFee: 7
  },
  {
    id: "em-c8100",
    model: "EM-C8100RDWF / WF-C8100",
    category: "color",
    purchasePrice: 1400,
    standard: { costMono: 0.0039, costColor: 0.0380 },
    standardFixed: { costMono: 0.0034, costColor: 0.0300, monthlyFee: 10 },
    serviceExtensionFee: 12
  },
  {
    id: "em-c8101",
    model: "EM-C8101RDWF / WF-C8101",
    category: "color",
    purchasePrice: 1450,
    standard: { costMono: 0.0035, costColor: 0.0350 },
    standardFixed: { costMono: 0.0034, costColor: 0.0280, monthlyFee: 10 },
    flex: { costMono: 0.0032, costColor: 0.0290 },
    flexFixed: { costMono: 0.0032, costColor: 0.0215, monthlyFee: 5 },
    serviceExtensionFee: 12
  },
  // AM-C Series
  {
    id: "am-c400",
    model: "AM-C400",
    category: "color",
    standard: { costMono: 0.0045, costColor: 0.0370 },
    standardFixed: { costMono: 0.0034, costColor: 0.0300, monthlyFee: 10 },
    flex: { costMono: 0.0040, costColor: 0.0320 },
    flexFixed: { costMono: 0.0032, costColor: 0.0250, monthlyFee: 10 },
    serviceExtensionFee: 14
  },
  {
    id: "am-c550",
    model: "AM-C550",
    category: "color",
    standard: { costMono: 0.0044, costColor: 0.0350 },
    standardFixed: { costMono: 0.0034, costColor: 0.0290, monthlyFee: 10 },
    flex: { costMono: 0.0039, costColor: 0.0300 },
    flexFixed: { costMono: 0.0032, costColor: 0.0240, monthlyFee: 10 },
    serviceExtensionFee: 14
  },
  {
    id: "am-c4000",
    model: "AM-C4000",
    category: "color",
    standard: { costMono: 0.0035, costColor: 0.0340 },
    standardFixed: { costMono: 0.0034, costColor: 0.0280, monthlyFee: 10 },
    flex: { costMono: 0.0032, costColor: 0.0280 },
    flexFixed: { costMono: 0.0032, costColor: 0.0215, monthlyFee: 5 },
    serviceExtensionFee: 14
  },
  {
    id: "am-c5000",
    model: "AM-C5000",
    category: "color",
    standard: { costMono: 0.0035, costColor: 0.0330 },
    standardFixed: { costMono: 0.0034, costColor: 0.0270, monthlyFee: 10 },
    flex: { costMono: 0.0032, costColor: 0.0270 },
    flexFixed: { costMono: 0.0032, costColor: 0.0210, monthlyFee: 5 },
    serviceExtensionFee: 14
  },
  {
    id: "am-c6000",
    model: "AM-C6000",
    category: "color",
    standard: { costMono: 0.0035, costColor: 0.0320 },
    standardFixed: { costMono: 0.0034, costColor: 0.0270, monthlyFee: 10 },
    flex: { costMono: 0.0032, costColor: 0.0270 },
    flexFixed: { costMono: 0.0032, costColor: 0.0210, monthlyFee: 5 },
    serviceExtensionFee: 14
  },
  // WFE Enterprise
  {
    id: "wf-c20750",
    model: "WF-C20750 D4TWF",
    category: "color",
    standard: { costMono: 0.0035, costColor: 0.0310 },
    flex: { costMono: 0.0032, costColor: 0.0260 },
    serviceExtensionFee: 17
  },
  {
    id: "wf-c21000",
    model: "WF-C21000 D4TWF",
    category: "color",
    standard: { costMono: 0.0035, costColor: 0.0230 },
    flex: { costMono: 0.0032, costColor: 0.0190 },
    serviceExtensionFee: 48
  }
];

// Helper per ottenere info contratto EPP
export const getEPPContractInfo = (type: EPPContractType) => {
  switch (type) {
    case "standard":
      return {
        name: "EPP Standard",
        description: "Consumabile + Garanzia",
        hasMonthlyFee: false,
        hasWarranty: true,
        durations: [36, 48, 60] // 3, 4, 5 anni
      };
    case "standard_fixed":
      return {
        name: "EPP Standard Fixed Fees",
        description: "Consumabile + Garanzia + Fee mensile",
        hasMonthlyFee: true,
        hasWarranty: true,
        durations: [36, 48, 60]
      };
    case "flex":
      return {
        name: "EPP Flex",
        description: "Solo Consumabile (no garanzia)",
        hasMonthlyFee: false,
        hasWarranty: false,
        durations: [60] // Solo 5 anni
      };
    case "flex_fixed":
      return {
        name: "EPP Flex Fixed Fees",
        description: "Consumabile + Fee mensile (no garanzia)",
        hasMonthlyFee: true,
        hasWarranty: false,
        durations: [60]
      };
  }
};

// Calcola costo mensile EPP
export const calculateEPPMonthlyCost = (
  model: EPPModel,
  contractType: EPPContractType,
  volumeMono: number,
  volumeColor: number
): { costMono: number; costColor: number; monthlyFee: number; total: number } | null => {
  let pricing;
  
  switch (contractType) {
    case "standard":
      pricing = model.standard;
      break;
    case "standard_fixed":
      pricing = model.standardFixed;
      break;
    case "flex":
      pricing = model.flex;
      break;
    case "flex_fixed":
      pricing = model.flexFixed;
      break;
  }
  
  if (!pricing) return null;
  
  const costMono = volumeMono * pricing.costMono;
  const costColor = pricing.costColor ? volumeColor * pricing.costColor : 0;
  const monthlyFee = 'monthlyFee' in pricing ? pricing.monthlyFee : 0;
  
  return {
    costMono,
    costColor,
    monthlyFee,
    total: costMono + costColor + monthlyFee
  };
};

// Confronta tutti i tipi di contratto per un modello
export const compareEPPContracts = (
  model: EPPModel,
  volumeMono: number,
  volumeColor: number
): { type: EPPContractType; cost: ReturnType<typeof calculateEPPMonthlyCost> }[] => {
  const types: EPPContractType[] = ["standard", "standard_fixed", "flex", "flex_fixed"];
  
  return types
    .map(type => ({
      type,
      cost: calculateEPPMonthlyCost(model, type, volumeMono, volumeColor)
    }))
    .filter(item => item.cost !== null);
};
