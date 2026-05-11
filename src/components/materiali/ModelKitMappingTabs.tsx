import { useState, useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  usePMKits,
  useModelKits,
  useCreateModelKit,
  useDeleteModelKit,
  useAutoAssociateKits,
  type PMKitBrand
} from "@/hooks/usePMKits";
import { DEFAULT_TOSHIBA_PRINTERS, DEFAULT_BROTHER_PRINTERS } from "@/components/contratti/types/printers";
import { Link2, Calculator, Loader2, Check, X, Wand2, Search } from "lucide-react";

interface ModelKitMappingProps {
  brand: PMKitBrand;
}

function ModelKitMapping({ brand }: ModelKitMappingProps) {
  const { data: pmKits, isLoading: isLoadingKits } = usePMKits(brand);
  const { data: modelKits, isLoading: isLoadingMappings } = useModelKits(brand);
  const createModelKit = useCreateModelKit();
  const deleteModelKit = useDeleteModelKit();
  const autoAssociate = useAutoAssociateKits();

  const [selectedModel, setSelectedModel] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState("");
  
  // Lista modelli disponibili per brand
  const availableModels = useMemo(() => {
    switch (brand) {
      case 'Toshiba':
        return DEFAULT_TOSHIBA_PRINTERS.map(p => p.model);
      case 'Brother':
        return DEFAULT_BROTHER_PRINTERS.map(p => p.model);
      case 'Epson':
        // Per Epson, estrai modelli dai kit applicabili o usa lista vuota
        const epsonModels = new Set<string>();
        pmKits?.forEach(kit => {
          kit.applicable_models?.forEach(m => epsonModels.add(m));
        });
        return Array.from(epsonModels).sort();
      default:
        return [];
    }
  }, [brand, pmKits]);

  // Filtra modelli per ricerca
  const filteredModels = useMemo(() => {
    return availableModels.filter(m => 
      m.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [availableModels, searchTerm]);

  // Kit associati al modello selezionato
  const selectedModelKits = useMemo(() => {
    if (!selectedModel || !modelKits) return [];
    return modelKits.filter(mk => mk.printer_model === selectedModel);
  }, [selectedModel, modelKits]);

  // Calcolo CPP per il modello selezionato
  const calculateCPP = useMemo(() => {
    if (!selectedModelKits || selectedModelKits.length === 0) {
      return { cppMono: 0, cppColor: 0, breakdown: [] as any[] };
    }

    let cppMono = 0;
    let cppColor = 0;
    const breakdown: { kitCode: string; category: string; price: number; yield: number; cpp: number; isColorOnly: boolean }[] = [];

    for (const modelKit of selectedModelKits) {
      if (!modelKit.kit || !modelKit.is_required) continue;

      const kit = modelKit.kit;
      const yieldValue = modelKit.is_color_only ? (kit.yield_color || kit.yield_mono) : kit.yield_mono;
      const cpp = kit.dealer_price / yieldValue;

      breakdown.push({
        kitCode: kit.kit_code,
        category: kit.kit_category,
        price: kit.dealer_price,
        yield: yieldValue,
        cpp,
        isColorOnly: modelKit.is_color_only,
      });

      if (modelKit.is_color_only) {
        cppColor += cpp;
      } else {
        cppMono += cpp;
        cppColor += cpp;
      }
    }

    return { cppMono, cppColor, breakdown };
  }, [selectedModelKits]);

  const isKitLinked = (kitId: string) => {
    return selectedModelKits.some(mk => mk.kit_id === kitId);
  };

  const handleToggleKit = async (kitId: string) => {
    if (!selectedModel) return;

    const existingLink = selectedModelKits.find(mk => mk.kit_id === kitId);
    
    if (existingLink) {
      await deleteModelKit.mutateAsync(existingLink.id);
    } else {
      await createModelKit.mutateAsync({
        brand,
        printer_model: selectedModel,
        kit_id: kitId,
        is_required: true,
        is_color_only: false,
      });
    }
  };

  // Suggerisci kit basandosi sui modelli applicabili
  const suggestedKits = useMemo(() => {
    if (!selectedModel || !pmKits) return [];
    
    return pmKits.filter(kit => {
      if (!kit.applicable_models || kit.applicable_models.length === 0) return false;
      return kit.applicable_models.some(model => 
        selectedModel.toLowerCase().includes(model.toLowerCase().replace(/e-studio|hl-|mfc-|wf-/gi, ""))
      );
    });
  }, [selectedModel, pmKits]);

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(value);

  if (isLoadingKits || isLoadingMappings) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!pmKits || pmKits.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          <p>Configura prima i ricambi nella sezione "Ricambi {brand}"</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Link2 className="h-5 w-5" />
              Associazione Modelli {brand}
            </CardTitle>
            <CardDescription>
              Associa i ricambi ai modelli {brand} per il calcolo automatico consumo materiali
            </CardDescription>
          </div>
          {pmKits && pmKits.length > 0 && (
            <Button 
              variant="outline" 
              onClick={() => autoAssociate.mutate(pmKits)}
              disabled={autoAssociate.isPending}
              className="gap-2"
            >
              {autoAssociate.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Wand2 className="h-4 w-4" />
              )}
              Associa Automaticamente
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Selezione modello */}
        <div className="flex items-center gap-4">
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cerca modello..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={selectedModel} onValueChange={setSelectedModel}>
            <SelectTrigger className="w-[280px]">
              <SelectValue placeholder={`Seleziona modello ${brand}`} />
            </SelectTrigger>
            <SelectContent>
              {filteredModels.map(model => (
                <SelectItem key={model} value={model}>{model}</SelectItem>
              ))}
              {filteredModels.length === 0 && (
                <div className="p-2 text-center text-sm text-muted-foreground">
                  Nessun modello trovato
                </div>
              )}
            </SelectContent>
          </Select>

          {selectedModel && selectedModelKits.length > 0 && (
            <Badge variant="outline" className="bg-green-50 text-green-700 border-green-300">
              <Calculator className="h-3 w-3 mr-1" />
              CPP Configurato
            </Badge>
          )}
        </div>

        {selectedModel && (
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Elenco kit disponibili */}
            <div className="space-y-4">
              <h4 className="font-medium">Ricambi Disponibili</h4>
              
              {suggestedKits.length > 0 && (
                <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 mb-4">
                  <p className="text-sm text-blue-700 dark:text-blue-400 font-medium mb-2">
                    Kit suggeriti per {selectedModel}:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {suggestedKits.map(kit => (
                      <Badge 
                        key={kit.id} 
                        variant={isKitLinked(kit.id) ? "default" : "outline"}
                        className="cursor-pointer"
                        onClick={() => handleToggleKit(kit.id)}
                      >
                        {isKitLinked(kit.id) && <Check className="h-3 w-3 mr-1" />}
                        {kit.kit_code}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              <div className="max-h-[400px] overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[50px]"></TableHead>
                      <TableHead>Codice</TableHead>
                      <TableHead>Categoria</TableHead>
                      <TableHead className="text-right">Prezzo</TableHead>
                      <TableHead className="text-right">Durata</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pmKits.map(kit => (
                      <TableRow key={kit.id}>
                        <TableCell>
                          <Checkbox
                            checked={isKitLinked(kit.id)}
                            onCheckedChange={() => handleToggleKit(kit.id)}
                            disabled={createModelKit.isPending || deleteModelKit.isPending}
                          />
                        </TableCell>
                        <TableCell className="font-medium">{kit.kit_code}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-xs">
                            {kit.kit_category}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">{formatCurrency(kit.dealer_price)}</TableCell>
                        <TableCell className="text-right">{(kit.yield_mono / 1000).toFixed(0)}K</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* Anteprima CPP */}
            <div className="space-y-4">
              <h4 className="font-medium flex items-center gap-2">
                <Calculator className="h-4 w-4" />
                Anteprima CPP Ricambi
              </h4>

              <Card className="bg-muted/50">
                <CardContent className="pt-6">
                  {calculateCPP.breakdown.length > 0 ? (
                    <div className="space-y-4">
                      <div className="space-y-2">
                        {calculateCPP.breakdown.map((item, idx) => (
                          <div key={idx} className="flex justify-between items-center text-sm">
                            <div className="flex items-center gap-2">
                              <span className="font-medium">{item.kitCode}</span>
                              <Badge variant="outline" className="text-xs">{item.category}</Badge>
                            </div>
                            <div className="text-right">
                              <span className="text-muted-foreground">
                                {formatCurrency(item.price)} ÷ {(item.yield / 1000).toFixed(0)}K =
                              </span>
                              <span className="ml-2 font-mono">€{item.cpp.toFixed(5)}</span>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="border-t pt-4 space-y-2">
                        <div className="flex justify-between items-center font-medium">
                          <span>CPP Ricambi B/N</span>
                          <span className="text-lg font-mono text-primary">
                            €{calculateCPP.cppMono.toFixed(5)}/pag
                          </span>
                        </div>
                        {calculateCPP.cppColor > calculateCPP.cppMono && (
                          <div className="flex justify-between items-center font-medium">
                            <span>CPP Ricambi Colore</span>
                            <span className="text-lg font-mono text-primary">
                              €{calculateCPP.cppColor.toFixed(5)}/pag
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-8 text-muted-foreground">
                      <X className="h-8 w-8 mx-auto mb-2 opacity-50" />
                      <p>Seleziona i ricambi da associare</p>
                      <p className="text-xs">Il CPP verrà calcolato automaticamente</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {!selectedModel && (
          <div className="text-center py-8 text-muted-foreground">
            <Link2 className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>Seleziona un modello {brand} per configurare i ricambi associati</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function ModelKitMappingTabs() {
  return (
    <Tabs defaultValue="toshiba" className="w-full">
      <TabsList className="grid w-full grid-cols-3 max-w-lg">
        <TabsTrigger value="toshiba" className="gap-2">
          <div className="w-2 h-2 rounded-full bg-red-600" />
          Toshiba
        </TabsTrigger>
        <TabsTrigger value="brother" className="gap-2">
          <div className="w-2 h-2 rounded-full bg-blue-600" />
          Brother
        </TabsTrigger>
        <TabsTrigger value="epson" className="gap-2">
          <div className="w-2 h-2 rounded-full bg-indigo-600" />
          Epson
        </TabsTrigger>
      </TabsList>

      <TabsContent value="toshiba" className="mt-6">
        <ModelKitMapping brand="Toshiba" />
      </TabsContent>

      <TabsContent value="brother" className="mt-6">
        <ModelKitMapping brand="Brother" />
      </TabsContent>

      <TabsContent value="epson" className="mt-6">
        <ModelKitMapping brand="Epson" />
      </TabsContent>
    </Tabs>
  );
}
