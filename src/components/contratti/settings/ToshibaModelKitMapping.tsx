import { useState, useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  useToshibaPMKits,
  useToshibaModelKits,
  useCreateModelKit,
  useDeleteModelKit,
  useCalculateToshibaCPP,
  useAutoAssociateKits
} from "@/hooks/useToshibaPMKits";
import { DEFAULT_TOSHIBA_PRINTERS } from "../types/printers";
import { Link2, Calculator, Loader2, Check, X, Wand2 } from "lucide-react";

export function ToshibaModelKitMapping() {
  const { data: pmKits, isLoading: isLoadingKits } = useToshibaPMKits();
  const { data: modelKits, isLoading: isLoadingMappings } = useToshibaModelKits();
  const createModelKit = useCreateModelKit();
  const deleteModelKit = useDeleteModelKit();
  const autoAssociate = useAutoAssociateKits();

  const [selectedModel, setSelectedModel] = useState<string>("");
  
  // Lista modelli Toshiba disponibili
  const toshibaModels = useMemo(() => {
    return DEFAULT_TOSHIBA_PRINTERS.map(p => p.model);
  }, []);

  // Kit associati al modello selezionato
  const selectedModelKits = useMemo(() => {
    if (!selectedModel || !modelKits) return [];
    return modelKits.filter(mk => mk.printer_model === selectedModel);
  }, [selectedModel, modelKits]);

  // Calcolo CPP per il modello selezionato
  const { cppMono, cppColor, breakdown, hasKits } = useCalculateToshibaCPP(selectedModel);

  // Controlla se un kit è già associato al modello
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
        selectedModel.toLowerCase().includes(model.toLowerCase().replace("e-studio", ""))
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
          <p>Configura prima i PM-KIT nella sezione "PM-KIT Toshiba"</p>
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
              Associazione Modelli-Kit
            </CardTitle>
            <CardDescription>
              Associa i PM-KIT ai modelli Toshiba per il calcolo automatico del CPP ricambi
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
          <Select value={selectedModel} onValueChange={setSelectedModel}>
            <SelectTrigger className="w-[280px]">
              <SelectValue placeholder="Seleziona modello Toshiba" />
            </SelectTrigger>
            <SelectContent>
              {toshibaModels.map(model => (
                <SelectItem key={model} value={model}>{model}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {selectedModel && hasKits && (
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
              <h4 className="font-medium">PM-KIT Disponibili</h4>
              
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

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[50px]"></TableHead>
                    <TableHead>Kit</TableHead>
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

            {/* Anteprima CPP */}
            <div className="space-y-4">
              <h4 className="font-medium flex items-center gap-2">
                <Calculator className="h-4 w-4" />
                Anteprima CPP Ricambi
              </h4>

              <Card className="bg-muted/50">
                <CardContent className="pt-6">
                  {breakdown.length > 0 ? (
                    <div className="space-y-4">
                      {/* Dettaglio componenti */}
                      <div className="space-y-2">
                        {breakdown.map((item, idx) => (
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

                      {/* Totali */}
                      <div className="border-t pt-4 space-y-2">
                        <div className="flex justify-between items-center font-medium">
                          <span>CPP Ricambi Mono</span>
                          <span className="text-lg font-mono text-primary">
                            €{cppMono.toFixed(5)}/pag
                          </span>
                        </div>
                        {cppColor > cppMono && (
                          <div className="flex justify-between items-center font-medium">
                            <span>CPP Ricambi Colore</span>
                            <span className="text-lg font-mono text-primary">
                              €{cppColor.toFixed(5)}/pag
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-8 text-muted-foreground">
                      <X className="h-8 w-8 mx-auto mb-2 opacity-50" />
                      <p>Seleziona i PM-KIT da associare</p>
                      <p className="text-xs">Il CPP verrà calcolato automaticamente</p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {hasKits && (
                <p className="text-xs text-muted-foreground">
                  Questo CPP verrà utilizzato automaticamente nel calcolatore contratti quando si seleziona questo modello.
                </p>
              )}
            </div>
          </div>
        )}

        {!selectedModel && (
          <div className="text-center py-8 text-muted-foreground">
            <Link2 className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>Seleziona un modello Toshiba per configurare i PM-KIT associati</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
