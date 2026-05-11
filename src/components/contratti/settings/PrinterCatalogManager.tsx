import { useState, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Printer, Search, AlertTriangle, Check, X, Edit2, Save, Plus, Trash2, Calculator } from "lucide-react";
import { 
  PrinterModel, 
  PrinterBrand, 
  BRAND_INFO,
  DEFAULT_BROTHER_PRINTERS,
  DEFAULT_TOSHIBA_PRINTERS
} from "../types/printers";
import { EPP_MODELS } from "../types/epp";
import { cn } from "@/lib/utils";
import { AddPrinterDialog } from "./AddPrinterDialog";
import { useToshibaCPPMap } from "@/hooks/useToshibaPMKits";

const STORAGE_KEY = "printer_catalog";

// Convert EPP models to PrinterModel format
const convertEppToPrinterModel = (eppModel: typeof EPP_MODELS[0]): PrinterModel => ({
  id: eppModel.id,
  brand: "epson" as PrinterBrand,
  model: eppModel.model,
  category: eppModel.category,
  purchasePrice: eppModel.purchasePrice ?? 0,
  hasEPP: true,
  hasParts: false,
  hasPartsAssistance: false,
  epp: {
    standard: eppModel.standard,
    standardFixed: eppModel.standardFixed,
    flex: eppModel.flex,
    flexFixed: eppModel.flexFixed,
    serviceExtensionFee: eppModel.serviceExtensionFee
  }
});

const getDefaultPrinters = (): PrinterModel[] => [
  ...EPP_MODELS.map(convertEppToPrinterModel),
  ...DEFAULT_BROTHER_PRINTERS,
  ...DEFAULT_TOSHIBA_PRINTERS
];

const loadPrinters = (): PrinterModel[] => {
  const saved = localStorage.getItem(STORAGE_KEY);
  const defaults = getDefaultPrinters();
  
  if (saved) {
    try {
      const savedPrinters: PrinterModel[] = JSON.parse(saved);
      // Sincronizza i prezzi EPP per le stampanti Epson che hanno prezzo 0
      return savedPrinters.map(printer => {
        if (printer.brand === "epson") {
          const eppModel = EPP_MODELS.find(epp => epp.id === printer.id);
          if (eppModel?.purchasePrice && (!printer.purchasePrice || printer.purchasePrice === 0)) {
            return { ...printer, purchasePrice: eppModel.purchasePrice };
          }
        }
        return printer;
      });
    } catch {
      // Fall through to defaults
    }
  }
  return defaults;
};

export function PrinterCatalogManager() {
  const [searchTerm, setSearchTerm] = useState("");
  const [activeBrand, setActiveBrand] = useState<PrinterBrand>("epson");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editField, setEditField] = useState<"price" | "partsMono" | "partsColor" | null>(null);
  const [editValue, setEditValue] = useState<number>(0);
  const [printers, setPrinters] = useState<PrinterModel[]>(loadPrinters);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  
  // CPP automatici Toshiba
  const { cppMap: toshibaCppMap } = useToshibaCPPMap();

  const savePrinters = useCallback((updated: PrinterModel[]) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    setPrinters(updated);
  }, []);

  const filteredPrinters = printers
    .filter(p => p.brand === activeBrand)
    .filter(p => 
      p.model.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.id.toLowerCase().includes(searchTerm.toLowerCase())
    );

  const monoModels = filteredPrinters.filter(p => p.category === "mono");
  const colorModels = filteredPrinters.filter(p => p.category === "color");

  const handleEditField = (printerId: string, field: "price" | "partsMono" | "partsColor", currentValue: number) => {
    setEditingId(printerId);
    setEditField(field);
    setEditValue(currentValue);
  };

  const handleSaveField = (printerId: string) => {
    const updated = printers.map(p => {
      if (p.id !== printerId) return p;
      
      if (editField === "price") {
        return { ...p, purchasePrice: editValue };
      } else if (editField === "partsMono") {
        return { 
          ...p, 
          parts: { ...p.parts, annualCost: p.parts?.annualCost ?? 0, monoCostPerPage: editValue }
        };
      } else if (editField === "partsColor") {
        return { 
          ...p, 
          parts: { ...p.parts, annualCost: p.parts?.annualCost ?? 0, colorCostPerPage: editValue }
        };
      }
      return p;
    });
    savePrinters(updated);
    setEditingId(null);
    setEditField(null);
  };

  const handleAddPrinter = (printer: PrinterModel) => {
    const updated = [...printers, printer];
    savePrinters(updated);
  };

  const handleDeletePrinter = (printerId: string) => {
    const updated = printers.filter(p => p.id !== printerId);
    savePrinters(updated);
  };

  const formatCurrency = (value: number) => 
    new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(value);

  const renderPrinterTable = (models: PrinterModel[], title: string) => (
    <div className="space-y-2">
      <h4 className="font-medium flex items-center gap-2">
        <Badge variant={title === "Mono" ? "secondary" : "default"} 
          className={title === "Colore" ? "bg-gradient-to-r from-cyan-500 via-magenta-500 to-yellow-500" : ""}>
          {title}
        </Badge>
        <span className="text-muted-foreground text-sm">({models.length} modelli)</span>
      </h4>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Modello</TableHead>
            <TableHead className="text-right">Prezzo Acquisto + IVA</TableHead>
            <TableHead className="text-center">EPP</TableHead>
            <TableHead className="text-center">Parti</TableHead>
            {activeBrand !== "epson" && (
              <>
                <TableHead className="text-right">Ricambi Mono</TableHead>
                {title === "Colore" && <TableHead className="text-right">Ricambi Color</TableHead>}
              </>
            )}
            <TableHead className="w-[100px]"></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {models.map(printer => (
            <TableRow key={printer.id}>
              <TableCell className="font-medium">
                {printer.model}
                {printer.parts?.warrantyIncluded && (
                  <Badge variant="outline" className="ml-2 text-xs bg-green-50 text-green-700 border-green-300">
                    🛡️ 5 anni
                  </Badge>
                )}
              </TableCell>
              <TableCell className="text-right">
                {editingId === printer.id && editField === "price" ? (
                  <Input
                    type="number"
                    value={editValue}
                    onChange={(e) => setEditValue(Number(e.target.value))}
                    className="w-28 text-right"
                    autoFocus
                    onKeyDown={(e) => e.key === "Enter" && handleSaveField(printer.id)}
                  />
                ) : (
                  <span 
                    className="cursor-pointer hover:text-primary"
                    onClick={() => handleEditField(printer.id, "price", printer.purchasePrice)}
                  >
                    {formatCurrency(printer.purchasePrice)}
                  </span>
                )}
              </TableCell>
              <TableCell className="text-center">
                {printer.hasEPP ? (
                  <Check className="h-4 w-4 text-green-500 mx-auto" />
                ) : (
                  <X className="h-4 w-4 text-muted-foreground mx-auto" />
                )}
              </TableCell>
              <TableCell className="text-center">
                {printer.hasParts ? (
                  <Check className="h-4 w-4 text-green-500 mx-auto" />
                ) : (
                  <X className="h-4 w-4 text-muted-foreground mx-auto" />
                )}
              </TableCell>
              {activeBrand !== "epson" && (
                <>
                  <TableCell className="text-right">
                    {printer.parts?.warrantyIncluded ? (
                      <span className="text-green-600 text-xs">Garanzia</span>
                    ) : activeBrand === "toshiba" && toshibaCppMap.get(printer.model)?.hasKits ? (
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="flex items-center justify-end gap-1 text-primary font-medium">
                              <Calculator className="h-3 w-3" />
                              €{toshibaCppMap.get(printer.model)?.cppMono.toFixed(4)}/pag
                            </span>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>CPP calcolato automaticamente da PM-KIT</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    ) : editingId === printer.id && editField === "partsMono" ? (
                      <Input
                        type="number"
                        step="0.001"
                        value={editValue}
                        onChange={(e) => setEditValue(Number(e.target.value))}
                        className="w-24 text-right"
                        autoFocus
                        onKeyDown={(e) => e.key === "Enter" && handleSaveField(printer.id)}
                      />
                    ) : (
                      <span 
                        className="cursor-pointer hover:text-primary"
                        onClick={() => handleEditField(printer.id, "partsMono", printer.parts?.monoCostPerPage ?? 0.004)}
                      >
                        €{(printer.parts?.monoCostPerPage ?? 0).toFixed(4)}/pag
                      </span>
                    )}
                  </TableCell>
                  {title === "Colore" && (
                    <TableCell className="text-right">
                      {printer.parts?.warrantyIncluded ? (
                        <span className="text-green-600 text-xs">Garanzia</span>
                      ) : activeBrand === "toshiba" && toshibaCppMap.get(printer.model)?.hasKits ? (
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="flex items-center justify-end gap-1 text-primary font-medium">
                                <Calculator className="h-3 w-3" />
                                €{toshibaCppMap.get(printer.model)?.cppColor.toFixed(4)}/pag
                              </span>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p>CPP calcolato automaticamente da PM-KIT</p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      ) : editingId === printer.id && editField === "partsColor" ? (
                        <Input
                          type="number"
                          step="0.001"
                          value={editValue}
                          onChange={(e) => setEditValue(Number(e.target.value))}
                          className="w-24 text-right"
                          autoFocus
                          onKeyDown={(e) => e.key === "Enter" && handleSaveField(printer.id)}
                        />
                      ) : (
                        <span 
                          className="cursor-pointer hover:text-primary"
                          onClick={() => handleEditField(printer.id, "partsColor", printer.parts?.colorCostPerPage ?? 0.04)}
                        >
                          €{(printer.parts?.colorCostPerPage ?? 0).toFixed(4)}/pag
                        </span>
                      )}
                    </TableCell>
                  )}
                </>
              )}
              <TableCell>
                <div className="flex items-center gap-1">
                  {editingId === printer.id ? (
                    <Button size="sm" variant="ghost" onClick={() => handleSaveField(printer.id)}>
                      <Save className="h-4 w-4" />
                    </Button>
                  ) : (
                    <Button size="sm" variant="ghost" onClick={() => handleEditField(printer.id, "price", printer.purchasePrice)}>
                      <Edit2 className="h-4 w-4" />
                    </Button>
                  )}
                  <Button 
                    size="sm" 
                    variant="ghost" 
                    className="text-destructive hover:text-destructive"
                    onClick={() => handleDeletePrinter(printer.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
          {models.length === 0 && (
            <TableRow>
              <TableCell colSpan={activeBrand !== "epson" ? 8 : 6} className="text-center text-muted-foreground py-8">
                Nessun modello trovato
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Printer className="h-5 w-5" />
                Catalogo Stampanti
              </CardTitle>
              <CardDescription>
                Gestisci il listino stampanti per brand. Epson supporta contratti EPP, Brother e Toshiba solo parti e assistenza.
              </CardDescription>
            </div>
            <Button onClick={() => setAddDialogOpen(true)} className="gap-2">
              <Plus className="h-4 w-4" />
              Aggiungi Stampante
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <Tabs value={activeBrand} onValueChange={(v) => setActiveBrand(v as PrinterBrand)}>
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <TabsList>
                <TabsTrigger value="epson" className="gap-2">
                  <div className={cn("w-2 h-2 rounded-full", BRAND_INFO.epson.color)} />
                  Epson
                  <Badge variant="outline" className="ml-1 text-xs">EPP</Badge>
                </TabsTrigger>
                <TabsTrigger value="brother" className="gap-2">
                  <div className={cn("w-2 h-2 rounded-full", BRAND_INFO.brother.color)} />
                  Brother
                </TabsTrigger>
                <TabsTrigger value="toshiba" className="gap-2">
                  <div className={cn("w-2 h-2 rounded-full", BRAND_INFO.toshiba.color)} />
                  Toshiba
                </TabsTrigger>
              </TabsList>
              
              <div className="relative w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Cerca modello..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>

            {activeBrand !== "epson" && (
              <div className="mt-4 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <span className="text-sm text-amber-700 dark:text-amber-400">
                  {BRAND_INFO[activeBrand].name} non supporta contratti EPP. Disponibili solo Parti e Assistenza.
                </span>
              </div>
            )}

            <TabsContent value={activeBrand} className="mt-4 space-y-6">
              {monoModels.length > 0 && renderPrinterTable(monoModels, "Mono")}
              {colorModels.length > 0 && renderPrinterTable(colorModels, "Colore")}
              {monoModels.length === 0 && colorModels.length === 0 && (
                <div className="text-center py-8 text-muted-foreground">
                  <Printer className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Nessuna stampante {BRAND_INFO[activeBrand].name} nel catalogo</p>
                  <Button variant="link" onClick={() => setAddDialogOpen(true)}>
                    Aggiungi la prima stampante
                  </Button>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <AddPrinterDialog
        open={addDialogOpen}
        onOpenChange={setAddDialogOpen}
        onAdd={handleAddPrinter}
        defaultBrand={activeBrand}
      />
    </>
  );
}
