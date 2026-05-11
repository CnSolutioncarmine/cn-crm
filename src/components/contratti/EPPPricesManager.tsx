import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { 
  Percent, 
  Info, 
  Save, 
  RotateCcw,
  Calculator,
  Shield,
  Zap
} from "lucide-react";
import { toast } from "sonner";
import { 
  EPP_MODELS, 
  EPPModel, 
  EPPContractType, 
  getEPPContractInfo,
  calculateEPPMonthlyCost,
  compareEPPContracts
} from "./types/epp";
import { useIsMobile } from "@/hooks/use-mobile";

const STORAGE_KEY = "epp_prices_fy25";

interface EPPPricesManagerProps {
  onSelectModel?: (model: EPPModel) => void;
}

export function EPPPricesManager({ onSelectModel }: EPPPricesManagerProps) {
  const isMobile = useIsMobile();
  const [models, setModels] = useState<EPPModel[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return [...EPP_MODELS];
      }
    }
    return [...EPP_MODELS];
  });
  
  const [selectedContractType, setSelectedContractType] = useState<EPPContractType>("standard");
  const [simulatorModel, setSimulatorModel] = useState<string>(models[0]?.id || "");
  const [volumeMono, setVolumeMono] = useState(2000);
  const [volumeColor, setVolumeColor] = useState(1500);

  const handleSave = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(models));
    toast.success("Prezzi EPP salvati");
  };

  const handleReset = () => {
    localStorage.removeItem(STORAGE_KEY);
    setModels([...EPP_MODELS]);
    toast.success("Prezzi EPP ripristinati ai valori FY25");
  };

  const handlePriceChange = (
    modelId: string,
    contractType: EPPContractType,
    field: "costMono" | "costColor" | "monthlyFee",
    value: number
  ) => {
    setModels(prev => prev.map(m => {
      if (m.id !== modelId) return m;
      
      const updated = { ...m };
      const pricing = updated[contractType === "standard" ? "standard" : 
                              contractType === "standard_fixed" ? "standardFixed" :
                              contractType === "flex" ? "flex" : "flexFixed"];
      
      if (pricing) {
        if (field === "monthlyFee" && "monthlyFee" in pricing) {
          (pricing as any).monthlyFee = value;
        } else if (field === "costMono") {
          pricing.costMono = value;
        } else if (field === "costColor" && pricing.costColor !== undefined) {
          pricing.costColor = value;
        }
      }
      
      return updated;
    }));
  };

  const contractInfo = getEPPContractInfo(selectedContractType);
  const selectedModel = models.find(m => m.id === simulatorModel);
  const comparisonResults = selectedModel ? compareEPPContracts(selectedModel, volumeMono, volumeColor) : [];

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Percent className="h-5 w-5" />
              Listino EPP FY25
            </CardTitle>
            <CardDescription>
              Costi per pagina e fee mensili per tutti i tipi di contratto EPP
            </CardDescription>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button variant="outline" size="sm" onClick={handleReset}>
              <RotateCcw className="h-4 w-4 mr-1" />
              Ripristina FY25
            </Button>
            <Button size="sm" onClick={handleSave}>
              <Save className="h-4 w-4 mr-1" />
              Salva
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Tabs per tipo contratto */}
        <Tabs value={selectedContractType} onValueChange={(v) => setSelectedContractType(v as EPPContractType)}>
          <TabsList className="grid grid-cols-2 md:grid-cols-4 w-full">
            <TabsTrigger value="standard" className="text-xs md:text-sm">
              <Shield className="h-3 w-3 mr-1 hidden md:inline" />
              Standard
            </TabsTrigger>
            <TabsTrigger value="standard_fixed" className="text-xs md:text-sm">
              <Shield className="h-3 w-3 mr-1 hidden md:inline" />
              Standard Fixed
            </TabsTrigger>
            <TabsTrigger value="flex" className="text-xs md:text-sm">
              <Zap className="h-3 w-3 mr-1 hidden md:inline" />
              Flex
            </TabsTrigger>
            <TabsTrigger value="flex_fixed" className="text-xs md:text-sm">
              <Zap className="h-3 w-3 mr-1 hidden md:inline" />
              Flex Fixed
            </TabsTrigger>
          </TabsList>

          {/* Info contratto selezionato */}
          <div className="mt-4 p-3 rounded-lg bg-muted/50">
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="font-semibold">{contractInfo.name}</h3>
              <Badge variant={contractInfo.hasWarranty ? "default" : "secondary"}>
                {contractInfo.hasWarranty ? "Con Garanzia" : "Solo Consumabile"}
              </Badge>
              {contractInfo.hasMonthlyFee && (
                <Badge variant="outline" className="border-blue-500 text-blue-600">
                  + Fee Mensile
                </Badge>
              )}
            </div>
            <p className="text-sm text-muted-foreground mt-1">{contractInfo.description}</p>
            <p className="text-xs text-muted-foreground mt-1">
              Durate disponibili: {contractInfo.durations.map(d => `${d/12} anni`).join(", ")}
            </p>
          </div>

          {/* Tabella prezzi per ogni tipo */}
          {(["standard", "standard_fixed", "flex", "flex_fixed"] as EPPContractType[]).map(type => (
            <TabsContent key={type} value={type} className="mt-4">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="min-w-[180px]">Modello</TableHead>
                      <TableHead className="text-right">CPP Mono (€)</TableHead>
                      <TableHead className="text-right">CPP Colore (€)</TableHead>
                      {getEPPContractInfo(type).hasMonthlyFee && (
                        <TableHead className="text-right">Fee Mensile (€)</TableHead>
                      )}
                      <TableHead className="text-center">Tipo</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {models.map(model => {
                      const pricing = type === "standard" ? model.standard :
                                     type === "standard_fixed" ? model.standardFixed :
                                     type === "flex" ? model.flex : model.flexFixed;
                      
                      if (!pricing) {
                        return (
                          <TableRow key={model.id} className="opacity-50">
                            <TableCell className="font-medium">{model.model}</TableCell>
                            <TableCell colSpan={getEPPContractInfo(type).hasMonthlyFee ? 4 : 3} className="text-center text-muted-foreground">
                              Non disponibile per questo tipo di contratto
                            </TableCell>
                          </TableRow>
                        );
                      }

                      return (
                        <TableRow key={model.id}>
                          <TableCell className="font-medium">
                            <div className="flex flex-col">
                              <span>{model.model}</span>
                              {model.serviceExtensionFee && (
                                <span className="text-xs text-muted-foreground">
                                  Ext. 5+ anni: €{model.serviceExtensionFee}/mese
                                </span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            <Input
                              type="number"
                              step="0.0001"
                              min="0"
                              value={pricing.costMono}
                              onChange={(e) => handlePriceChange(model.id, type, "costMono", parseFloat(e.target.value) || 0)}
                              className="w-24 text-right ml-auto"
                            />
                          </TableCell>
                          <TableCell className="text-right">
                            {pricing.costColor !== undefined ? (
                              <Input
                                type="number"
                                step="0.0001"
                                min="0"
                                value={pricing.costColor}
                                onChange={(e) => handlePriceChange(model.id, type, "costColor", parseFloat(e.target.value) || 0)}
                                className="w-24 text-right ml-auto"
                              />
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </TableCell>
                          {getEPPContractInfo(type).hasMonthlyFee && 'monthlyFee' in pricing && (
                            <TableCell className="text-right">
                              <Input
                                type="number"
                                step="1"
                                min="0"
                                value={(pricing as any).monthlyFee}
                                onChange={(e) => handlePriceChange(model.id, type, "monthlyFee", parseFloat(e.target.value) || 0)}
                                className="w-20 text-right ml-auto"
                              />
                            </TableCell>
                          )}
                          <TableCell className="text-center">
                            <Badge variant={model.category === "mono" ? "secondary" : "default"}>
                              {model.category === "mono" ? "Mono" : "Colore"}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>
          ))}
        </Tabs>

        {/* Simulatore rapido */}
        <Card className="border-dashed">
          <CardHeader className="py-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Calculator className="h-4 w-4" />
              Simulatore Rapido Costo Mensile
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label className="text-xs">Modello</Label>
                <Select value={simulatorModel} onValueChange={setSimulatorModel}>
                  <SelectTrigger>
                    <SelectValue placeholder="Seleziona modello" />
                  </SelectTrigger>
                  <SelectContent>
                    {models.map(m => (
                      <SelectItem key={m.id} value={m.id}>{m.model}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Volume Mono (pagine/mese)</Label>
                <Input
                  type="number"
                  value={volumeMono}
                  onChange={(e) => setVolumeMono(parseInt(e.target.value) || 0)}
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Volume Colore (pagine/mese)</Label>
                <Input
                  type="number"
                  value={volumeColor}
                  onChange={(e) => setVolumeColor(parseInt(e.target.value) || 0)}
                  disabled={selectedModel?.category === "mono"}
                />
              </div>
            </div>

            {/* Risultati confronto */}
            {comparisonResults.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
                {comparisonResults.map(({ type, cost }) => {
                  const info = getEPPContractInfo(type);
                  const isBest = cost && comparisonResults.every(r => !r.cost || r.cost.total >= cost.total);
                  
                  return (
                    <Card key={type} className={`${isBest ? "border-green-500 bg-green-500/5" : ""}`}>
                      <CardContent className="p-3">
                        <div className="flex items-center justify-between mb-2">
                          <h4 className="font-medium text-sm">{info.name}</h4>
                          {isBest && <Badge className="bg-green-600 text-xs">Migliore</Badge>}
                        </div>
                        {cost ? (
                          <div className="space-y-1 text-xs">
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Costo Mono:</span>
                              <span>€{cost.costMono.toFixed(2)}</span>
                            </div>
                            {cost.costColor > 0 && (
                              <div className="flex justify-between">
                                <span className="text-muted-foreground">Costo Colore:</span>
                                <span>€{cost.costColor.toFixed(2)}</span>
                              </div>
                            )}
                            {cost.monthlyFee > 0 && (
                              <div className="flex justify-between">
                                <span className="text-muted-foreground">Fee Mensile:</span>
                                <span>€{cost.monthlyFee.toFixed(2)}</span>
                              </div>
                            )}
                            <div className="flex justify-between font-semibold border-t pt-1 mt-1">
                              <span>Totale/mese:</span>
                              <span className={isBest ? "text-green-600" : ""}>€{cost.total.toFixed(2)}</span>
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs text-muted-foreground">Non disponibile</p>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Alert>
          <Info className="h-4 w-4" />
          <AlertTitle>Informazioni EPP FY25</AlertTitle>
          <AlertDescription className="text-sm space-y-2">
            <p><strong>EPP Standard:</strong> Consumabile + Garanzia on-site. Nessuna fee mensile.</p>
            <p><strong>EPP Standard Fixed Fees:</strong> Consumabile + Garanzia + Fee mensile. CPP più bassi.</p>
            <p><strong>EPP Flex:</strong> Solo consumabile (no garanzia). Solo durata 5 anni.</p>
            <p><strong>EPP Flex Fixed Fees:</strong> Consumabile + Fee mensile (no garanzia). CPP più bassi.</p>
            <p className="text-muted-foreground mt-2">
              I contratti possono essere estesi oltre i 5 anni con fee aggiuntive per la Service Extension.
            </p>
          </AlertDescription>
        </Alert>
      </CardContent>
    </Card>
  );
}
