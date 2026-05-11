import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { EPPModel, getEPPContractInfo, calculateEPPMonthlyCost } from "../types/epp";
import { PrinterModel } from "../types/printers";
import { SelectedAccessory } from "./AccessorySelector";
import { CalculatorInput, DLLCalculation, ScenarioResult, CostBreakdown } from "./types";
import { useCalculatorSettings, CalculatorCostSettings } from "@/hooks/useCalculatorSettings";
import { useUserRole } from "@/hooks/useUserRole";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useCalculateToshibaPartsCost } from "@/hooks/useToshibaPMKits";
import { PartsReplacementChart } from "./PartsReplacementChart";
import { 
  CheckCircle, 
  AlertTriangle, 
  Download, 
  Save,
  Printer,
  FileText,
  Euro,
  Calendar,
  Wrench,
  Package,
  TrendingUp,
  Shield,
  Info,
  Truck,
  Target,
  Coins
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useState, useMemo, useEffect } from "react";

interface ResultsSummaryProps {
  input: CalculatorInput;
  model: EPPModel;
  dllCalculation: DLLCalculation | null;
  printer?: PrinterModel | null;
  printerBrand?: string;
  selectedContractType?: "parts_only" | "parts_assistance" | string;
  accessoryCost?: number;
  selectedAccessories?: SelectedAccessory[];
  effectivePrinterCost?: number;
  onSave?: () => void;
  onExportPDF?: () => void;
  onResultsCalculated?: (results: {
    totalServiceCost: number;
    capitaleNetto: number;
    margin: number;
    marginPercent: number;
    scenarios: any[];
  }) => void;
}

export function ResultsSummary({ 
  input, 
  model, 
  dllCalculation,
  printer,
  printerBrand,
  selectedContractType,
  accessoryCost = 0,
  selectedAccessories = [],
  effectivePrinterCost,
  onSave,
  onExportPDF,
  onResultsCalculated
}: ResultsSummaryProps) {
  const { costSettings, saveCostSettings } = useCalculatorSettings();
  const { isAdmin, role, loading: roleLoading } = useUserRole();
  const { data: currentEmployee } = useCurrentEmployee();
  // Calculate volumes first for the hook
  const totalMonthsForHook = input.durationMonths;
  const totalCopiesMonoForHook = input.monthlyMono * totalMonthsForHook;
  const totalCopiesColorForHook = input.monthlyColor * totalMonthsForHook;
  
  // Toshiba parts cost calculation - volume-based
  const toshibaPartsCost = useCalculateToshibaPartsCost(
    (printer?.brand === "toshiba" ? printer?.model : "") ?? "",
    totalCopiesMonoForHook,
    totalCopiesColorForHook
  );

  // Determine if user is a salesperson (commerciale)
  const isCommerciale = currentEmployee?.company_role === "commerciale";
  const commissionPercentage = currentEmployee?.commission_percentage ?? 0;
  const brand = printerBrand ?? printer?.brand ?? "epson";
  const isEpson = brand === "epson";
  const isBrother = brand === "brother";
  const isToshiba = brand === "toshiba";
  const isBrotherOrToshiba = isBrother || isToshiba;
  
  
  // Coverage multiplier for toner cost calculation (base = 5%)
  const coverageMultiplier = (input.coveragePercent ?? 5) / 5;

  // Base toner costs (at 5% coverage)
  const baseTonerMonoCost = isEpson 
    ? costSettings.tonerMonoCost 
    : (printer?.toner?.monoCostPerPage ?? costSettings.brotherToshibaMonoCost);
  const baseTonerColorCost = isEpson 
    ? costSettings.tonerColorCost 
    : (printer?.toner?.colorCostPerPage ?? costSettings.brotherToshibaColorCost);

  // Editable cost parameters - always prioritize effectivePrinterCost or printer's purchasePrice
  const [printerCost, setPrinterCost] = useState(() =>
    effectivePrinterCost ?? printer?.purchasePrice ?? 0
  );
  const [assistanceHoursPerYear, setAssistanceHoursPerYear] = useState(costSettings.assistanceHoursPerYear);
  const [tonerMonoCost, setTonerMonoCost] = useState(baseTonerMonoCost);
  const [tonerColorCost, setTonerColorCost] = useState(baseTonerColorCost);
  const [partsCostPerYear, setPartsCostPerYear] = useState(costSettings.partsCostPerYear);
  const [insurancePerYear, setInsurancePerYear] = useState(costSettings.insurancePerYear);
  
  // Target margin state for real-time calculation
  const [targetMarginPercent, setTargetMarginPercent] = useState<number | null>(null);

  // Sync state with saved settings when they change
  useEffect(() => {
    setPrinterCost(effectivePrinterCost ?? printer?.purchasePrice ?? 0);
    setAssistanceHoursPerYear(costSettings.assistanceHoursPerYear);
    setTonerMonoCost(baseTonerMonoCost);
    setTonerColorCost(baseTonerColorCost);
    setPartsCostPerYear(costSettings.partsCostPerYear);
    setInsurancePerYear(costSettings.insurancePerYear);
  }, [costSettings, printer?.purchasePrice, effectivePrinterCost, baseTonerMonoCost, baseTonerColorCost]);

  // Calculated values
  const totalMonths = input.durationMonths;
  const totalYears = totalMonths / 12;
  const totalCopiesMono = input.monthlyMono * totalMonths;
  const totalCopiesColor = input.monthlyColor * totalMonths;
  
  // Technician hourly cost from RAL
  const technicianHourlyCost = costSettings.technicianRAL / costSettings.technicianHoursPerYear;
  
  // Total technician cost
  const totalTechnicianCost = technicianHourlyCost * assistanceHoursPerYear * totalYears;

  // Shipping costs
  const shippingCostPerShipment = input.shippingMethod === "courier" 
    ? costSettings.shippingCostCourier 
    : costSettings.shippingCostTechnician;
  const totalShippingCost = shippingCostPerShipment * costSettings.shippingsPerYear * totalYears;

  // Toner costs with coverage
  const effectiveTonerMonoCost = tonerMonoCost * coverageMultiplier;
  const effectiveTonerColorCost = tonerColorCost * coverageMultiplier;
  
  // Brother/Toshiba have starter toner kit - subtract first set
  const starterMonoYield = (!isEpson && printer?.toner?.monoYield) ? printer.toner.monoYield : 0;
  const starterColorYield = (!isEpson && printer?.toner?.colorYield) ? printer.toner.colorYield : 0;
  const adjustedCopiesMono = Math.max(0, totalCopiesMono - starterMonoYield);
  const adjustedCopiesColor = Math.max(0, totalCopiesColor - starterColorYield);
  
  const totalTonerCost = (effectiveTonerMonoCost * adjustedCopiesMono) + (effectiveTonerColorCost * adjustedCopiesColor);

  // Parts costs - brand specific (use printer-specific costs if available)
  const partsCost = useMemo(() => {
    // If warranty is included (Brother has 5-year warranty), no parts cost
    if (printer?.parts?.warrantyIncluded) {
      return 0;
    }
    
    // Toshiba: use volume-based calculation from PM-KIT associations
    if (isToshiba) {
      if (toshibaPartsCost.hasKits) {
        return toshibaPartsCost.totalCost;
      }
      // Fallback to CPP-based calculation if no kits configured
      return (costSettings.toshibaPartsMonoCost * totalCopiesMono) + (costSettings.toshibaPartsColorCost * totalCopiesColor);
    }
    
    // Brother: warranty included, but if per-page costs defined use them
    if (isBrother) {
      const monoCostPerPage = printer?.parts?.monoCostPerPage ?? 0;
      const colorCostPerPage = printer?.parts?.colorCostPerPage ?? 0;
      return (monoCostPerPage * totalCopiesMono) + (colorCostPerPage * totalCopiesColor);
    }
    
    // Epson: annual parts cost
    return partsCostPerYear * totalYears;
  }, [printer?.parts, isBrother, isToshiba, totalCopiesMono, totalCopiesColor, costSettings, partsCostPerYear, totalYears, toshibaPartsCost]);

  // EPP costs (only for Epson)
  const eppCost = isEpson ? calculateEPPMonthlyCost(model, input.eppContractType, input.monthlyMono, input.monthlyColor) : null;
  const contractInfo = getEPPContractInfo(input.eppContractType);

  // Service extension fee for contracts > 60 months (Epson only)
  const extensionFee = useMemo(() => {
    const extraMonths = Math.max(0, input.durationMonths - 60);
    if (isEpson && extraMonths > 0 && model.serviceExtensionFee) {
      return model.serviceExtensionFee * extraMonths;
    }
    return 0;
  }, [isEpson, input.durationMonths, model.serviceExtensionFee]);

  const selectedContractLabel = useMemo(() => {
    if (isEpson) return contractInfo.name;
    if (isBrother) return "Brother (Garanzia 5 anni)";
    if (isToshiba) return "Toshiba (Senza garanzia)";
    if (selectedContractType === "parts_only") return "Solo Parti";
    if (selectedContractType === "parts_assistance") return "Parti + Assistenza";
    return "Contratto";
  }, [isEpson, isBrother, isToshiba, contractInfo.name, selectedContractType]);

  // Calculate total costs for Brother/Toshiba (single result)
  const brotherToshibaTotalCost = useMemo(() => {
    return printerCost + accessoryCost + totalTonerCost + totalTechnicianCost + totalShippingCost + partsCost;
  }, [printerCost, accessoryCost, totalTonerCost, totalTechnicianCost, totalShippingCost, partsCost]);

  // DLL calculation
  const capitaleNetto = dllCalculation ? dllCalculation.financedValue - 60 : 0;
  const brotherToshibaMargin = capitaleNetto - brotherToshibaTotalCost;
  const brotherToshibaMarginPercent = capitaleNetto > 0 ? (brotherToshibaMargin / capitaleNetto) * 100 : 0;

  // Epson monthly service cost
  const monthlyServiceCost = useMemo(() => {
    if (isEpson) return eppCost ? eppCost.total : 0;
    return 0; // For Brother/Toshiba we calculate differently
  }, [isEpson, eppCost]);

  const totalServiceCost = (monthlyServiceCost * totalMonths) + extensionFee;

  // ===== BREAKEVEN & TARGET MARGIN CALCULATIONS =====
  // Breakeven price: the fee needed to cover costs with 0% margin
  const breakevenFee = useMemo(() => {
    const totalCost = isBrotherOrToshiba ? brotherToshibaTotalCost : (printerCost + accessoryCost + totalServiceCost);
    const coefficient = dllCalculation?.coefficient ?? 0;
    if (coefficient <= 0) return 0;
    // capitaleNetto = (fee / coefficient) - 60, so fee = (cost + 60) * coefficient
    const neededCapitale = totalCost + 60;
    return neededCapitale * (coefficient / 100);
  }, [isBrotherOrToshiba, brotherToshibaTotalCost, printerCost, accessoryCost, totalServiceCost, dllCalculation?.coefficient]);

  // Fee needed to achieve target margin percentage
  const targetMarginFee = useMemo(() => {
    if (targetMarginPercent === null || targetMarginPercent < 0) return null;
    const totalCost = isBrotherOrToshiba ? brotherToshibaTotalCost : (printerCost + accessoryCost + totalServiceCost);
    const coefficient = dllCalculation?.coefficient ?? 0;
    if (coefficient <= 0) return null;
    // margin = capitaleNetto - cost, marginPercent = margin / capitaleNetto * 100
    // marginPercent/100 = (capitaleNetto - cost) / capitaleNetto
    // capitaleNetto * (1 - marginPercent/100) = cost
    // capitaleNetto = cost / (1 - marginPercent/100)
    const neededCapitale = totalCost / (1 - targetMarginPercent / 100);
    // capitaleNetto = (fee / coefficient) - 60
    // fee = (neededCapitale + 60) * coefficient
    return (neededCapitale + 60) * (coefficient / 100);
  }, [targetMarginPercent, isBrotherOrToshiba, brotherToshibaTotalCost, printerCost, accessoryCost, totalServiceCost, dllCalculation?.coefficient]);

  // Commission calculation for commerciale users
  const currentMargin = isBrotherOrToshiba ? brotherToshibaMargin : (capitaleNetto - printerCost - accessoryCost - totalServiceCost);
  const commissionAmount = useMemo(() => {
    if (currentMargin <= 0 || commissionPercentage <= 0) return 0;
    return (currentMargin * commissionPercentage) / 100;
  }, [currentMargin, commissionPercentage]);

  // Scenarios for Epson (4 options) - only calculated for Epson
  const scenarios = useMemo((): ScenarioResult[] => {
    if (isBrotherOrToshiba) {
      // Single scenario for Brother/Toshiba
      return [{
        name: selectedContractLabel,
        revenue: capitaleNetto,
        cost: brotherToshibaTotalCost,
        margin: brotherToshibaMargin,
        marginPercent: brotherToshibaMarginPercent,
        risk: "low",
        recommended: true,
      }];
    }

    // Epson: 4 scenarios
    const totalAssistance = technicianHourlyCost * assistanceHoursPerYear * totalYears;
    const totalToner = (tonerMonoCost * adjustedCopiesMono) + (tonerColorCost * adjustedCopiesColor);
    const totalParts = partsCostPerYear * totalYears;
    const totalInsurance = insurancePerYear * totalYears;

    // Scenario 1: EPP Contract
    const serviceScenarioCost = printerCost + accessoryCost + totalServiceCost;
    const serviceMargin = capitaleNetto - serviceScenarioCost;
    
    // Scenario 2: Full Service (tutto incluso)
    const fullServiceCost = printerCost + accessoryCost + totalAssistance + totalToner + totalParts + totalInsurance + totalShippingCost;
    const fullServiceMargin = capitaleNetto - fullServiceCost;
    
    // Scenario 3: Assistenza + Ricambi
    const partsAssistanceCost = printerCost + accessoryCost + totalAssistance + totalParts;
    const partsAssistanceMargin = capitaleNetto - partsAssistanceCost;
    
    // Scenario 4: Solo Ricambi
    const partsOnlyCost = printerCost + accessoryCost + totalParts;
    const partsOnlyMargin = capitaleNetto - partsOnlyCost;

    return [
      {
        name: selectedContractLabel,
        revenue: capitaleNetto,
        cost: serviceScenarioCost,
        margin: serviceMargin,
        marginPercent: capitaleNetto > 0 ? (serviceMargin / capitaleNetto) * 100 : 0,
        risk: "low",
        recommended: true,
      },
      {
        name: "Full Service (Tutto Incluso)",
        revenue: capitaleNetto,
        cost: fullServiceCost,
        margin: fullServiceMargin,
        marginPercent: capitaleNetto > 0 ? (fullServiceMargin / capitaleNetto) * 100 : 0,
        risk: "medium",
        recommended: false,
      },
      {
        name: "Assistenza + Ricambi",
        revenue: capitaleNetto,
        cost: partsAssistanceCost,
        margin: partsAssistanceMargin,
        marginPercent: capitaleNetto > 0 ? (partsAssistanceMargin / capitaleNetto) * 100 : 0,
        risk: "medium",
        recommended: false,
      },
      {
        name: "Solo Ricambi",
        revenue: capitaleNetto,
        cost: partsOnlyCost,
        margin: partsOnlyMargin,
        marginPercent: capitaleNetto > 0 ? (partsOnlyMargin / capitaleNetto) * 100 : 0,
        risk: "high",
        recommended: false,
      },
    ];
  }, [
    isBrotherOrToshiba, selectedContractLabel, capitaleNetto, brotherToshibaTotalCost, brotherToshibaMargin, brotherToshibaMarginPercent,
    printerCost, accessoryCost, technicianHourlyCost, assistanceHoursPerYear, 
    tonerMonoCost, tonerColorCost, partsCostPerYear, insurancePerYear,
    totalServiceCost, totalYears, adjustedCopiesMono, adjustedCopiesColor, totalShippingCost
  ]);

  const bestScenario = scenarios.reduce((best, current) => 
    current.margin > best.margin ? current : best
  , scenarios[0]);

  // Notify parent of calculated results
  useEffect(() => {
    if (onResultsCalculated && scenarios.length > 0) {
      onResultsCalculated({
        totalServiceCost: scenarios[0].cost,
        capitaleNetto,
        margin: scenarios[0].margin,
        marginPercent: scenarios[0].marginPercent,
        scenarios,
      });
    }
  }, [scenarios, capitaleNetto, onResultsCalculated]);

  // Auto-save settings when values change
  const handleCostChange = (field: keyof CalculatorCostSettings, value: number) => {
    switch (field) {
      case 'printerCost':
        setPrinterCost(value);
        break;
      case 'assistanceHoursPerYear':
        setAssistanceHoursPerYear(value);
        break;
      case 'tonerMonoCost':
        setTonerMonoCost(value);
        break;
      case 'tonerColorCost':
        setTonerColorCost(value);
        break;
      case 'partsCostPerYear':
        setPartsCostPerYear(value);
        break;
      case 'insurancePerYear':
        setInsurancePerYear(value);
        break;
    }
    saveCostSettings({ [field]: value });
  };

  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold">Riepilogo Calcolo</h2>
        <p className="text-muted-foreground">
          {input.clientName || "Cliente"} • {model.model.split(" / ")[0]}
        </p>
        <div className="flex items-center justify-center gap-2 flex-wrap">
          <Badge variant="outline" className="capitalize">{brand}</Badge>
          <Badge variant="default" className="text-base px-3 py-1">
            €{input.fee.toFixed(2)}/{input.billingType === "mensile" ? "mese" : "trim"}
          </Badge>
        </div>
      </div>

      <div className="space-y-6">
        {/* BROTHER/TOSHIBA: Single Result Card */}
        {isBrotherOrToshiba && (
          <Card className={cn(
            "border-2",
            brotherToshibaMargin > 0 ? "border-green-500 bg-green-500/5" : "border-red-500 bg-red-500/5"
          )}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {brotherToshibaMargin > 0 ? (
                  <CheckCircle className="h-5 w-5 text-green-600" />
                ) : (
                  <AlertTriangle className="h-5 w-5 text-red-600" />
                )}
                {isCommerciale && !isAdmin ? "Riepilogo Contratto" : `Riepilogo Costi ${isBrother ? "Brother" : "Toshiba"}`}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Cost Breakdown - Only visible to admin */}
              {isAdmin && (
                <>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Stampante</span>
                      <span className="font-medium">€{printerCost.toFixed(0)}</span>
                    </div>
                    {accessoryCost > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Accessori</span>
                        <span className="font-medium">€{accessoryCost.toFixed(0)}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Toner/Inchiostri ({input.coveragePercent}% copertura)</span>
                      <span className="font-medium">€{totalTonerCost.toFixed(0)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Tecnico ({assistanceHoursPerYear}h/anno × {totalYears} anni)</span>
                      <span className="font-medium">€{totalTechnicianCost.toFixed(0)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Spedizioni ({input.shippingMethod === "courier" ? "Corriere" : "Tecnico"})</span>
                      <span className="font-medium">€{totalShippingCost.toFixed(0)}</span>
                    </div>
                    {isToshiba && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Ricambi (no garanzia)</span>
                        <span className="font-medium text-orange-600">€{partsCost.toFixed(0)}</span>
                      </div>
                    )}
                    {isBrother && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Ricambi</span>
                        <span className="font-medium text-green-600">€0 (garanzia 5 anni)</span>
                      </div>
                    )}
                  </div>

                  <Separator />

                  <div className="grid grid-cols-2 gap-4">
                    <div className="flex justify-between py-2">
                      <span className="font-semibold">Totale Costi</span>
                      <span className="font-bold text-red-600">-€{brotherToshibaTotalCost.toFixed(0)}</span>
                    </div>
                    <div className="flex justify-between py-2">
                      <span className="font-semibold">Capitale Netto DLL</span>
                      <span className="font-bold text-green-600">+€{capitaleNetto.toFixed(0)}</span>
                    </div>
                  </div>

                  <Separator />

                  <div className="flex justify-between py-2 text-lg">
                    <span className="font-bold">Margine</span>
                    <span className={cn(
                      "font-bold text-xl",
                      brotherToshibaMargin > 0 ? "text-green-600" : "text-red-600"
                    )}>
                      {brotherToshibaMargin > 0 ? "+" : ""}€{brotherToshibaMargin.toFixed(0)}
                      <span className="text-sm font-normal ml-2">
                        ({brotherToshibaMarginPercent.toFixed(1)}%)
                      </span>
                    </span>
                  </div>
                </>
              )}

              {/* Commission for commerciale users */}
              {isCommerciale && commissionPercentage > 0 && (
                <>
                  {isAdmin && <Separator />}
                  <div className="flex justify-between py-2 text-lg bg-primary/5 rounded-lg px-3">
                    <span className="font-bold flex items-center gap-2">
                      <Coins className="h-5 w-5 text-primary" />
                      Provvigione ({commissionPercentage}%)
                    </span>
                    <span className="font-bold text-xl text-primary">
                      €{commissionAmount.toFixed(0)}
                    </span>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        )}

        {/* EPSON: Comparison Cards */}
        {!isBrotherOrToshiba && (
          <div>
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Confronto Scenari
            </h3>
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
              {scenarios.map((scenario, idx) => (
                <Card 
                  key={idx}
                  className={cn(
                    "border-2 transition-all",
                    scenario.recommended 
                      ? "border-primary bg-primary/5" 
                      : scenario.margin === bestScenario.margin 
                        ? "border-green-500 bg-green-500/5"
                        : "border-border"
                  )}
                >
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base">{scenario.name}</CardTitle>
                      <div className="flex gap-1">
                        {scenario.recommended && (
                          <Badge variant="default" className="text-xs">Consigliato</Badge>
                        )}
                        {scenario.margin === bestScenario.margin && (
                          <Badge variant="outline" className="text-xs bg-green-100 text-green-700 border-green-300">
                            Migliore
                          </Badge>
                        )}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Costo totale</span>
                      <span className="font-medium text-red-600">€{scenario.cost.toFixed(0)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Capitale DLL</span>
                      <span className="font-medium text-green-600">€{scenario.revenue.toFixed(0)}</span>
                    </div>
                    <Separator />
                    <div className="flex justify-between items-center">
                      <span className="font-semibold">Margine</span>
                      <span className={cn(
                        "text-xl font-bold",
                        scenario.margin > 0 ? "text-green-600" : "text-red-600"
                      )}>
                        {scenario.margin > 0 ? "+" : ""}€{scenario.margin.toFixed(0)}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>Rischio</span>
                      <Badge variant={
                        scenario.risk === "low" ? "default" : 
                        scenario.risk === "medium" ? "secondary" : "destructive"
                      } className="text-xs">
                        {scenario.risk === "low" ? "Basso" : scenario.risk === "medium" ? "Medio" : "Alto"}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* Target Margin Calculator - Admin only */}
        {isAdmin && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Target className="h-5 w-5" />
                Calcolo Margine Target
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label className="text-xs">Canone Breakeven (0% margine)</Label>
                  <div className="h-9 flex items-center px-3 bg-muted rounded-md font-mono">
                    €{breakevenFee.toFixed(2)}/{input.billingType === "mensile" ? "mese" : "trim"}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label className="text-xs">Margine Target (%)</Label>
                  <Input 
                    type="number" 
                    step="1"
                    min="0"
                    max="99"
                    placeholder="es. 20"
                    value={targetMarginPercent ?? ""}
                    onChange={(e) => setTargetMarginPercent(e.target.value ? Number(e.target.value) : null)}
                    className="h-9"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs">Canone per Margine Target</Label>
                  <div className={cn(
                    "h-9 flex items-center px-3 rounded-md font-mono font-bold",
                    targetMarginFee ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                  )}>
                    {targetMarginFee ? `€${targetMarginFee.toFixed(2)}/${input.billingType === "mensile" ? "mese" : "trim"}` : "—"}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Cost Parameters - Admin only */}
        {isAdmin && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Wrench className="h-5 w-5" />
              Parametri di Costo
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="space-y-2">
                <Label className="text-xs">Costo Stampante €</Label>
                <Input 
                  type="number" 
                  value={printerCost} 
                  onChange={(e) => handleCostChange('printerCost', Number(e.target.value))}
                  className="h-9"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Ore/anno Assistenza</Label>
                <Input 
                  type="number" 
                  value={assistanceHoursPerYear} 
                  onChange={(e) => handleCostChange('assistanceHoursPerYear', Number(e.target.value))}
                  className="h-9"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">CPP Toner Mono € (base 5%)</Label>
                <Input 
                  type="number" 
                  step="0.001"
                  value={tonerMonoCost} 
                  onChange={(e) => handleCostChange('tonerMonoCost', Number(e.target.value))}
                  className="h-9"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">CPP Toner Colore € (base 5%)</Label>
                <Input 
                  type="number" 
                  step="0.001"
                  value={tonerColorCost} 
                  onChange={(e) => handleCostChange('tonerColorCost', Number(e.target.value))}
                  className="h-9"
                />
              </div>
              {isEpson && (
                <>
                  <div className="space-y-2">
                    <Label className="text-xs">Ricambi/anno €</Label>
                    <Input 
                      type="number" 
                      value={partsCostPerYear} 
                      onChange={(e) => handleCostChange('partsCostPerYear', Number(e.target.value))}
                      className="h-9"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs">Assicurazione/anno €</Label>
                    <Input 
                      type="number" 
                      value={insurancePerYear} 
                      onChange={(e) => handleCostChange('insurancePerYear', Number(e.target.value))}
                      className="h-9"
                    />
                  </div>
                </>
              )}
            </div>
            {isBrotherOrToshiba && (
              <div className="mt-4 p-3 bg-muted rounded-lg">
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
                  <div>
                    <span className="text-muted-foreground">Costo orario tecnico:</span>
                    <span className="font-medium ml-2">€{technicianHourlyCost.toFixed(2)}/h</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">RAL tecnico:</span>
                    <span className="font-medium ml-2">€{costSettings.technicianRAL.toLocaleString()}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Copertura applicata:</span>
                    <span className="font-medium ml-2">{input.coveragePercent}% (×{coverageMultiplier})</span>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
        )}

        {/* Details Grid */}
        <div className="grid md:grid-cols-2 gap-4">
          {/* Contract Details */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Dettagli Contratto
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Tipo</span>
                <Badge>{selectedContractLabel}</Badge>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Modello</span>
                <span className="font-medium">{model.model.split(" / ")[0]}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Durata</span>
                <span className="font-medium">{input.durationMonths} mesi ({totalYears} anni)</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Fatturazione</span>
                <span className="font-medium capitalize">{input.billingType}</span>
              </div>
              {isBrotherOrToshiba && (
                <>
                  <Separator />
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Copertura pagina</span>
                    <Badge variant="secondary">{input.coveragePercent}%</Badge>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Spedizione toner</span>
                    <Badge variant="outline">
                      {input.shippingMethod === "courier" ? "📦 Corriere" : "🔧 Tecnico"}
                    </Badge>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Financing Details */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Euro className="h-5 w-5" />
                Finanziamento DLL
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Canone + IVA</span>
                <span className="font-medium">€{input.fee}/{input.billingType === "mensile" ? "mese" : "trim"}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Coefficiente</span>
                <span className="font-medium">{dllCalculation?.coefficient.toFixed(3)}%</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Valore finanziato</span>
                <span className="font-medium">€{dllCalculation?.financedValue.toFixed(0)}</span>
              </div>
              <Separator />
              <div className="flex justify-between text-sm font-semibold">
                <span>Capitale netto (-€60)</span>
                <span className="text-primary">€{capitaleNetto.toFixed(0)}</span>
              </div>
            </CardContent>
          </Card>

          {/* Volume Details */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Printer className="h-5 w-5" />
                Volumi Stimati
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Copie mono/mese</span>
                <span className="font-medium">{input.monthlyMono.toLocaleString()}</span>
              </div>
              {input.monthlyColor > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Copie colore/mese</span>
                  <span className="font-medium">{input.monthlyColor.toLocaleString()}</span>
                </div>
              )}
              <Separator />
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Totale mono ({totalMonths} mesi)</span>
                <span className="font-medium">{totalCopiesMono.toLocaleString()}</span>
              </div>
              {totalCopiesColor > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Totale colore ({totalMonths} mesi)</span>
                  <span className="font-medium">{totalCopiesColor.toLocaleString()}</span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Toner Cost Details for Brother/Toshiba */}
          {isBrotherOrToshiba && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <Truck className="h-5 w-5" />
                  Dettaglio Consumabili
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">CPP Mono effettivo</span>
                  <span className="font-medium">€{effectiveTonerMonoCost.toFixed(4)}</span>
                </div>
                {model.category === "color" && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">CPP Colore effettivo</span>
                    <span className="font-medium">€{effectiveTonerColorCost.toFixed(4)}</span>
                  </div>
                )}
                {starterMonoYield > 0 && (
                  <div className="flex justify-between text-sm text-green-600">
                    <span>Kit starter incluso</span>
                    <span>-{starterMonoYield.toLocaleString()} copie</span>
                  </div>
                )}
                <Separator />
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Spedizioni/anno</span>
                  <span className="font-medium">{costSettings.shippingsPerYear}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Costo/spedizione</span>
                  <span className="font-medium">€{shippingCostPerShipment}</span>
                </div>
                <div className="flex justify-between text-sm font-semibold">
                  <span>Totale spedizioni</span>
                  <span>€{totalShippingCost.toFixed(0)}</span>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Accessori selezionati */}
          {selectedAccessories.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <Package className="h-5 w-5" />
                  Accessori
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {selectedAccessories.map((sa, idx) => (
                  <div key={idx} className="flex justify-between text-sm">
                    <span className="text-muted-foreground">
                      {sa.accessory.description} x{sa.quantity}
                    </span>
                    <span className="font-medium">€{(sa.accessory.purchasePrice * sa.quantity).toFixed(0)}</span>
                  </div>
                ))}
                <Separator />
                <div className="flex justify-between text-sm font-semibold">
                  <span>Totale accessori</span>
                  <span className="text-primary">€{accessoryCost.toFixed(0)}</span>
                </div>
              </CardContent>
            </Card>
          )}

          {isEpson && (
            <>
              {/* EPP Cost Details */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Shield className="h-5 w-5" />
                    Costi servizio EPP
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {eppCost && (
                    <>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">CPP Mono</span>
                        <span className="font-medium">€{eppCost.costMono.toFixed(4)}</span>
                      </div>
                      {eppCost.costColor > 0 && (
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">CPP Colore</span>
                          <span className="font-medium">€{eppCost.costColor.toFixed(4)}</span>
                        </div>
                      )}
                      {eppCost.monthlyFee > 0 && (
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">Fee mensile fissa</span>
                          <span className="font-medium">€{eppCost.monthlyFee.toFixed(2)}</span>
                        </div>
                      )}
                      {extensionFee > 0 && (
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">Fee estensione garanzia ({input.durationMonths - 60} mesi)</span>
                          <span className="font-medium text-orange-600">€{extensionFee.toFixed(0)}</span>
                        </div>
                      )}
                      <Separator />
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Costo servizio/mese</span>
                        <span className="font-medium">€{monthlyServiceCost.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-sm font-semibold">
                        <span>Costo servizio totale ({totalMonths} mesi)</span>
                        <span className="text-orange-600">€{totalServiceCost.toFixed(0)}</span>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </div>

        {/* Notes */}
        {isBrother && (
          <Alert>
            <Info className="h-4 w-4" />
            <AlertDescription>
              Le stampanti Brother hanno <strong>garanzia 5 anni</strong> inclusa - i ricambi sono già coperti.
            </AlertDescription>
          </Alert>
        )}

        {isToshiba && (
          <>
            {toshibaPartsCost.hasKits ? (
              <Alert>
                <Package className="h-4 w-4" />
                <AlertDescription className="space-y-2">
                  <div>
                    <strong>Dettaglio Ricambi Toshiba - {printer?.model}</strong> (basato su {(totalCopiesMono + totalCopiesColor).toLocaleString()} copie totali)
                  </div>
                  <div className="grid gap-1 text-xs font-mono mt-2">
                    {toshibaPartsCost.breakdown.map((item, idx) => (
                      <div key={idx} className="flex justify-between items-center">
                        <span className={item.replacements === 0 ? "text-muted-foreground" : ""}>
                          {item.kitCode} ({item.category}) - resa {item.yield.toLocaleString()} pag
                        </span>
                        <span className={item.replacements === 0 ? "text-muted-foreground" : "font-semibold"}>
                          {item.replacements}x €{item.price.toFixed(0)} = €{item.cost.toFixed(0)}
                          {item.replacements === 0 && " ⚪"}
                        </span>
                      </div>
                    ))}
                    <Separator className="my-1" />
                    <div className="flex justify-between font-bold">
                      <span>TOTALE RICAMBI</span>
                      <span>€{toshibaPartsCost.totalCost.toFixed(0)}</span>
                    </div>
                  </div>
                </AlertDescription>
              </Alert>
            ) : (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  <strong>Attenzione:</strong> Nessun PM-KIT associato a <strong>{printer?.model}</strong>. 
                  Il calcolo usa i valori di default (€{costSettings.toshibaPartsMonoCost}/pag mono, €{costSettings.toshibaPartsColorCost}/pag colore).
                  <br />
                  <span className="text-xs">Vai in Impostazioni → Gestione PM-KIT Toshiba per configurare i kit e ottenere costi accurati.</span>
                </AlertDescription>
              </Alert>
            )}

            {/* Parts Replacement Chart - only show if there are kits */}
            {toshibaPartsCost.hasKits && (
              <PartsReplacementChart
                breakdown={toshibaPartsCost.breakdown}
                totalCopiesMono={totalCopiesMono}
                totalCopiesColor={totalCopiesColor}
                durationMonths={input.durationMonths}
              />
            )}
          </>
        )}

        {isEpson && (
          <Alert>
            <Info className="h-4 w-4" />
            <AlertDescription>
              Il contratto EPP Epson include già toner e consumabili nel costo per pagina.
              Gli scenari alternativi mostrano i costi se si acquistasse il toner separatamente.
            </AlertDescription>
          </Alert>
        )}

        {/* Epson Margin Summary */}
        {isEpson && (
          <Card className={cn(
            "border-2",
            scenarios[0].margin > 0 ? "border-green-500 bg-green-500/5" : "border-red-500 bg-red-500/5"
          )}>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                {scenarios[0].margin > 0 ? (
                  <CheckCircle className="h-5 w-5 text-green-600" />
                ) : (
                  <AlertTriangle className="h-5 w-5 text-red-600" />
                )}
                Calcolo Margine (Epson EPP)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="flex justify-between py-2">
                  <span className="text-muted-foreground">Capitale netto DLL</span>
                  <span className="font-medium text-green-600">+€{capitaleNetto.toFixed(0)}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-muted-foreground">Costi servizio ({input.durationMonths} mesi)</span>
                  <span className="font-medium text-red-600">-€{totalServiceCost.toFixed(0)}</span>
                </div>
                <Separator />
                <div className="flex justify-between py-2 text-lg font-bold">
                  <span>Margine</span>
                  <span className={scenarios[0].margin > 0 ? "text-green-600" : "text-red-600"}>
                    {scenarios[0].margin > 0 ? "+" : ""}€{scenarios[0].margin.toFixed(0)}
                    <span className="text-sm font-normal ml-2">
                      ({scenarios[0].marginPercent.toFixed(1)}%)
                    </span>
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Actions */}
        <div className="flex gap-4 justify-center pt-4">
          <Button variant="outline" onClick={onSave} className="gap-2">
            <Save className="h-4 w-4" />
            Salva Simulazione
          </Button>
          <Button onClick={onExportPDF} className="gap-2">
            <Download className="h-4 w-4" />
            Esporta PDF
          </Button>
        </div>
      </div>
    </div>
  );
}
