import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EPPModel, EPPContractType, getEPPContractInfo, calculateEPPMonthlyCost } from "../types/epp";
import { cn } from "@/lib/utils";
import { Check, Star, TrendingDown } from "lucide-react";

interface ContractTypeSelectorProps {
  model: EPPModel;
  selectedType: EPPContractType;
  monthlyMono: number;
  monthlyColor: number;
  onSelect: (type: EPPContractType) => void;
}

export function ContractTypeSelector({ 
  model, 
  selectedType, 
  monthlyMono, 
  monthlyColor,
  onSelect 
}: ContractTypeSelectorProps) {
  const contractTypes: EPPContractType[] = ["standard", "standard_fixed", "flex", "flex_fixed"];
  
  const availableContracts = contractTypes
    .map(type => {
      const cost = calculateEPPMonthlyCost(model, type, monthlyMono, monthlyColor);
      if (!cost) return null;
      const info = getEPPContractInfo(type);
      return { type, cost, info };
    })
    .filter(Boolean) as { type: EPPContractType; cost: NonNullable<ReturnType<typeof calculateEPPMonthlyCost>>; info: ReturnType<typeof getEPPContractInfo> }[];

  // Find best contract (lowest total)
  const bestContract = availableContracts.reduce((best, current) => 
    current.cost.total < best.cost.total ? current : best
  , availableContracts[0]);

  const colorMap: Record<EPPContractType, string> = {
    standard: "border-blue-500 bg-blue-500/10",
    standard_fixed: "border-green-500 bg-green-500/10",
    flex: "border-purple-500 bg-purple-500/10",
    flex_fixed: "border-orange-500 bg-orange-500/10",
  };

  const badgeColorMap: Record<EPPContractType, string> = {
    standard: "bg-blue-600",
    standard_fixed: "bg-green-600",
    flex: "bg-purple-600",
    flex_fixed: "bg-orange-600",
  };

  return (
    <div className="space-y-4">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold">Tipo di contratto EPP</h2>
        <p className="text-muted-foreground">
          Basato su {monthlyMono.toLocaleString()} copie mono
          {monthlyColor > 0 && ` + ${monthlyColor.toLocaleString()} copie colore`} al mese
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-4 max-w-3xl mx-auto">
        {availableContracts.map(({ type, cost, info }) => {
          const isSelected = selectedType === type;
          const isBest = bestContract.type === type;
          
          return (
            <Card 
              key={type}
              className={cn(
                "cursor-pointer transition-all hover:shadow-lg relative",
                isSelected && "ring-2 ring-primary",
                !isSelected && colorMap[type]
              )}
              onClick={() => onSelect(type)}
            >
              {isBest && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <Badge className="bg-green-600 gap-1">
                    <Star className="h-3 w-3" /> Consigliato
                  </Badge>
                </div>
              )}
              
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <Badge className={badgeColorMap[type]}>{info.name}</Badge>
                  {isSelected && <Check className="h-5 w-5 text-primary" />}
                </div>
                <CardDescription className="text-xs">{info.description}</CardDescription>
              </CardHeader>
              
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div className="space-y-1">
                    <p className="text-muted-foreground text-xs">CPP Mono</p>
                    <p className="font-semibold">€{cost.costMono.toFixed(4)}</p>
                  </div>
                  {model.category === "color" && (
                    <div className="space-y-1">
                      <p className="text-muted-foreground text-xs">CPP Colore</p>
                      <p className="font-semibold">€{cost.costColor.toFixed(4)}</p>
                    </div>
                  )}
                </div>
                
                {cost.monthlyFee > 0 && (
                  <div className="text-sm">
                    <p className="text-muted-foreground text-xs">Canone mensile + IVA</p>
                    <p className="font-semibold">€{cost.monthlyFee.toFixed(2)}</p>
                  </div>
                )}

                <div className="pt-2 border-t">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground text-sm">Costo mensile</span>
                    <span className="text-xl font-bold text-primary">
                      €{cost.total.toFixed(2)}
                    </span>
                  </div>
                  {isBest && bestContract.type !== type && (
                    <div className="flex items-center gap-1 text-green-600 text-xs mt-1">
                      <TrendingDown className="h-3 w-3" />
                      Risparmio €{(cost.total - bestContract.cost.total).toFixed(2)}/mese
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {availableContracts.length === 0 && (
        <div className="text-center py-8 text-muted-foreground">
          Nessun contratto disponibile per questo modello
        </div>
      )}
    </div>
  );
}
