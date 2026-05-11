import { useState, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Droplets, Search, Edit2, Save, Plus, Trash2 } from "lucide-react";
import { 
  TonerModel, 
  PrinterBrand, 
  BRAND_INFO,
  DEFAULT_BROTHER_TONERS
} from "../types/printers";
import { cn } from "@/lib/utils";
import { AddTonerDialog } from "./AddTonerDialog";

const STORAGE_KEY = "toner_catalog";

// Default Toshiba toners
const DEFAULT_TOSHIBA_TONERS: TonerModel[] = [
  {
    id: "toshiba-t2505e",
    brand: "toshiba",
    code: "T-2505E",
    description: "Toner nero originale",
    color: "black",
    purchasePrice: 45,
    yield: 12000,
    compatibleModels: ["e-STUDIO2505AC"]
  },
  {
    id: "toshiba-t2507e",
    brand: "toshiba",
    code: "T-2507E",
    description: "Toner nero originale e-STUDIO",
    color: "black",
    purchasePrice: 55,
    yield: 12000,
    compatibleModels: ["e-STUDIO2528A", "e-STUDIO3028A"]
  },
  {
    id: "toshiba-t3008e",
    brand: "toshiba",
    code: "T-3008E",
    description: "Toner nero originale alta capacità",
    color: "black",
    purchasePrice: 75,
    yield: 25000,
    compatibleModels: ["e-STUDIO3528A", "e-STUDIO4528A", "e-STUDIO5528A"]
  },
  {
    id: "toshiba-t-fc25e-c",
    brand: "toshiba",
    code: "T-FC25E-C",
    description: "Toner ciano originale",
    color: "cyan",
    purchasePrice: 120,
    yield: 26800,
    compatibleModels: ["e-STUDIO2525AC", "e-STUDIO3025AC", "e-STUDIO3525AC"]
  },
  {
    id: "toshiba-t-fc25e-m",
    brand: "toshiba",
    code: "T-FC25E-M",
    description: "Toner magenta originale",
    color: "magenta",
    purchasePrice: 120,
    yield: 26800,
    compatibleModels: ["e-STUDIO2525AC", "e-STUDIO3025AC", "e-STUDIO3525AC"]
  },
  {
    id: "toshiba-t-fc25e-y",
    brand: "toshiba",
    code: "T-FC25E-Y",
    description: "Toner giallo originale",
    color: "yellow",
    purchasePrice: 120,
    yield: 26800,
    compatibleModels: ["e-STUDIO2525AC", "e-STUDIO3025AC", "e-STUDIO3525AC"]
  },
  {
    id: "toshiba-t-fc25e-k",
    brand: "toshiba",
    code: "T-FC25E-K",
    description: "Toner nero originale",
    color: "black",
    purchasePrice: 85,
    yield: 34200,
    compatibleModels: ["e-STUDIO2525AC", "e-STUDIO3025AC", "e-STUDIO3525AC"]
  }
];

const DEFAULT_EPSON_TONERS: TonerModel[] = [];

const getDefaultToners = (): TonerModel[] => [
  ...DEFAULT_EPSON_TONERS,
  ...DEFAULT_BROTHER_TONERS,
  ...DEFAULT_TOSHIBA_TONERS
];

const loadToners = (): TonerModel[] => {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch {
      // Fall through to defaults
    }
  }
  return getDefaultToners();
};

const COLOR_BADGES: Record<TonerModel["color"], { label: string; className: string }> = {
  black: { label: "K", className: "bg-gray-900 text-white" },
  cyan: { label: "C", className: "bg-cyan-500 text-white" },
  magenta: { label: "M", className: "bg-pink-500 text-white" },
  yellow: { label: "Y", className: "bg-yellow-400 text-gray-900" },
  drum: { label: "DR", className: "bg-purple-500 text-white" },
  waste: { label: "W", className: "bg-gray-400 text-white" }
};

export function TonerCatalogManager() {
  const [searchTerm, setSearchTerm] = useState("");
  const [activeBrand, setActiveBrand] = useState<PrinterBrand>("brother");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState<number>(0);
  const [toners, setToners] = useState<TonerModel[]>(loadToners);
  const [addDialogOpen, setAddDialogOpen] = useState(false);

  const saveToners = useCallback((updated: TonerModel[]) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    setToners(updated);
  }, []);

  const filteredToners = toners
    .filter(t => t.brand === activeBrand)
    .filter(t => 
      t.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.description.toLowerCase().includes(searchTerm.toLowerCase())
    );

  const handleEditPrice = (tonerId: string, currentPrice: number) => {
    setEditingId(tonerId);
    setEditValue(currentPrice);
  };

  const handleSavePrice = (tonerId: string) => {
    const updated = toners.map(t => 
      t.id === tonerId ? { ...t, purchasePrice: editValue } : t
    );
    saveToners(updated);
    setEditingId(null);
  };

  const handleAddToner = (toner: TonerModel) => {
    const updated = [...toners, toner];
    saveToners(updated);
  };

  const handleDeleteToner = (tonerId: string) => {
    const updated = toners.filter(t => t.id !== tonerId);
    saveToners(updated);
  };

  const formatCurrency = (value: number) => 
    new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(value);

  const calculateCostPerPage = (price: number, yield_: number) => {
    if (yield_ <= 0) return 0;
    return price / yield_;
  };

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Droplets className="h-5 w-5" />
                Catalogo Toner
              </CardTitle>
              <CardDescription>
                Gestisci i prezzi dei toner per brand. Il costo copia viene calcolato automaticamente.
              </CardDescription>
            </div>
            <Button onClick={() => setAddDialogOpen(true)} className="gap-2">
              <Plus className="h-4 w-4" />
              Aggiungi Toner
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
                  placeholder="Cerca toner..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>

            <TabsContent value={activeBrand} className="mt-4">
              {activeBrand === "epson" && (
                <div className="text-center py-8 text-muted-foreground">
                  <Droplets className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>I toner Epson sono gestiti tramite contratti EPP</p>
                  <p className="text-sm">Consulta il listino EPP nella scheda dedicata</p>
                </div>
              )}

              {activeBrand !== "epson" && (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[60px]">Colore</TableHead>
                      <TableHead>Codice</TableHead>
                      <TableHead>Descrizione</TableHead>
                      <TableHead className="text-right">Prezzo</TableHead>
                      <TableHead className="text-right">Resa</TableHead>
                      <TableHead className="text-right">€/Pagina</TableHead>
                      <TableHead className="w-[100px]"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredToners.map(toner => (
                      <TableRow key={toner.id}>
                        <TableCell>
                          <Badge className={COLOR_BADGES[toner.color].className}>
                            {COLOR_BADGES[toner.color].label}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-mono text-sm">{toner.code}</TableCell>
                        <TableCell>{toner.description}</TableCell>
                        <TableCell className="text-right">
                          {editingId === toner.id ? (
                            <Input
                              type="number"
                              value={editValue}
                              onChange={(e) => setEditValue(Number(e.target.value))}
                              className="w-24 text-right"
                              autoFocus
                            />
                          ) : (
                            formatCurrency(toner.purchasePrice)
                          )}
                        </TableCell>
                        <TableCell className="text-right">{toner.yield.toLocaleString()}</TableCell>
                        <TableCell className="text-right font-mono text-sm">
                          €{calculateCostPerPage(toner.purchasePrice, toner.yield).toFixed(4)}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            {editingId === toner.id ? (
                              <Button size="sm" variant="ghost" onClick={() => handleSavePrice(toner.id)}>
                                <Save className="h-4 w-4" />
                              </Button>
                            ) : (
                              <Button size="sm" variant="ghost" onClick={() => handleEditPrice(toner.id, toner.purchasePrice)}>
                                <Edit2 className="h-4 w-4" />
                              </Button>
                            )}
                            <Button 
                              size="sm" 
                              variant="ghost" 
                              className="text-destructive hover:text-destructive"
                              onClick={() => handleDeleteToner(toner.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                    {filteredToners.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                          Nessun toner trovato
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <AddTonerDialog
        open={addDialogOpen}
        onOpenChange={setAddDialogOpen}
        onAdd={handleAddToner}
        defaultBrand={activeBrand === "epson" ? "brother" : activeBrand}
      />
    </>
  );
}
