import { useState, useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Package, Search, Plus, Minus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { 
  AccessoryModel, 
  PrinterModel,
  PrinterBrand,
  DEFAULT_BROTHER_ACCESSORIES
} from "../types/printers";
import { getAccessoryCategoryLabel } from "@/lib/modelCategories";

const ACCESSORY_STORAGE_KEY = "accessory_catalog";

// Default Toshiba accessories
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
  }
];

const getDefaultAccessories = (): AccessoryModel[] => [
  ...DEFAULT_BROTHER_ACCESSORIES,
  ...DEFAULT_TOSHIBA_ACCESSORIES
];

const loadAccessories = (): AccessoryModel[] => {
  const saved = localStorage.getItem(ACCESSORY_STORAGE_KEY);
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch {
      // Fall through
    }
  }
  return getDefaultAccessories();
};

export interface SelectedAccessory {
  accessory: AccessoryModel;
  quantity: number;
}

interface AccessorySelectorProps {
  printer: PrinterModel;
  selectedAccessories: SelectedAccessory[];
  onAccessoriesChange: (accessories: SelectedAccessory[]) => void;
}

// Use centralized labels

export function AccessorySelector({ printer, selectedAccessories, onAccessoriesChange }: AccessorySelectorProps) {
  const [search, setSearch] = useState("");
  
  const allAccessories = useMemo(() => loadAccessories(), []);
  
  // Filter accessories by brand and optionally by compatible models
  const availableAccessories = useMemo(() => 
    allAccessories.filter(a => {
      if (a.brand !== printer.brand) return false;
      // If compatible models are specified, filter by them
      if (a.compatibleModels.length > 0) {
        return a.compatibleModels.some(model => 
          printer.model.toLowerCase().includes(model.toLowerCase()) ||
          model.toLowerCase().includes(printer.model.toLowerCase())
        );
      }
      return true;
    }).filter(a => 
      a.code.toLowerCase().includes(search.toLowerCase()) ||
      a.description.toLowerCase().includes(search.toLowerCase())
    ),
    [allAccessories, printer, search]
  );

  const handleToggle = (accessory: AccessoryModel, checked: boolean) => {
    if (checked) {
      onAccessoriesChange([...selectedAccessories, { accessory, quantity: 1 }]);
    } else {
      onAccessoriesChange(selectedAccessories.filter(sa => sa.accessory.id !== accessory.id));
    }
  };

  const handleQuantityChange = (accessoryId: string, delta: number) => {
    onAccessoriesChange(
      selectedAccessories.map(sa => {
        if (sa.accessory.id === accessoryId) {
          const newQty = Math.max(1, sa.quantity + delta);
          return { ...sa, quantity: newQty };
        }
        return sa;
      })
    );
  };

  const isSelected = (accessoryId: string) => 
    selectedAccessories.some(sa => sa.accessory.id === accessoryId);

  const getQuantity = (accessoryId: string) => 
    selectedAccessories.find(sa => sa.accessory.id === accessoryId)?.quantity || 0;

  const formatCurrency = (value: number) => 
    new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(value);

  const totalAccessoryCost = selectedAccessories.reduce(
    (sum, sa) => sum + sa.accessory.purchasePrice * sa.quantity, 
    0
  );

  // Group by category
  const byCategory = useMemo(() => {
    const grouped: Record<string, AccessoryModel[]> = {};
    availableAccessories.forEach(a => {
      if (!grouped[a.category]) grouped[a.category] = [];
      grouped[a.category].push(a);
    });
    return grouped;
  }, [availableAccessories]);

  if (printer.brand === "epson") {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
          <p>Gli accessori Epson sono inclusi nel contratto di servizio</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold">Accessori Opzionali</h2>
        <p className="text-muted-foreground">
          Seleziona gli accessori da includere per {printer.model}
        </p>
      </div>

      <div className="max-w-md mx-auto">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Cerca accessorio..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {Object.entries(byCategory).map(([category, accessories]) => (
        <div key={category} className="space-y-2">
          <h3 className="text-sm font-semibold text-muted-foreground">
            {getAccessoryCategoryLabel(category)}
          </h3>
          <div className="grid gap-2">
            {accessories.map(accessory => {
              const selected = isSelected(accessory.id);
              const qty = getQuantity(accessory.id);
              
              return (
                <Card 
                  key={accessory.id}
                  className={selected ? "ring-2 ring-primary bg-primary/5" : ""}
                >
                  <CardContent className="p-3">
                    <div className="flex items-start gap-3">
                      <Checkbox
                        id={accessory.id}
                        checked={selected}
                        onCheckedChange={(c) => handleToggle(accessory, !!c)}
                      />
                      <div className="flex-1 min-w-0">
                        <Label 
                          htmlFor={accessory.id}
                          className="text-sm font-medium cursor-pointer flex items-center gap-2"
                        >
                          <span className="font-mono text-xs text-muted-foreground">{accessory.code}</span>
                          {accessory.description}
                        </Label>
                      </div>
                      <div className="flex items-center gap-2">
                        {selected && (
                          <div className="flex items-center gap-1">
                            <Button
                              size="icon"
                              variant="outline"
                              className="h-6 w-6"
                              onClick={() => handleQuantityChange(accessory.id, -1)}
                            >
                              <Minus className="h-3 w-3" />
                            </Button>
                            <span className="w-6 text-center text-sm">{qty}</span>
                            <Button
                              size="icon"
                              variant="outline"
                              className="h-6 w-6"
                              onClick={() => handleQuantityChange(accessory.id, 1)}
                            >
                              <Plus className="h-3 w-3" />
                            </Button>
                          </div>
                        )}
                        <span className="font-medium text-sm whitespace-nowrap">
                          {formatCurrency(accessory.purchasePrice)}
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      ))}

      {availableAccessories.length === 0 && (
        <div className="text-center py-8 text-muted-foreground">
          <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
          <p>Nessun accessorio disponibile per questo modello</p>
        </div>
      )}

      {selectedAccessories.length > 0 && (
        <Card className="bg-muted/50">
          <CardContent className="py-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">
                  {selectedAccessories.length} accessori selezionati
                </p>
              </div>
              <p className="text-lg font-bold">
                Totale: {formatCurrency(totalAccessoryCost)}
              </p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
