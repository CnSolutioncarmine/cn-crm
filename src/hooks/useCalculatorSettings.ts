import { useState, useMemo, useCallback } from "react";
import { EPP_MODELS, EPPModel } from "@/components/contratti/types/epp";
import { 
  Bank, 
  DEFAULT_DLL_BANK, 
  DLL_COEFFICIENTS_MONTHLY, 
  DLL_COEFFICIENTS_QUARTERLY,
  DLL_FEES
} from "@/components/contratti/types/banking";
import { toast } from "sonner";

const EPP_STORAGE_KEY = "epp_prices_fy25";
const BANKS_STORAGE_KEY = "calculator_banks";
const SETTINGS_STORAGE_KEY = "calculator_settings";
const CUSTOM_COSTS_STORAGE_KEY = "calculator_custom_costs";

export interface CalculatorCostSettings {
  printerCost: number;
  assistanceHourlyRate: number;
  assistanceHoursPerYear: number;
  tonerMonoCost: number;
  tonerColorCost: number;
  partsCostPerYear: number;
  insurancePerYear: number;
  // Brother/Toshiba management costs (base 5% coverage)
  brotherToshibaMonoCost: number;
  brotherToshibaColorCost: number;
  // Technician cost based on RAL
  technicianRAL: number;           // RAL annuale tecnico
  technicianHoursPerYear: number;  // Ore lavoro anno (1760 standard)
  // Shipping costs for toner delivery
  shippingCostCourier: number;     // Costo spedizione corriere
  shippingCostTechnician: number;  // Costo spedizione tecnico interno (legacy)
  shippingsPerYear: number;        // Spedizioni stimate per anno
  // Toshiba parts costs (no warranty)
  toshibaPartsMonoCost: number;    // 0.004€/pagina
  toshibaPartsColorCost: number;   // 0.04€/pagina
  // Target margin for recommended fee
  targetMarginPercent: number;     // Margine target (default 20%)
  // Technician travel cost parameters
  technicianCostPerKm: number;     // €/km (carburante + usura) - default 0.45€
  technicianAverageSpeed: number;  // km/h in città/provincia - default 40
  technicianMinDeliveryTime: number; // minuti per consegna effettiva - default 15
  clientDefaultDistanceKm: number; // km distanza default cliente - default 20
}

export interface CustomCost {
  id: string;
  name: string;
  value: number;
  type: "fixed" | "per_page" | "annual";
  description?: string;
}

const DEFAULT_COST_SETTINGS: CalculatorCostSettings = {
  printerCost: 3500,
  assistanceHourlyRate: 45,
  assistanceHoursPerYear: 8,
  tonerMonoCost: 0.008,
  tonerColorCost: 0.04,
  partsCostPerYear: 150,
  insurancePerYear: 120,
  // Brother/Toshiba management costs (base 5% coverage)
  brotherToshibaMonoCost: 0.006,
  brotherToshibaColorCost: 0.06,
  // Technician cost based on RAL
  technicianRAL: 28000,
  technicianHoursPerYear: 1760,
  // Shipping costs
  shippingCostCourier: 8,
  shippingCostTechnician: 15,
  shippingsPerYear: 4,
  // Toshiba parts (no warranty)
  toshibaPartsMonoCost: 0.004,
  toshibaPartsColorCost: 0.04,
  // Target margin
  targetMarginPercent: 20,
  // Technician travel cost parameters
  technicianCostPerKm: 0.45,         // €/km (ACI rimborso standard)
  technicianAverageSpeed: 40,        // km/h in città/provincia
  technicianMinDeliveryTime: 15,     // minuti per consegna effettiva
  clientDefaultDistanceKm: 20,       // km distanza default
};

const loadCostSettings = (): CalculatorCostSettings => {
  const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
  if (saved) {
    try {
      return { ...DEFAULT_COST_SETTINGS, ...JSON.parse(saved) };
    } catch {
      return DEFAULT_COST_SETTINGS;
    }
  }
  return DEFAULT_COST_SETTINGS;
};

const loadCustomCosts = (): CustomCost[] => {
  const saved = localStorage.getItem(CUSTOM_COSTS_STORAGE_KEY);
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch {
      return [];
    }
  }
  return [];
};

export function useCalculatorSettings() {
  // Load cost settings from localStorage with state for reactivity
  const [costSettings, setCostSettings] = useState<CalculatorCostSettings>(() => loadCostSettings());
  const [customCosts, setCustomCosts] = useState<CustomCost[]>(() => loadCustomCosts());

  // Load EPP Models from localStorage or use defaults - memoized to avoid recalculating
  const eppModels = useMemo((): EPPModel[] => {
    const saved = localStorage.getItem(EPP_STORAGE_KEY);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return [...EPP_MODELS];
      }
    }
    return [...EPP_MODELS];
  }, []);

  // Load Banks from localStorage or use defaults
  const banks = useMemo((): Bank[] => {
    const saved = localStorage.getItem(BANKS_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return Array.isArray(parsed) && parsed.length > 0 ? parsed : [DEFAULT_DLL_BANK];
      } catch {
        return [DEFAULT_DLL_BANK];
      }
    }
    return [DEFAULT_DLL_BANK];
  }, []);

  // Get EPP model by ID with prices from saved settings
  const getEppModel = useCallback((modelId: string): EPPModel | undefined => {
    return eppModels.find(m => m.id === modelId);
  }, [eppModels]);

  // Get default bank
  const getDefaultBank = useCallback((): Bank => {
    return banks.find(b => b.isDefault) || banks[0] || DEFAULT_DLL_BANK;
  }, [banks]);

  // Save cost settings to localStorage and update state
  const saveCostSettings = useCallback((settings: Partial<CalculatorCostSettings>) => {
    setCostSettings(prev => {
      const newSettings = { ...prev, ...settings };
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(newSettings));
      return newSettings;
    });
  }, []);

  // Reset cost settings to defaults
  const resetCostSettings = useCallback(() => {
    localStorage.removeItem(SETTINGS_STORAGE_KEY);
    setCostSettings(DEFAULT_COST_SETTINGS);
    toast.success("Costi base ripristinati ai valori predefiniti");
  }, []);

  // Custom costs management
  const addCustomCost = useCallback((cost: CustomCost) => {
    setCustomCosts(prev => {
      const updated = [...prev, cost];
      localStorage.setItem(CUSTOM_COSTS_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    toast.success(`Costo "${cost.name}" aggiunto`);
  }, []);

  const updateCustomCost = useCallback((id: string, updates: Partial<CustomCost>) => {
    setCustomCosts(prev => {
      const updated = prev.map(c => c.id === id ? { ...c, ...updates } : c);
      localStorage.setItem(CUSTOM_COSTS_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const deleteCustomCost = useCallback((id: string) => {
    setCustomCosts(prev => {
      const updated = prev.filter(c => c.id !== id);
      localStorage.setItem(CUSTOM_COSTS_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    toast.success("Costo eliminato");
  }, []);

  return {
    eppModels,
    banks,
    costSettings,
    customCosts,
    getEppModel,
    getDefaultBank,
    saveCostSettings,
    resetCostSettings,
    addCustomCost,
    updateCustomCost,
    deleteCustomCost,
    defaultCostSettings: DEFAULT_COST_SETTINGS,
  };
}
