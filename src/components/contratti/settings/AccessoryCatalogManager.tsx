import { useState, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Package, Search, Edit2, Save, Plus, Trash2 } from "lucide-react";
import { 
  AccessoryModel, 
  PrinterBrand, 
  BRAND_INFO,
  DEFAULT_BROTHER_ACCESSORIES
} from "../types/printers";
import { cn } from "@/lib/utils";
import { AddAccessoryDialog } from "./AddAccessoryDialog";
import { getAccessoryCategoryLabel, ACCESSORY_CATEGORY_COLORS } from "@/lib/modelCategories";

const STORAGE_KEY = "accessory_catalog";

// Default Toshiba accessories from the price list
const DEFAULT_TOSHIBA_ACCESSORIES: AccessoryModel[] = [
  {
    id: "toshiba-mr-3033",
    brand: "toshiba",
    code: "MR-3033",
    description: "RADF (Alim.autom.con F/R originali) - 100 ff.",
    category: "other",
    purchasePrice: 512,
    compatibleModels: ["e-STUDIO2528A", "e-STUDIO3028A", "e-STUDIO3528A"]
  },
  {
    id: "toshiba-mr-4010",
    brand: "toshiba",
    code: "MR-4010",
    description: "DSDF (Alim.autom.con F/R originali in un solo passaggio)",
    category: "other",
    purchasePrice: 943,
    compatibleModels: ["e-STUDIO2528A", "e-STUDIO3028A", "e-STUDIO3528A"]
  },
  {
    id: "toshiba-kd-1072",
    brand: "toshiba",
    code: "KD-1072",
    description: "Piedistallo con 1 cassetto (550 ff.)",
    category: "cabinet",
    purchasePrice: 470,
    compatibleModels: ["e-STUDIO2528A", "e-STUDIO3028A", "e-STUDIO3528A"]
  },
  {
    id: "toshiba-my-1051",
    brand: "toshiba",
    code: "MY-1051",
    description: "2° cassetto addizionale 550 ff",
    category: "tray",
    purchasePrice: 147,
    compatibleModels: ["e-STUDIO2528A", "e-STUDIO3028A", "e-STUDIO3528A"]
  },
  {
    id: "toshiba-my-1052",
    brand: "toshiba",
    code: "MY-1052",
    description: "Cassetto addizionale per KD-1072 (550 ff.)",
    category: "tray",
    purchasePrice: 183,
    compatibleModels: ["e-STUDIO2528A", "e-STUDIO3028A", "e-STUDIO3528A"]
  },
  {
    id: "toshiba-kd-1073a4",
    brand: "toshiba",
    code: "KD-1073A4",
    description: "Piedistallo con cassetto grande capacità (2.000 ff.)",
    category: "cabinet",
    purchasePrice: 574,
    compatibleModels: ["e-STUDIO2528A", "e-STUDIO3028A", "e-STUDIO3528A"]
  },
  {
    id: "toshiba-mj-1048",
    brand: "toshiba",
    code: "MJ-1048",
    description: "Stazione di finitura interna con 2 vassoi con pinzatura multi-posizione",
    category: "finisher",
    purchasePrice: 802,
    compatibleModels: ["e-STUDIO3528A", "e-STUDIO4528A", "e-STUDIO5528A"]
  },
  {
    id: "toshiba-mj-6011e",
    brand: "toshiba",
    code: "MJ-6011E",
    description: "Unità di foratura 2 fori per MJ-1048",
    category: "finisher",
    purchasePrice: 285,
    compatibleModels: ["e-STUDIO3528A", "e-STUDIO4528A", "e-STUDIO5528A"]
  },
  {
    id: "toshiba-kd-1074",
    brand: "toshiba",
    code: "KD-1074",
    description: "Cassetto addizionale da 550 fogli",
    category: "tray",
    purchasePrice: 150,
    compatibleModels: ["e-STUDIO330AC", "e-STUDIO400AC"]
  },
  {
    id: "toshiba-kk-3200",
    brand: "toshiba",
    code: "KK-3200",
    description: "Supporto regolabile in altezza",
    category: "cabinet",
    purchasePrice: 223,
    compatibleModels: ["e-STUDIO330AC", "e-STUDIO400AC"]
  },
  {
    id: "toshiba-mh-3100",
    brand: "toshiba",
    code: "MH-3100",
    description: "Mobiletto con base di appoggio girevole",
    category: "cabinet",
    purchasePrice: 162,
    compatibleModels: ["e-STUDIO330AC", "e-STUDIO400AC"]
  }
];

const getDefaultAccessories = (): AccessoryModel[] => [
  ...DEFAULT_BROTHER_ACCESSORIES,
  ...DEFAULT_TOSHIBA_ACCESSORIES
];

const loadAccessories = (): AccessoryModel[] => {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch {
      // Fall through to defaults
    }
  }
  return getDefaultAccessories();
};

const getCategoryBadge = (category: string) => ({
  label: getAccessoryCategoryLabel(category),
  className: ACCESSORY_CATEGORY_COLORS[category] || ACCESSORY_CATEGORY_COLORS.other,
});

export function AccessoryCatalogManager() {
  const [searchTerm, setSearchTerm] = useState("");
  const [activeBrand, setActiveBrand] = useState<PrinterBrand>("brother");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState<number>(0);
  const [accessories, setAccessories] = useState<AccessoryModel[]>(loadAccessories);
  const [addDialogOpen, setAddDialogOpen] = useState(false);

  const saveAccessories = useCallback((updated: AccessoryModel[]) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    setAccessories(updated);
  }, []);

  const filteredAccessories = accessories
    .filter(a => a.brand === activeBrand)
    .filter(a => 
      a.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.description.toLowerCase().includes(searchTerm.toLowerCase())
    );

  const handleEditPrice = (accessoryId: string, currentPrice: number) => {
    setEditingId(accessoryId);
    setEditValue(currentPrice);
  };

  const handleSavePrice = (accessoryId: string) => {
    const updated = accessories.map(a => 
      a.id === accessoryId ? { ...a, purchasePrice: editValue } : a
    );
    saveAccessories(updated);
    setEditingId(null);
  };

  const handleAddAccessory = (accessory: AccessoryModel) => {
    const updated = [...accessories, accessory];
    saveAccessories(updated);
  };

  const handleDeleteAccessory = (accessoryId: string) => {
    const updated = accessories.filter(a => a.id !== accessoryId);
    saveAccessories(updated);
  };

  const formatCurrency = (value: number) => 
    new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(value);

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Package className="h-5 w-5" />
                Catalogo Accessori
              </CardTitle>
              <CardDescription>
                Gestisci i prezzi degli accessori per brand: cassetti, finisher, mobiletti e opzioni di rete.
              </CardDescription>
            </div>
            <Button onClick={() => setAddDialogOpen(true)} className="gap-2">
              <Plus className="h-4 w-4" />
              Aggiungi Accessorio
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
                  placeholder="Cerca accessorio..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>

            <TabsContent value={activeBrand} className="mt-4">
              {activeBrand === "epson" && (
                <div className="text-center py-8 text-muted-foreground">
                  <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Gli accessori Epson sono gestiti tramite il listino dedicato</p>
                  <p className="text-sm">Contatta il fornitore per il listino accessori Epson</p>
                </div>
              )}

              {activeBrand !== "epson" && (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Categoria</TableHead>
                      <TableHead>Codice</TableHead>
                      <TableHead className="max-w-[300px]">Descrizione</TableHead>
                      <TableHead className="text-right">Prezzo</TableHead>
                      <TableHead className="w-[100px]"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredAccessories.map(accessory => (
                      <TableRow key={accessory.id}>
                        <TableCell>
                          <Badge className={getCategoryBadge(accessory.category).className}>
                            {getCategoryBadge(accessory.category).label}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-mono text-sm">{accessory.code}</TableCell>
                        <TableCell className="max-w-[300px] truncate" title={accessory.description}>
                          {accessory.description}
                        </TableCell>
                        <TableCell className="text-right">
                          {editingId === accessory.id ? (
                            <Input
                              type="number"
                              value={editValue}
                              onChange={(e) => setEditValue(Number(e.target.value))}
                              className="w-28 text-right"
                              autoFocus
                            />
                          ) : (
                            formatCurrency(accessory.purchasePrice)
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            {editingId === accessory.id ? (
                              <Button size="sm" variant="ghost" onClick={() => handleSavePrice(accessory.id)}>
                                <Save className="h-4 w-4" />
                              </Button>
                            ) : (
                              <Button size="sm" variant="ghost" onClick={() => handleEditPrice(accessory.id, accessory.purchasePrice)}>
                                <Edit2 className="h-4 w-4" />
                              </Button>
                            )}
                            <Button 
                              size="sm" 
                              variant="ghost" 
                              className="text-destructive hover:text-destructive"
                              onClick={() => handleDeleteAccessory(accessory.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                    {filteredAccessories.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                          Nessun accessorio trovato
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

      <AddAccessoryDialog
        open={addDialogOpen}
        onOpenChange={setAddDialogOpen}
        onAdd={handleAddAccessory}
        defaultBrand={activeBrand === "epson" ? "brother" : activeBrand}
      />
    </>
  );
}
