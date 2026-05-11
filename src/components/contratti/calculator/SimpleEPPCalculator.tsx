import { useState, useMemo, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { StepIndicator } from "./StepIndicator";
import { MultiBrandModelSelector } from "./MultiBrandModelSelector";
import { VolumeInput } from "./VolumeInput";
import { ContractTypeSelector } from "./ContractTypeSelector";
import { ContractTypeSelector2, UnifiedContractType } from "./ContractTypeSelector2";
import { AccessorySelector, SelectedAccessory } from "./AccessorySelector";
import { FinancingConfig } from "./FinancingConfig";
import { ResultsSummary } from "./ResultsSummary";
import { EPPModel, EPPContractType, EPP_MODELS } from "../types/epp";
import { PrinterModel } from "../types/printers";
import { CalculatorInput, BillingType, PaymentTerms, DLLCalculation } from "./types";
import { useCalculatorSettings } from "@/hooks/useCalculatorSettings";
import { useCalculatorSimulations, SimulationData } from "@/hooks/useCalculatorSimulations";
import { generateSimulationPDF } from "@/lib/simulationPdfGenerator";
import { useCalculateToshibaPartsCost } from "@/hooks/useToshibaPMKits";
import { ArrowLeft, ArrowRight, RotateCcw, Calculator, HelpCircle, History, Settings, Landmark, Droplets, FileText, AlertTriangle, Info, Printer, Package, TrendingUp, Trash2, Download, Calendar, Truck } from "lucide-react";
import { EPPPricesManager } from "../EPPPricesManager";
import { BankManager } from "../BankManager";
import { PrinterCatalogManager } from "../settings/PrinterCatalogManager";
import { TonerCatalogManager } from "../settings/TonerCatalogManager";
import { AccessoryCatalogManager } from "../settings/AccessoryCatalogManager";
import { useBanks } from "@/hooks/useBanks";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { toast } from "sonner";
import { format } from "date-fns";
import { it } from "date-fns/locale";

// DLL Coefficients
const DLL_COEFFICIENTS_QUARTERLY = [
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

const DLL_COEFFICIENTS_MONTHLY = [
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

const getAmountBand = (amount: number): string => {
  if (amount < 1000) return "< €1.000";
  if (amount < 2500) return "€1.000 - €2.500";
  if (amount < 10000) return "€2.500 - €10.000";
  if (amount < 25000) return "€10.000 - €25.000";
  if (amount < 50000) return "€25.000 - €50.000";
  if (amount < 100000) return "€50.000 - €100.000";
  return "> €100.000";
};

const getDLLCoefficient = (
  financedValue: number,
  months: number,
  billingType: BillingType,
  paymentTerms: PaymentTerms
): number | null => {
  const coefficients = billingType === "mensile" ? DLL_COEFFICIENTS_MONTHLY : DLL_COEFFICIENTS_QUARTERLY;
  
  const coeff = coefficients.find(
    c => financedValue >= c.minAmount && financedValue < c.maxAmount && c.months === months
  );
  
  if (!coeff) return null;
  
  switch (paymentTerms) {
    case "aVista": return coeff.aVista;
    case "30gg": return coeff.giorni30;
    case "60gg": return (coeff as any).giorni60 ?? coeff.giorni30;
    case "90gg": return (coeff as any).giorni90 ?? coeff.giorni30;
    default: return coeff.aVista;
  }
};

const calculateFinancedValue = (
  fee: number,
  months: number,
  billingType: BillingType,
  paymentTerms: PaymentTerms
): DLLCalculation | null => {
  let prevValue = 0;
  let financedValue = fee * 100 / 5;
  let coefficient = getDLLCoefficient(financedValue, months, billingType, paymentTerms);
  
  if (!coefficient) {
    coefficient = getDLLCoefficient(1000, months, billingType, paymentTerms);
    if (!coefficient) return null;
  }
  
  financedValue = (fee / coefficient) * 100;
  
  let iterations = 0;
  while (Math.abs(financedValue - prevValue) > 1 && iterations < 10) {
    prevValue = financedValue;
    const newCoefficient = getDLLCoefficient(financedValue, months, billingType, paymentTerms);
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

const STEPS_FULL = [
  { id: 1, label: "Modello", description: "Seleziona stampante" },
  { id: 2, label: "Volumi", description: "Copie mensili" },
  { id: 3, label: "Contratto", description: "Tipo contratto" },
  { id: 4, label: "Accessori", description: "Opzionali" },
  { id: 5, label: "Finanziamento", description: "Configurazione" },
  { id: 6, label: "Risultati", description: "Riepilogo" },
];

// Brother e Toshiba non hanno contratti EPP, quindi saltiamo lo step Contratto
const STEPS_NO_CONTRACT = [
  { id: 1, label: "Modello", description: "Seleziona stampante" },
  { id: 2, label: "Volumi", description: "Copie e copertura" },
  { id: 3, label: "Accessori", description: "Opzionali" },
  { id: 4, label: "Finanziamento", description: "Configurazione" },
  { id: 5, label: "Risultati", description: "Riepilogo" },
];

const DEFAULT_INPUT: CalculatorInput = {
  clientName: "",
  eppModelId: "",
  eppContractType: "standard",
  monthlyMono: 3000,
  monthlyColor: 1000,
  durationMonths: 60,
  billingType: "trimestrale",
  paymentTerms: "aVista",
  fee: 150,
  cppMonoEpson: 0,
  cppColorEpson: 0,
  eppMonthlyFee: 0,
  coveragePercent: 5,
  shippingMethod: "courier",
  clientDistanceKm: 20,
  // Installation address
  installationAddress: "",
  installationCity: "",
  installationCap: "",
  installationProvince: "",
  installationLat: null,
  installationLon: null,
  // Route info from Mapbox Directions API
  routeDistanceKm: null,
  routeDurationMinutes: null,
  // Calculated toner consumption
  calculatedShippingsPerYear: null,
};

export function SimpleEPPCalculator() {
  const { eppModels, getEppModel, costSettings, saveCostSettings } = useCalculatorSettings();
  const {
    banks,
    selectedBankId,
    selectBank,
    addBank,
    updateBank,
    deleteBank,
    duplicateBank,
    resetBank,
    resetAllBanks,
    updateBankCoefficients,
    updateBankFees,
  } = useBanks();
  const { simulations, isLoading: simulationsLoading, saveSimulation, deleteSimulation } = useCalculatorSimulations();
  const [currentStep, setCurrentStep] = useState(1);
  const [input, setInput] = useState<CalculatorInput>(DEFAULT_INPUT);
  const [activeTab, setActiveTab] = useState("calculator");
  const [settingsSubTab, setSettingsSubTab] = useState("prices");
  
  // Store calculated results for save/export
  const [lastCalculatedResults, setLastCalculatedResults] = useState<{
    totalServiceCost: number;
    capitaleNetto: number;
    margin: number;
    marginPercent: number;
    scenarios: any[];
  } | null>(null);
  
  // Multi-brand state
  const [selectedPrinter, setSelectedPrinter] = useState<PrinterModel | null>(null);
  const [contractType, setContractType] = useState<UnifiedContractType>("standard");
  const [selectedAccessories, setSelectedAccessories] = useState<SelectedAccessory[]>([]);

  // Toshiba parts cost calculation - must be before useMemo that depends on it
  const toshibaPartsCost = useCalculateToshibaPartsCost(
    selectedPrinter?.brand === "toshiba" ? (selectedPrinter?.model ?? "") : "",
    input.monthlyMono * input.durationMonths,
    input.monthlyColor * input.durationMonths
  );

  // Determine if we should skip the contract step (Brother/Toshiba don't have EPP)
  const skipContractStep = useMemo(() => {
    if (!selectedPrinter) return false;
    return selectedPrinter.brand === "brother" || selectedPrinter.brand === "toshiba";
  }, [selectedPrinter]);

  // Dynamic steps based on brand
  const STEPS = useMemo(() => {
    return skipContractStep ? STEPS_NO_CONTRACT : STEPS_FULL;
  }, [skipContractStep]);

  // Max step number
  const maxStep = skipContractStep ? 5 : 6;

  // Map logical step to actual component to render
  const getActualStep = (step: number): number => {
    if (!skipContractStep) return step;
    // For Brother/Toshiba: 1->1, 2->2, 3->4 (skip contract), 4->5, 5->6
    if (step >= 3) return step + 1;
    return step;
  };

  // Use EPP models from localStorage (saved settings) - for backward compat
  const selectedModel = useMemo(() => 
    getEppModel(input.eppModelId),
    [input.eppModelId, getEppModel]
  );
  
  // Create an EPPModel-compatible object from selectedPrinter for components that need it
  const printerAsEppModel = useMemo((): EPPModel | undefined => {
    if (!selectedPrinter) return undefined;
    if (selectedPrinter.hasEPP && selectedPrinter.epp) {
      // Find matching EPP model to get purchasePrice
      const eppModel = EPP_MODELS.find(m => 
        m.model.toLowerCase().includes(selectedPrinter.model.toLowerCase()) ||
        selectedPrinter.model.toLowerCase().includes(m.model.split(" ")[0].toLowerCase())
      );
      
      return {
        id: selectedPrinter.id,
        model: selectedPrinter.model,
        category: selectedPrinter.category,
        purchasePrice: eppModel?.purchasePrice || selectedPrinter.epp.purchasePrice,
        standard: selectedPrinter.epp.standard,
        standardFixed: selectedPrinter.epp.standardFixed,
        flex: selectedPrinter.epp.flex,
        flexFixed: selectedPrinter.epp.flexFixed,
        serviceExtensionFee: selectedPrinter.epp.serviceExtensionFee,
      };
    }
    // For non-EPP printers, create a minimal EPPModel
    return {
      id: selectedPrinter.id,
      model: selectedPrinter.model,
      category: selectedPrinter.category,
    };
  }, [selectedPrinter]);

  // Calculate effective printer purchase price - always use selected printer's price
  const effectivePrinterCost = useMemo(() => {
    if (!selectedPrinter) return 0;
    
    // For Epson with EPP, use the EPP purchase price from EPP_MODELS if available
    if (selectedPrinter.hasEPP && selectedPrinter.brand === "epson") {
      const eppModel = EPP_MODELS.find(m => 
        m.model.toLowerCase().includes(selectedPrinter.model.toLowerCase()) ||
        selectedPrinter.model.toLowerCase().includes(m.model.split(" ")[0].toLowerCase())
      );
      if (eppModel?.purchasePrice) {
        return eppModel.purchasePrice;
      }
    }
    
    // For all brands: always use the price from the selected model
    return selectedPrinter.purchasePrice || 0;
  }, [selectedPrinter]);

  const dllCalculation = useMemo(() => 
    calculateFinancedValue(input.fee, input.durationMonths, input.billingType, input.paymentTerms),
    [input.fee, input.durationMonths, input.billingType, input.paymentTerms]
  );
  
  // Calculate total accessory cost
  const totalAccessoryCost = useMemo(() => 
    selectedAccessories.reduce((sum, sa) => sum + sa.accessory.purchasePrice * sa.quantity, 0),
    [selectedAccessories]
  );

  // Calculate total value for financing (hardware only)
  const totalFinancedValue = useMemo(() => {
    if (!selectedPrinter) return 0;
    return effectivePrinterCost + totalAccessoryCost;
  }, [selectedPrinter, effectivePrinterCost, totalAccessoryCost]);

  // Check if printer is Epson
  const isEpson = selectedPrinter?.brand === "epson";

  // Calculate TOTAL OPERATIONAL COSTS (all costs for break-even)
  const totalOperationalCosts = useMemo(() => {
    if (!selectedPrinter) return 0;
    
    const totalYears = input.durationMonths / 12;
    const totalMonths = input.durationMonths;
    const totalCopiesMono = input.monthlyMono * totalMonths;
    const totalCopiesColor = input.monthlyColor * totalMonths;
    const coverageMultiplier = (input.coveragePercent ?? 5) / 5;
    
    // Hardware costs
    const hardwareCost = effectivePrinterCost + totalAccessoryCost;
    
    // Toner costs (brand-specific)
    const tonerMonoCost = isEpson 
      ? costSettings.tonerMonoCost 
      : costSettings.brotherToshibaMonoCost;
    const tonerColorCost = isEpson 
      ? costSettings.tonerColorCost 
      : costSettings.brotherToshibaColorCost;
    const totalTonerCost = (tonerMonoCost * coverageMultiplier * totalCopiesMono) 
                         + (tonerColorCost * coverageMultiplier * totalCopiesColor);
    
    // Technician costs
    const technicianHourlyCost = costSettings.technicianRAL / costSettings.technicianHoursPerYear;
    const totalTechnicianCost = technicianHourlyCost * costSettings.assistanceHoursPerYear * totalYears;
    
    // Shipping costs
    const shippingCostPerShipment = input.shippingMethod === "courier" 
      ? costSettings.shippingCostCourier 
      : costSettings.shippingCostTechnician;
    const totalShippingCost = shippingCostPerShipment * costSettings.shippingsPerYear * totalYears;
    
    // Parts costs (brand-specific)
    let partsCost = 0;
    if (selectedPrinter.brand === "toshiba") {
      // Toshiba: use volume-based calculation from PM-KIT associations
      if (toshibaPartsCost.hasKits) {
        partsCost = toshibaPartsCost.totalCost;
      } else {
        // Fallback to CPP-based calculation if no kits configured
        partsCost = (costSettings.toshibaPartsMonoCost * totalCopiesMono) + (costSettings.toshibaPartsColorCost * totalCopiesColor);
      }
    } else if (selectedPrinter.brand === "epson") {
      // Epson: fixed annual cost
      partsCost = costSettings.partsCostPerYear * totalYears;
    }
    // Brother: 5-year warranty, no parts cost
    
    return hardwareCost + totalTonerCost + totalTechnicianCost + totalShippingCost + partsCost;
  }, [selectedPrinter, input, effectivePrinterCost, totalAccessoryCost, costSettings, isEpson, toshibaPartsCost]);

  // Calculate fee from target cost (inverse calculation)
  const calculateFeeFromCost = useCallback((targetCost: number, billingType: BillingType): number => {
    if (targetCost <= 0) return 0;
    
    // Get initial coefficient estimate
    let coefficient = getDLLCoefficient(
      targetCost,
      input.durationMonths,
      billingType,
      input.paymentTerms
    );
    
    if (!coefficient) {
      coefficient = getDLLCoefficient(1000, input.durationMonths, billingType, input.paymentTerms);
      if (!coefficient) return 0;
    }
    
    // Initial fee estimate
    let fee = (targetCost * coefficient) / 100;
    
    // Iterate to find correct fee that generates enough capitale netto
    for (let i = 0; i < 10; i++) {
      const dll = calculateFinancedValue(fee, input.durationMonths, billingType, input.paymentTerms);
      if (!dll) break;
      
      // Capitale netto = financed value - 60€ DLL fee
      const capitaleNetto = dll.financedValue - 60;
      
      if (capitaleNetto >= targetCost) break;
      
      // Increase fee proportionally
      fee = fee * (targetCost / capitaleNetto);
    }
    
    return Math.ceil(fee * 100) / 100;
  }, [input.durationMonths, input.paymentTerms]);

  // MINIMUM FEE (break-even) - covers all costs
  const minimumFeeMonthly = useMemo(() => 
    calculateFeeFromCost(totalOperationalCosts, "mensile"), 
    [calculateFeeFromCost, totalOperationalCosts]
  );

  const minimumFeeQuarterly = useMemo(() => 
    calculateFeeFromCost(totalOperationalCosts, "trimestrale"), 
    [calculateFeeFromCost, totalOperationalCosts]
  );

  // Target cost with margin
  const targetCostWithMargin = useMemo(() => 
    totalOperationalCosts * (1 + costSettings.targetMarginPercent / 100),
    [totalOperationalCosts, costSettings.targetMarginPercent]
  );

  // RECOMMENDED FEE (with margin) - covers all costs + profit
  const suggestedFeeMonthly = useMemo(() => 
    calculateFeeFromCost(targetCostWithMargin, "mensile"), 
    [calculateFeeFromCost, targetCostWithMargin]
  );

  const suggestedFeeQuarterly = useMemo(() => 
    calculateFeeFromCost(targetCostWithMargin, "trimestrale"), 
    [calculateFeeFromCost, targetCostWithMargin]
  );

  // Keep legacy suggestedFee for backward compatibility (uses current billingType)
  const suggestedFee = useMemo(() => {
    return input.billingType === "mensile" ? suggestedFeeMonthly : suggestedFeeQuarterly;
  }, [input.billingType, suggestedFeeMonthly, suggestedFeeQuarterly]);

  const canProceed = useMemo(() => {
    const actualStep = getActualStep(currentStep);
    switch (actualStep) {
      case 1: return !!selectedPrinter;
      case 2: return input.monthlyMono > 0;
      case 3: return !!contractType; // Contratto (solo Epson)
      case 4: return true; // Accessories are optional
      case 5: return input.fee > 0;
      case 6: return true;
      default: return false;
    }
  }, [currentStep, selectedPrinter, input, contractType, getActualStep]);

  const handlePrinterSelect = (printer: PrinterModel) => {
    setSelectedPrinter(printer);
    setInput(prev => ({
      ...prev,
      eppModelId: printer.id,
      monthlyColor: printer.category === "mono" ? 0 : prev.monthlyColor,
    }));
    // Reset accessories when printer changes
    setSelectedAccessories([]);
    // Set default contract type based on printer
    if (printer.hasEPP) {
      setContractType("standard");
    } else if (printer.hasPartsAssistance) {
      setContractType("parts_assistance");
    } else if (printer.hasParts) {
      setContractType("parts_only");
    }
  };

  const handleModelSelect = (model: EPPModel) => {
    setInput(prev => ({
      ...prev,
      eppModelId: model.id,
      monthlyColor: model.category === "mono" ? 0 : prev.monthlyColor,
    }));
  };

  const handleNext = () => {
    if (currentStep < maxStep && canProceed) {
      setCurrentStep(prev => prev + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(prev => prev - 1);
    }
  };

  const handleReset = () => {
    setInput(DEFAULT_INPUT);
    setSelectedPrinter(null);
    setSelectedAccessories([]);
    setContractType("standard");
    setCurrentStep(1);
    toast.success("Calcolatore resettato");
  };

  const handleSave = async () => {
    if (!selectedPrinter || !lastCalculatedResults) {
      toast.error("Completa prima il calcolo");
      return;
    }

    const simulationData: SimulationData = {
      client_name: input.clientName || "Cliente",
      printer_model: selectedPrinter.model,
      printer_brand: selectedPrinter.brand,
      contract_type: contractType,
      duration_months: input.durationMonths,
      billing_type: input.billingType,
      payment_terms: input.paymentTerms,
      monthly_mono: input.monthlyMono,
      monthly_color: input.monthlyColor,
      fee: input.fee,
      printer_cost: effectivePrinterCost,
      accessory_cost: totalAccessoryCost,
      total_service_cost: lastCalculatedResults.totalServiceCost,
      capitale_netto: lastCalculatedResults.capitaleNetto,
      margin: lastCalculatedResults.margin,
      margin_percent: lastCalculatedResults.marginPercent,
      accessories: selectedAccessories.map(sa => ({
        name: sa.accessory.description || sa.accessory.code,
        quantity: sa.quantity,
        purchasePrice: sa.accessory.purchasePrice,
      })),
      cost_settings: costSettings,
      scenarios: lastCalculatedResults.scenarios,
    };

    await saveSimulation(simulationData);
  };

  const handleExportPDF = () => {
    if (!selectedPrinter || !lastCalculatedResults) {
      toast.error("Completa prima il calcolo");
      return;
    }

    const simulationData: SimulationData = {
      client_name: input.clientName || "Cliente",
      printer_model: selectedPrinter.model,
      printer_brand: selectedPrinter.brand,
      contract_type: contractType,
      duration_months: input.durationMonths,
      billing_type: input.billingType,
      payment_terms: input.paymentTerms,
      monthly_mono: input.monthlyMono,
      monthly_color: input.monthlyColor,
      fee: input.fee,
      printer_cost: effectivePrinterCost,
      accessory_cost: totalAccessoryCost,
      total_service_cost: lastCalculatedResults.totalServiceCost,
      capitale_netto: lastCalculatedResults.capitaleNetto,
      margin: lastCalculatedResults.margin,
      margin_percent: lastCalculatedResults.marginPercent,
      accessories: selectedAccessories.map(sa => ({
        name: sa.accessory.description || sa.accessory.code,
        quantity: sa.quantity,
        purchasePrice: sa.accessory.purchasePrice,
      })),
      scenarios: lastCalculatedResults.scenarios,
    };

    try {
      generateSimulationPDF({ simulation: simulationData, scenarios: lastCalculatedResults.scenarios });
      toast.success("PDF generato con successo");
    } catch (error) {
      console.error("Error generating PDF:", error);
      toast.error("Errore nella generazione del PDF");
    }
  };

  // Callback to receive calculated results from ResultsSummary
  const handleResultsCalculated = (results: {
    totalServiceCost: number;
    capitaleNetto: number;
    margin: number;
    marginPercent: number;
    scenarios: any[];
  }) => {
    setLastCalculatedResults(results);
  };

  return (
    <div className="space-y-6">
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4 max-w-2xl mx-auto">
          <TabsTrigger value="calculator" className="gap-2">
            <Calculator className="h-4 w-4" />
            <span className="hidden sm:inline">Calcola</span>
          </TabsTrigger>
          <TabsTrigger value="settings" className="gap-2">
            <Settings className="h-4 w-4" />
            <span className="hidden sm:inline">Impostazioni</span>
          </TabsTrigger>
          <TabsTrigger value="history" className="gap-2">
            <History className="h-4 w-4" />
            <span className="hidden sm:inline">Storico</span>
          </TabsTrigger>
          <TabsTrigger value="help" className="gap-2">
            <HelpCircle className="h-4 w-4" />
            <span className="hidden sm:inline">Guida</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="calculator" className="space-y-6 mt-6">
          <StepIndicator 
            steps={STEPS} 
            currentStep={currentStep}
            onStepClick={(step) => step < currentStep && setCurrentStep(step)}
          />

          <Card className="min-h-[500px]">
            <CardContent className="p-6">
              {getActualStep(currentStep) === 1 && (
                <MultiBrandModelSelector
                  selectedPrinter={selectedPrinter}
                  onSelect={handlePrinterSelect}
                />
              )}

              {getActualStep(currentStep) === 2 && printerAsEppModel && (
                <VolumeInput
                  model={printerAsEppModel}
                  printer={selectedPrinter}
                  monthlyMono={input.monthlyMono}
                  monthlyColor={input.monthlyColor}
                  coveragePercent={input.coveragePercent}
                  shippingMethod={input.shippingMethod}
                  clientDistanceKm={input.clientDistanceKm}
                  durationMonths={input.durationMonths}
                  isEpson={selectedPrinter?.brand === "epson"}
                  installationAddress={input.installationAddress}
                  installationCity={input.installationCity}
                  installationCap={input.installationCap}
                  installationProvince={input.installationProvince}
                  installationLat={input.installationLat}
                  installationLon={input.installationLon}
                  routeDistanceKm={input.routeDistanceKm}
                  routeDurationMinutes={input.routeDurationMinutes}
                  onMonoChange={(v) => setInput(prev => ({ ...prev, monthlyMono: v }))}
                  onColorChange={(v) => setInput(prev => ({ ...prev, monthlyColor: v }))}
                  onCoverageChange={(v) => setInput(prev => ({ ...prev, coveragePercent: v }))}
                  onShippingMethodChange={(v) => setInput(prev => ({ ...prev, shippingMethod: v }))}
                  onDistanceChange={(v) => setInput(prev => ({ ...prev, clientDistanceKm: v }))}
                  onInstallationAddressChange={(v) => setInput(prev => ({ ...prev, installationAddress: v }))}
                  onInstallationCityChange={(v) => setInput(prev => ({ ...prev, installationCity: v }))}
                  onInstallationCapChange={(v) => setInput(prev => ({ ...prev, installationCap: v }))}
                  onInstallationProvinceChange={(v) => setInput(prev => ({ ...prev, installationProvince: v }))}
                  onInstallationCoordinatesChange={(lat, lon) => setInput(prev => ({ 
                    ...prev, 
                    installationLat: lat, 
                    installationLon: lon 
                  }))}
                  onRouteCalculated={(routeInfo) => setInput(prev => ({
                    ...prev,
                    routeDistanceKm: routeInfo.distanceKm,
                    routeDurationMinutes: routeInfo.durationMinutes,
                    clientDistanceKm: Math.round(routeInfo.distanceKm * 10) / 10,
                  }))}
                  onCalculatedShippingsChange={(shippings) => setInput(prev => ({
                    ...prev,
                    calculatedShippingsPerYear: shippings,
                  }))}
                />
              )}

              {getActualStep(currentStep) === 3 && selectedPrinter && !skipContractStep && (
                <ContractTypeSelector2
                  printer={selectedPrinter}
                  selectedType={contractType}
                  monthlyMono={input.monthlyMono}
                  monthlyColor={input.monthlyColor}
                  durationMonths={input.durationMonths}
                  onSelect={setContractType}
                />
              )}

              {getActualStep(currentStep) === 4 && selectedPrinter && (
                <AccessorySelector
                  printer={selectedPrinter}
                  selectedAccessories={selectedAccessories}
                  onAccessoriesChange={setSelectedAccessories}
                />
              )}

              {getActualStep(currentStep) === 5 && (
                <FinancingConfig
                  clientName={input.clientName}
                  durationMonths={input.durationMonths}
                  billingType={input.billingType}
                  paymentTerms={input.paymentTerms}
                  fee={input.fee}
                  minimumFeeMonthly={minimumFeeMonthly}
                  minimumFeeQuarterly={minimumFeeQuarterly}
                  suggestedFeeMonthly={suggestedFeeMonthly}
                  suggestedFeeQuarterly={suggestedFeeQuarterly}
                  targetMarginPercent={costSettings.targetMarginPercent}
                  onClientNameChange={(v) => setInput(prev => ({ ...prev, clientName: v }))}
                  onDurationChange={(v) => setInput(prev => ({ ...prev, durationMonths: v }))}
                  onBillingTypeChange={(v) => setInput(prev => ({ ...prev, billingType: v, paymentTerms: "aVista" }))}
                  onPaymentTermsChange={(v) => setInput(prev => ({ ...prev, paymentTerms: v }))}
                  onFeeChange={(v) => setInput(prev => ({ ...prev, fee: v }))}
                />
              )}

              {getActualStep(currentStep) === 6 && printerAsEppModel && selectedPrinter && (
                <ResultsSummary
                  input={input}
                  model={printerAsEppModel}
                  printer={selectedPrinter}
                  printerBrand={selectedPrinter.brand}
                  selectedContractType={contractType}
                  dllCalculation={dllCalculation}
                  accessoryCost={totalAccessoryCost}
                  selectedAccessories={selectedAccessories}
                  effectivePrinterCost={effectivePrinterCost}
                  onSave={handleSave}
                  onExportPDF={handleExportPDF}
                  onResultsCalculated={handleResultsCalculated}
                />
              )}
            </CardContent>
          </Card>

          {/* Navigation Buttons */}
          <div className="flex justify-between items-center">
            <Button
              variant="outline"
              onClick={handleBack}
              disabled={currentStep === 1}
              className="gap-2"
            >
              <ArrowLeft className="h-4 w-4" />
              Indietro
            </Button>

            <Button
              variant="ghost"
              onClick={handleReset}
              className="gap-2"
            >
              <RotateCcw className="h-4 w-4" />
              Reset
            </Button>

            {currentStep < maxStep && (
              <Button
                onClick={handleNext}
                disabled={!canProceed}
                className="gap-2"
              >
                Avanti
                <ArrowRight className="h-4 w-4" />
              </Button>
            )}

            {currentStep === maxStep && (
              <Button
                onClick={() => setCurrentStep(1)}
                className="gap-2"
              >
                Nuovo Calcolo
              </Button>
            )}
          </div>
        </TabsContent>

        <TabsContent value="history" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="h-5 w-5" />
                Storico Simulazioni
              </CardTitle>
            </CardHeader>
            <CardContent>
              {simulationsLoading ? (
                <div className="py-8 text-center text-muted-foreground">
                  <p>Caricamento...</p>
                </div>
              ) : simulations.length === 0 ? (
                <div className="py-8 text-center text-muted-foreground">
                  <History className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Nessuna simulazione salvata</p>
                  <p className="text-sm">Le simulazioni salvate appariranno qui</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {simulations.map((sim) => (
                    <div
                      key={sim.id}
                      className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-medium truncate">{sim.client_name}</span>
                          <Badge variant="outline" className="text-xs">
                            {sim.printer_brand?.toUpperCase()}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-4 text-sm text-muted-foreground">
                          <span className="truncate">{sim.printer_model}</span>
                          <span>{sim.duration_months} mesi</span>
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {format(new Date(sim.created_at), "dd/MM/yyyy HH:mm", { locale: it })}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-4 ml-4">
                        <div className="text-right">
                          <div className={`font-bold ${sim.margin >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                            {sim.margin >= 0 ? '+' : ''}€{sim.margin.toFixed(0)}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {sim.margin_percent.toFixed(1)}% margine
                          </div>
                        </div>
                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              generateSimulationPDF({ simulation: sim, scenarios: sim.scenarios as any[] });
                              toast.success("PDF generato");
                            }}
                            title="Esporta PDF"
                          >
                            <Download className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => deleteSimulation(sim.id)}
                            title="Elimina"
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="settings" className="mt-6 space-y-6">
          <Tabs value={settingsSubTab} onValueChange={setSettingsSubTab}>
            <TabsList className="flex flex-wrap w-full max-w-4xl gap-1">
              <TabsTrigger value="printers" className="gap-2">
                <Printer className="h-4 w-4" />
                Stampanti
              </TabsTrigger>
              <TabsTrigger value="toners" className="gap-2">
                <Droplets className="h-4 w-4" />
                Toner
              </TabsTrigger>
              <TabsTrigger value="accessories" className="gap-2">
                <Package className="h-4 w-4" />
                Accessori
              </TabsTrigger>
              <TabsTrigger value="prices" className="gap-2">
                <FileText className="h-4 w-4" />
                Listino EPP
              </TabsTrigger>
              <TabsTrigger value="coefficients" className="gap-2">
                <Landmark className="h-4 w-4" />
                Coefficienti
              </TabsTrigger>
              <TabsTrigger value="costs" className="gap-2">
                <Settings className="h-4 w-4" />
                Costi Base
              </TabsTrigger>
            </TabsList>

            <TabsContent value="printers" className="mt-6">
              <PrinterCatalogManager />
            </TabsContent>

            <TabsContent value="toners" className="mt-6">
              <TonerCatalogManager />
            </TabsContent>

            <TabsContent value="accessories" className="mt-6">
              <AccessoryCatalogManager />
            </TabsContent>

            <TabsContent value="prices" className="mt-6">
              <EPPPricesManager />
            </TabsContent>

            <TabsContent value="coefficients" className="mt-6">
              <BankManager 
                banks={banks}
                selectedBankId={selectedBankId}
                onSelectBank={selectBank}
                onAddBank={addBank}
                onUpdateBank={updateBank}
                onDeleteBank={deleteBank}
                onDuplicateBank={duplicateBank}
                onResetBank={resetBank}
                onResetAllBanks={resetAllBanks}
                onUpdateCoefficients={updateBankCoefficients}
                onUpdateFees={updateBankFees}
              />
            </TabsContent>

            <TabsContent value="costs" className="mt-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Settings className="h-5 w-5" />
                    Parametri di Costo Predefiniti
                  </CardTitle>
                  <CardDescription>
                    Questi valori vengono utilizzati nel calcolo del margine per confrontare scenari EPP vs acquisto diretto.
                    Puoi modificarli qui o nella schermata dei risultati durante il calcolo.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    <div className="space-y-2">
                      <Label htmlFor="printerCost">Costo medio stampante (€)</Label>
                      <Input
                        id="printerCost"
                        type="number"
                        value={costSettings.printerCost}
                        onChange={(e) => saveCostSettings({ printerCost: Number(e.target.value) })}
                        min={0}
                        step={100}
                      />
                      <p className="text-xs text-muted-foreground">Costo di acquisto della stampante</p>
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="assistanceRate">Tariffa oraria assistenza (€/h)</Label>
                      <Input
                        id="assistanceRate"
                        type="number"
                        value={costSettings.assistanceHourlyRate}
                        onChange={(e) => saveCostSettings({ assistanceHourlyRate: Number(e.target.value) })}
                        min={0}
                        step={5}
                      />
                      <p className="text-xs text-muted-foreground">Costo orario del tecnico</p>
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="assistanceHours">Ore assistenza/anno</Label>
                      <Input
                        id="assistanceHours"
                        type="number"
                        value={costSettings.assistanceHoursPerYear}
                        onChange={(e) => saveCostSettings({ assistanceHoursPerYear: Number(e.target.value) })}
                        min={0}
                        step={1}
                      />
                      <p className="text-xs text-muted-foreground">Ore stimate di intervento annuo</p>
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="partsCost">Ricambi/anno (€)</Label>
                      <Input
                        id="partsCost"
                        type="number"
                        value={costSettings.partsCostPerYear}
                        onChange={(e) => saveCostSettings({ partsCostPerYear: Number(e.target.value) })}
                        min={0}
                        step={10}
                      />
                      <p className="text-xs text-muted-foreground">Costo medio ricambi annuo</p>
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="tonerMono">Costo toner Epson B/N (€/copia)</Label>
                      <Input
                        id="tonerMono"
                        type="number"
                        value={costSettings.tonerMonoCost}
                        onChange={(e) => saveCostSettings({ tonerMonoCost: Number(e.target.value) })}
                        min={0}
                        step={0.001}
                      />
                      <p className="text-xs text-muted-foreground">Costo per copia mono Epson</p>
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="tonerColor">Costo toner Epson Colore (€/copia)</Label>
                      <Input
                        id="tonerColor"
                        type="number"
                        value={costSettings.tonerColorCost}
                        onChange={(e) => saveCostSettings({ tonerColorCost: Number(e.target.value) })}
                        min={0}
                        step={0.001}
                      />
                      <p className="text-xs text-muted-foreground">Costo per copia colore Epson</p>
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="insurance">Assicurazione/anno (€)</Label>
                      <Input
                        id="insurance"
                        type="number"
                        value={costSettings.insurancePerYear}
                        onChange={(e) => saveCostSettings({ insurancePerYear: Number(e.target.value) })}
                        min={0}
                        step={10}
                      />
                      <p className="text-xs text-muted-foreground">Costo assicurazione annuale</p>
                    </div>
                  </div>
                  
                  <Separator />
                  
                  <div>
                    <h4 className="font-medium mb-4 flex items-center gap-2">
                      <Printer className="h-4 w-4" />
                      Costi Gestione Brother / Toshiba
                    </h4>
                    <p className="text-sm text-muted-foreground mb-4">
                      Costi fissi per copia per stampanti Brother e Toshiba. Include toner starter kit già in macchina.
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <Label htmlFor="brotherToshibaMono">Costo gestione B/N (€/copia)</Label>
                        <Input
                          id="brotherToshibaMono"
                          type="number"
                          value={costSettings.brotherToshibaMonoCost}
                          onChange={(e) => saveCostSettings({ brotherToshibaMonoCost: Number(e.target.value) })}
                          min={0}
                          step={0.001}
                        />
                        <p className="text-xs text-muted-foreground">Default: 0,006€/copia</p>
                      </div>
                      
                      <div className="space-y-2">
                        <Label htmlFor="brotherToshibaColor">Costo gestione Colore (€/copia)</Label>
                        <Input
                          id="brotherToshibaColor"
                          type="number"
                          value={costSettings.brotherToshibaColorCost}
                          onChange={(e) => saveCostSettings({ brotherToshibaColorCost: Number(e.target.value) })}
                          min={0}
                          step={0.001}
                        />
                        <p className="text-xs text-muted-foreground">Default: 0,06€/copia</p>
                      </div>
                    </div>
                  </div>
                  
                  <Separator />
                  
                  <div>
                    <h4 className="font-medium mb-4 flex items-center gap-2">
                      <Truck className="h-4 w-4" />
                      Parametri Consegna Tecnico
                    </h4>
                    <p className="text-sm text-muted-foreground mb-4">
                      Parametri per calcolare il costo reale della consegna tramite tecnico interno, basato su distanza e tempo.
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <Label htmlFor="technicianCostPerKm">Costo per Km (€)</Label>
                        <Input
                          id="technicianCostPerKm"
                          type="number"
                          value={costSettings.technicianCostPerKm}
                          onChange={(e) => saveCostSettings({ technicianCostPerKm: Number(e.target.value) })}
                          min={0}
                          step={0.05}
                        />
                        <p className="text-xs text-muted-foreground">Default: 0,45€/km (ACI rimborso)</p>
                      </div>
                      
                      <div className="space-y-2">
                        <Label htmlFor="technicianAvgSpeed">Velocità Media (km/h)</Label>
                        <Input
                          id="technicianAvgSpeed"
                          type="number"
                          value={costSettings.technicianAverageSpeed}
                          onChange={(e) => saveCostSettings({ technicianAverageSpeed: Number(e.target.value) })}
                          min={10}
                          max={120}
                          step={5}
                        />
                        <p className="text-xs text-muted-foreground">Default: 40 km/h (città/provincia)</p>
                      </div>
                      
                      <div className="space-y-2">
                        <Label htmlFor="technicianMinTime">Tempo Consegna Min (min)</Label>
                        <Input
                          id="technicianMinTime"
                          type="number"
                          value={costSettings.technicianMinDeliveryTime}
                          onChange={(e) => saveCostSettings({ technicianMinDeliveryTime: Number(e.target.value) })}
                          min={5}
                          max={60}
                          step={5}
                        />
                        <p className="text-xs text-muted-foreground">Default: 15 minuti per consegna</p>
                      </div>
                      
                      <div className="space-y-2">
                        <Label htmlFor="clientDefaultDistance">Distanza Default Cliente (km)</Label>
                        <Input
                          id="clientDefaultDistance"
                          type="number"
                          value={costSettings.clientDefaultDistanceKm}
                          onChange={(e) => saveCostSettings({ clientDefaultDistanceKm: Number(e.target.value) })}
                          min={1}
                          max={200}
                          step={5}
                        />
                        <p className="text-xs text-muted-foreground">Default: 20 km</p>
                      </div>
                    </div>
                  </div>
                  
                  <Separator />
                  
                  <div>
                    <h4 className="font-medium mb-4 flex items-center gap-2">
                      <TrendingUp className="h-4 w-4" />
                      Margine Target
                    </h4>
                    <p className="text-sm text-muted-foreground mb-4">
                      Percentuale di margine applicata al canone consigliato per garantire profittabilità.
                    </p>
                    <div className="max-w-xs space-y-2">
                      <Label htmlFor="targetMargin">Margine Target (%)</Label>
                      <div className="flex items-center gap-2">
                        <Input
                          id="targetMargin"
                          type="number"
                          min={0}
                          max={100}
                          step={5}
                          value={costSettings.targetMarginPercent}
                          onChange={(e) => saveCostSettings({ targetMarginPercent: Number(e.target.value) || 20 })}
                          className="w-24"
                        />
                        <span className="text-muted-foreground">%</span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Default: 20%. Il canone consigliato includerà tutti i costi + questo margine di profitto.
                      </p>
                    </div>
                  </div>
                  
                  <Alert>
                    <Info className="h-4 w-4" />
                    <AlertDescription>
                      Le modifiche vengono salvate automaticamente. I valori di default possono essere sovrascritti 
                      durante il calcolo nella schermata dei risultati, basandosi sul modello selezionato.
                    </AlertDescription>
                  </Alert>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </TabsContent>

        <TabsContent value="help" className="mt-6 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <HelpCircle className="h-5 w-5" />
                Guida al Calcolatore EPP
              </CardTitle>
              <CardDescription>
                Documentazione completa per l'utilizzo del calcolatore contratti EPP FY25
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Introduzione */}
              <div className="space-y-3">
                <h3 className="text-lg font-semibold flex items-center gap-2">
                  <FileText className="h-5 w-5 text-primary" />
                  Cos'è il Calcolatore EPP?
                </h3>
                <p className="text-muted-foreground">
                  Il calcolatore EPP (Epson Print Performance) permette di creare preventivi per contratti di noleggio 
                  stampanti con servizio all-inclusive. Supporta stampanti Epson (contratti EPP nativi), Brother e Toshiba 
                  (con calcolo personalizzato parti + assistenza).
                </p>
              </div>

              <Separator />

              {/* Flusso di lavoro */}
              <div className="space-y-3">
                <h3 className="text-lg font-semibold flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-primary" />
                  Flusso di Lavoro
                </h3>
                <div className="grid gap-3">
                  <div className="flex gap-3 items-start">
                    <Badge variant="outline" className="shrink-0">1</Badge>
                    <div>
                      <p className="font-medium">Seleziona Modello</p>
                      <p className="text-sm text-muted-foreground">Scegli marca (Epson, Brother, Toshiba) e modello stampante</p>
                    </div>
                  </div>
                  <div className="flex gap-3 items-start">
                    <Badge variant="outline" className="shrink-0">2</Badge>
                    <div>
                      <p className="font-medium">Inserisci Volumi</p>
                      <p className="text-sm text-muted-foreground">Indica copie mensili B/N e colore previste dal cliente</p>
                    </div>
                  </div>
                  <div className="flex gap-3 items-start">
                    <Badge variant="outline" className="shrink-0">3</Badge>
                    <div>
                      <p className="font-medium">Tipo Contratto</p>
                      <p className="text-sm text-muted-foreground">Epson: scegli tipo EPP. Brother/Toshiba: Solo Parti o Parti + Assistenza</p>
                    </div>
                  </div>
                  <div className="flex gap-3 items-start">
                    <Badge variant="outline" className="shrink-0">4</Badge>
                    <div>
                      <p className="font-medium">Accessori (opzionale)</p>
                      <p className="text-sm text-muted-foreground">Aggiungi cassetti, cabinet, finisher se necessario</p>
                    </div>
                  </div>
                  <div className="flex gap-3 items-start">
                    <Badge variant="outline" className="shrink-0">5</Badge>
                    <div>
                      <p className="font-medium">Finanziamento</p>
                      <p className="text-sm text-muted-foreground">Configura durata, tipo fatturazione, banca per il leasing</p>
                    </div>
                  </div>
                  <div className="flex gap-3 items-start">
                    <Badge variant="outline" className="shrink-0">6</Badge>
                    <div>
                      <p className="font-medium">Riepilogo</p>
                      <p className="text-sm text-muted-foreground">Visualizza margini, confronta scenari, esporta PDF</p>
                    </div>
                  </div>
                </div>
              </div>

              <Separator />

              {/* Tipi di contratto */}
              <div className="space-y-3">
                <h3 className="text-lg font-semibold flex items-center gap-2">
                  <Printer className="h-5 w-5 text-primary" />
                  Tipi di Contratto
                </h3>
                <div className="grid md:grid-cols-2 gap-4">
                  <Card className="border-blue-200 bg-blue-50/50">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-base">Epson EPP</CardTitle>
                    </CardHeader>
                    <CardContent className="text-sm text-muted-foreground">
                      <ul className="list-disc list-inside space-y-1">
                        <li><strong>All-in</strong>: canone fisso tutto incluso</li>
                        <li><strong>Variable</strong>: paghi solo le copie effettive</li>
                        <li><strong>Flex+</strong>: canone base + copie extra</li>
                        <li><strong>Flat</strong>: canone fisso con soglie copie</li>
                      </ul>
                    </CardContent>
                  </Card>
                  <Card className="border-orange-200 bg-orange-50/50">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-base">Brother / Toshiba</CardTitle>
                    </CardHeader>
                    <CardContent className="text-sm text-muted-foreground">
                      <ul className="list-disc list-inside space-y-1">
                        <li><strong>Solo Parti</strong>: ricambi inclusi, no assistenza</li>
                        <li><strong>Parti + Assistenza</strong>: servizio completo</li>
                        <li>Toner starter kit incluso in macchina</li>
                        <li>Costi gestione: 0,006€/mono, 0,06€/colore</li>
                      </ul>
                    </CardContent>
                  </Card>
                </div>
              </div>

              <Separator />

              {/* Coefficienti DLL */}
              <div className="space-y-3">
                <h3 className="text-lg font-semibold flex items-center gap-2">
                  <Landmark className="h-5 w-5 text-primary" />
                  Finanziamento e Coefficienti
                </h3>
                <p className="text-muted-foreground">
                  Il calcolatore utilizza i coefficienti DLL (De Lage Landen) per calcolare il valore finanziato 
                  e il canone rata. I coefficienti variano in base a:
                </p>
                <ul className="list-disc list-inside text-sm text-muted-foreground space-y-1">
                  <li><strong>Durata</strong>: 36, 48 o 60 mesi</li>
                  <li><strong>Fatturazione</strong>: mensile o trimestrale</li>
                  <li><strong>Fascia importo</strong>: coefficienti diversi per importi maggiori</li>
                  <li><strong>Pagamento</strong>: anticipato o posticipato</li>
                </ul>
                <p className="text-sm text-muted-foreground">
                  Puoi modificare i coefficienti nella sezione <strong>Impostazioni → Coefficienti</strong>.
                </p>
              </div>

              <Separator />

              {/* Impostazioni */}
              <div className="space-y-3">
                <h3 className="text-lg font-semibold flex items-center gap-2">
                  <Settings className="h-5 w-5 text-primary" />
                  Gestione Impostazioni
                </h3>
                <div className="grid gap-2 text-sm">
                  <div className="flex gap-2">
                    <Badge variant="secondary">Stampanti</Badge>
                    <span className="text-muted-foreground">Catalogo modelli con prezzi e specifiche</span>
                  </div>
                  <div className="flex gap-2">
                    <Badge variant="secondary">Toner</Badge>
                    <span className="text-muted-foreground">Catalogo toner con rese e prezzi</span>
                  </div>
                  <div className="flex gap-2">
                    <Badge variant="secondary">Accessori</Badge>
                    <span className="text-muted-foreground">Cassetti, cabinet, finisher disponibili</span>
                  </div>
                  <div className="flex gap-2">
                    <Badge variant="secondary">Listino EPP</Badge>
                    <span className="text-muted-foreground">Prezzi ufficiali contratti EPP Epson</span>
                  </div>
                  <div className="flex gap-2">
                    <Badge variant="secondary">Coefficienti</Badge>
                    <span className="text-muted-foreground">Tassi e coefficienti finanziamento DLL</span>
                  </div>
                  <div className="flex gap-2">
                    <Badge variant="secondary">Costi Base</Badge>
                    <span className="text-muted-foreground">Parametri default per calcolo margini</span>
                  </div>
                </div>
              </div>

              <Alert>
                <Info className="h-4 w-4" />
                <AlertDescription>
                  Tutte le impostazioni vengono salvate automaticamente nel browser. Per ripristinare i valori 
                  predefiniti, usa il pulsante "Reset" disponibile in ogni sezione.
                </AlertDescription>
              </Alert>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
