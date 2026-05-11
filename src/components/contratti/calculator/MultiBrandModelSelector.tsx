import { useState, useMemo, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Printer, Check, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { 
  PrinterModel, 
  PrinterBrand, 
  BRAND_INFO,
  DEFAULT_BROTHER_PRINTERS,
  DEFAULT_TOSHIBA_PRINTERS
} from "../types/printers";
import { EPP_MODELS } from "../types/epp";

const PRINTER_STORAGE_KEY = "printer_catalog";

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

const mergePrinter = (base: PrinterModel, saved: Partial<PrinterModel>): PrinterModel => {
  const merged: PrinterModel = {
    ...base,
    ...saved,
    epp: { ...base.epp, ...(saved as any).epp },
    parts: { ...base.parts, ...(saved as any).parts },
    toner: { ...base.toner, ...(saved as any).toner },
  };

  // If older saved catalog misses key numeric fields, restore from defaults
  if (!merged.purchasePrice || merged.purchasePrice <= 0) merged.purchasePrice = base.purchasePrice;
  if (merged.hasParts && (!merged.parts?.annualCost || merged.parts.annualCost <= 0) && base.parts?.annualCost) {
    merged.parts = { ...merged.parts, annualCost: base.parts.annualCost };
  }

  return merged;
};

const loadPrinters = (): PrinterModel[] => {
  const defaults = getDefaultPrinters();
  const defaultsById = new Map(defaults.map((p) => [p.id, p] as const));

  const saved = localStorage.getItem(PRINTER_STORAGE_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        const mergedSaved = parsed.map((p: PrinterModel) => {
          const base = defaultsById.get(p.id);
          return base ? mergePrinter(base, p) : p;
        });

        // Ensure new default printers added in updates are available
        const savedIds = new Set(mergedSaved.map((p: PrinterModel) => p.id));
        const missingDefaults = defaults.filter((p) => !savedIds.has(p.id));
        return [...mergedSaved, ...missingDefaults];
      }
    } catch {
      // Fall through
    }
  }

  return defaults;
};

interface MultiBrandModelSelectorProps {
  selectedPrinter: PrinterModel | null;
  onSelect: (printer: PrinterModel) => void;
}

export function MultiBrandModelSelector({ selectedPrinter, onSelect }: MultiBrandModelSelectorProps) {
  const [activeBrand, setActiveBrand] = useState<PrinterBrand>("epson");
  const [search, setSearch] = useState("");
  
  const allPrinters = useMemo(() => loadPrinters(), []);
  
  const filteredPrinters = useMemo(() => 
    allPrinters
      .filter(p => p.brand === activeBrand)
      .filter(p => 
        p.model.toLowerCase().includes(search.toLowerCase()) ||
        p.id.toLowerCase().includes(search.toLowerCase())
      ),
    [allPrinters, activeBrand, search]
  );
  
  const monoModels = filteredPrinters.filter(m => m.category === "mono");
  const colorModels = filteredPrinters.filter(m => m.category === "color");

  const handleBrandChange = useCallback((brand: string) => {
    setActiveBrand(brand as PrinterBrand);
    setSearch("");
  }, []);

  return (
    <div className="space-y-4">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold">Seleziona Stampante</h2>
        <p className="text-muted-foreground">
          Scegli il brand e il modello per il calcolo del contratto
        </p>
      </div>

      <Tabs value={activeBrand} onValueChange={handleBrandChange}>
        <TabsList className="grid w-full max-w-md mx-auto grid-cols-3">
          <TabsTrigger value="epson" className="gap-2">
            <div className={cn("w-2 h-2 rounded-full", BRAND_INFO.epson.color)} />
            Epson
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

        {activeBrand !== "epson" && (
          <div className="mt-4 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 flex items-center gap-2 max-w-2xl mx-auto">
            <AlertTriangle className="h-4 w-4 text-amber-600 flex-shrink-0" />
            <span className="text-sm text-amber-700 dark:text-amber-400">
              {BRAND_INFO[activeBrand].name} non supporta EPP. Disponibili: Parti e Assistenza.
            </span>
          </div>
        )}

        <div className="max-w-md mx-auto mt-4">
          <Input
            placeholder="Cerca modello..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full"
          />
        </div>

        <TabsContent value={activeBrand} className="mt-6 space-y-6">
          {monoModels.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-muted-foreground flex items-center gap-2">
                <Badge variant="secondary">Mono</Badge>
                Stampanti Bianco e Nero ({monoModels.length})
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {monoModels.map((printer) => (
                  <PrinterCard
                    key={printer.id}
                    printer={printer}
                    isSelected={selectedPrinter?.id === printer.id}
                    onSelect={() => onSelect(printer)}
                  />
                ))}
              </div>
            </div>
          )}

          {colorModels.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-muted-foreground flex items-center gap-2">
                <Badge variant="default" className="bg-gradient-to-r from-cyan-500 via-magenta-500 to-yellow-500">
                  Colore
                </Badge>
                Stampanti a Colori ({colorModels.length})
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {colorModels.map((printer) => (
                  <PrinterCard
                    key={printer.id}
                    printer={printer}
                    isSelected={selectedPrinter?.id === printer.id}
                    onSelect={() => onSelect(printer)}
                  />
                ))}
              </div>
            </div>
          )}

          {filteredPrinters.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              <Printer className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>Nessun modello trovato{search && ` per "${search}"`}</p>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

interface PrinterCardProps {
  printer: PrinterModel;
  isSelected: boolean;
  onSelect: () => void;
}

function PrinterCard({ printer, isSelected, onSelect }: PrinterCardProps) {
  const formatCurrency = (value: number) => 
    value > 0 ? new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(value) : null;

  return (
    <Card 
      className={cn(
        "cursor-pointer transition-all hover:shadow-md",
        isSelected && "ring-2 ring-primary bg-primary/5"
      )}
      onClick={onSelect}
    >
      <CardContent className="p-4 flex flex-col items-center text-center gap-2">
        <div className={cn(
          "w-12 h-12 rounded-full flex items-center justify-center",
          isSelected ? "bg-primary text-primary-foreground" : "bg-muted"
        )}>
          {isSelected ? <Check className="h-6 w-6" /> : <Printer className="h-6 w-6" />}
        </div>
        <div>
          <p className="font-semibold text-sm">{printer.model.split(" / ")[0]}</p>
          {printer.model.includes(" / ") && (
            <p className="text-xs text-muted-foreground">{printer.model.split(" / ")[1]}</p>
          )}
        </div>
        
        {/* Contract badges */}
        <div className="flex gap-1 flex-wrap justify-center">
          {printer.hasEPP && (
            <Badge variant="default" className="text-[10px] px-1 bg-blue-500">EPP</Badge>
          )}
          {printer.hasParts && (
            <Badge variant="outline" className="text-[10px] px-1">Parti</Badge>
          )}
          {printer.hasPartsAssistance && (
            <Badge variant="outline" className="text-[10px] px-1">Assist.</Badge>
          )}
        </div>

        {/* Price if available */}
        {printer.purchasePrice > 0 && (
          <p className="text-xs text-muted-foreground">
            {formatCurrency(printer.purchasePrice)}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
