import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Check, Shield, Wrench, AlertTriangle, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { PrinterModel, PrinterContractType } from "../types/printers";
import { EPPContractType } from "../types/epp";

export type UnifiedContractType = EPPContractType | "parts_only" | "parts_assistance";

interface ContractTypeSelectorProps {
  printer: PrinterModel;
  selectedType: UnifiedContractType;
  monthlyMono: number;
  monthlyColor: number;
  durationMonths: number;
  onSelect: (type: UnifiedContractType) => void;
}

interface ContractOption {
  id: UnifiedContractType;
  name: string;
  description: string;
  icon: React.ReactNode;
  available: boolean;
  highlight?: boolean;
  costs?: {
    mono?: number;
    color?: number;
    monthlyFee?: number;
    annualCost?: number;
  };
}

export function ContractTypeSelector2({ 
  printer, 
  selectedType, 
  monthlyMono,
  monthlyColor,
  durationMonths,
  onSelect 
}: ContractTypeSelectorProps) {
  const isEpson = printer.brand === "epson";
  
  // Build available options based on printer capabilities
  const options: ContractOption[] = [];

  // EPP options for Epson
  if (isEpson && printer.hasEPP && printer.epp) {
    if (printer.epp.standard) {
      options.push({
        id: "standard",
        name: "EPP Standard",
        description: "Solo costo copia, nessun canone fisso",
        icon: <Shield className="h-5 w-5" />,
        available: true,
        highlight: true,
        costs: {
          mono: printer.epp.standard.costMono,
          color: printer.epp.standard.costColor
        }
      });
    }
    if (printer.epp.standardFixed) {
      options.push({
        id: "standard_fixed",
        name: "EPP Standard + Fisso",
        description: "Costo copia ridotto + canone mensile",
        icon: <Shield className="h-5 w-5" />,
        available: true,
        costs: {
          mono: printer.epp.standardFixed.costMono,
          color: printer.epp.standardFixed.costColor,
          monthlyFee: printer.epp.standardFixed.monthlyFee
        }
      });
    }
    if (printer.epp.flex) {
      options.push({
        id: "flex",
        name: "EPP Flex",
        description: "Flessibilità sui volumi, costo copia variabile",
        icon: <Shield className="h-5 w-5" />,
        available: true,
        costs: {
          mono: printer.epp.flex.costMono,
          color: printer.epp.flex.costColor
        }
      });
    }
    if (printer.epp.flexFixed) {
      options.push({
        id: "flex_fixed",
        name: "EPP Flex + Fisso",
        description: "Flessibilità + canone mensile",
        icon: <Shield className="h-5 w-5" />,
        available: true,
        costs: {
          mono: printer.epp.flexFixed.costMono,
          color: printer.epp.flexFixed.costColor,
          monthlyFee: printer.epp.flexFixed.monthlyFee
        }
      });
    }
  }

  // Parts & Assistance options for non-EPP printers
  // Prefer catalog annualCost; otherwise estimate; never allow 0 (old saved catalogs may have missing values)
  const estimatedPartsCost =
    printer.parts?.annualCost ??
    (printer.purchasePrice && printer.purchasePrice > 0
      ? Math.round(printer.purchasePrice * 0.08)
      : 150);
  if (printer.hasParts) {
    options.push({
      id: "parts_only",
      name: "Solo Parti",
      description: "Copertura parti di ricambio, no interventi",
      icon: <Wrench className="h-5 w-5" />,
      available: true,
      costs: {
        annualCost: estimatedPartsCost
      }
    });
  }

  if (printer.hasPartsAssistance) {
    options.push({
      id: "parts_assistance",
      name: "Parti + Assistenza",
      description: "Copertura completa: parti e interventi tecnici",
      icon: <Wrench className="h-5 w-5" />,
      available: true,
      highlight: !isEpson,
      costs: {
        annualCost: Math.round(estimatedPartsCost * 1.5)
      }
    });
  }

  const formatCurrency = (value: number) => 
    new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(value);

  const calculateMonthlyCost = (option: ContractOption): number | null => {
    if (!option.costs) return null;

    const hardwareMonthly = durationMonths > 0 ? printer.purchasePrice / durationMonths : 0;

    if (option.costs.annualCost !== undefined) {
      return option.costs.annualCost / 12 + hardwareMonthly;
    }

    if (option.costs.mono !== undefined) {
      let total = monthlyMono * option.costs.mono;
      if (option.costs.color && printer.category === "color") {
        total += monthlyColor * option.costs.color;
      }
      if (option.costs.monthlyFee) {
        total += option.costs.monthlyFee;
      }
      return total + hardwareMonthly;
    }

    return null;
  };

  return (
    <div className="space-y-4">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold">Tipo di Contratto</h2>
        <p className="text-muted-foreground">
          Seleziona il tipo di contratto per {printer.model}
        </p>
      </div>

      {!isEpson && (
        <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 flex items-center gap-2 max-w-2xl mx-auto">
          <Info className="h-4 w-4 text-blue-600 flex-shrink-0" />
          <span className="text-sm text-blue-700 dark:text-blue-400">
            {printer.brand.charAt(0).toUpperCase() + printer.brand.slice(1)}: disponibili contratti Parti e Assistenza.
          </span>
        </div>
      )}

      <RadioGroup 
        value={selectedType} 
        onValueChange={(v) => onSelect(v as UnifiedContractType)}
        className="grid gap-4 max-w-2xl mx-auto"
      >
        {options.map(option => {
          const monthlyCost = calculateMonthlyCost(option);
          
          return (
            <Label
              key={option.id}
              htmlFor={option.id}
              className="cursor-pointer"
            >
              <Card className={cn(
                "transition-all",
                selectedType === option.id && "ring-2 ring-primary bg-primary/5",
                option.highlight && "border-primary/50"
              )}>
                <CardContent className="p-4">
                  <div className="flex items-start gap-4">
                    <RadioGroupItem value={option.id} id={option.id} className="mt-1" />
                    <div className={cn(
                      "w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0",
                      selectedType === option.id ? "bg-primary text-primary-foreground" : "bg-muted"
                    )}>
                      {option.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold">{option.name}</h3>
                        {option.highlight && (
                          <Badge variant="default" className="text-[10px]">Consigliato</Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">{option.description}</p>
                      
                      {/* Cost details */}
                      {option.costs && (
                        <div className="mt-2 flex flex-wrap gap-2 text-xs">
                          {option.costs.mono !== undefined && (
                            <Badge variant="outline">
                              Mono: €{option.costs.mono.toFixed(4)}/pag
                            </Badge>
                          )}
                          {option.costs.color !== undefined && (
                            <Badge variant="outline">
                              Colore: €{option.costs.color.toFixed(4)}/pag
                            </Badge>
                          )}
                          {option.costs.monthlyFee !== undefined && (
                            <Badge variant="outline">
                              Fisso: {formatCurrency(option.costs.monthlyFee)}/mese
                            </Badge>
                          )}
                          {option.costs.annualCost !== undefined && (
                            <Badge variant="outline">
                              Annuo: {formatCurrency(option.costs.annualCost)}
                            </Badge>
                          )}
                        </div>
                      )}
                    </div>
                    
                    {/* Estimated monthly cost */}
                    {monthlyCost !== null && (
                      <div className="text-right">
                        <p className="text-lg font-bold">{formatCurrency(monthlyCost)}</p>
                        <p className="text-xs text-muted-foreground">/mese stim.</p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </Label>
          );
        })}
      </RadioGroup>

      {options.length === 0 && (
        <div className="text-center py-8 text-muted-foreground">
          <AlertTriangle className="h-12 w-12 mx-auto mb-4 opacity-50" />
          <p>Nessun tipo di contratto disponibile per questo modello</p>
        </div>
      )}
    </div>
  );
}
