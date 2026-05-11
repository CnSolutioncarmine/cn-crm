import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  usePMKits, 
  useCreatePMKit, 
  useUpdatePMKit, 
  useDeletePMKit,
  useAutoAssociateKits,
  type PMKit,
  type PMKitBrand,
  type CreatePMKitData
} from "@/hooks/usePMKits";
import { Wrench, Plus, Search, Trash2, Save, Loader2, Edit2, X } from "lucide-react";
import { toast } from "sonner";

const CATEGORY_LABELS: Record<string, { label: string; color: string }> = {
  developer: { label: "Developer", color: "bg-blue-100 text-blue-800" },
  fuser: { label: "Fusore", color: "bg-orange-100 text-orange-800" },
  roller: { label: "Roller", color: "bg-green-100 text-green-800" },
  tbu: { label: "TBU", color: "bg-purple-100 text-purple-800" },
  epu: { label: "EPU", color: "bg-cyan-100 text-cyan-800" },
  filter: { label: "Filtro", color: "bg-gray-100 text-gray-800" },
  motor: { label: "Motore", color: "bg-red-100 text-red-800" },
  pm: { label: "PM Kit", color: "bg-indigo-100 text-indigo-800" },
  drum: { label: "Tamburo", color: "bg-yellow-100 text-yellow-800" },
  belt: { label: "Cinghia", color: "bg-pink-100 text-pink-800" },
  waste: { label: "Vaschetta", color: "bg-slate-100 text-slate-800" },
};

const BRAND_CONFIG: Record<PMKitBrand, { label: string; color: string }> = {
  Toshiba: { label: "Toshiba", color: "bg-red-600" },
  Brother: { label: "Brother", color: "bg-blue-600" },
  Epson: { label: "Epson", color: "bg-indigo-600" },
};

interface PMKitManagerProps {
  brand: PMKitBrand;
}

export function PMKitManager({ brand }: PMKitManagerProps) {
  const { data: pmKits, isLoading, refetch } = usePMKits(brand);
  const createKit = useCreatePMKit();
  const updateKit = useUpdatePMKit();
  const deleteKit = useDeletePMKit();
  const autoAssociate = useAutoAssociateKits();

  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPrice, setEditPrice] = useState(0);
  const [editYield, setEditYield] = useState(0);
  
  // Form state per nuovo kit
  const [newKit, setNewKit] = useState<CreatePMKitData>({
    brand,
    kit_code: "",
    part_number: "",
    description: "",
    kit_category: "developer",
    dealer_price: 0,
    yield_mono: 100000,
  });

  const filteredKits = pmKits?.filter(kit => {
    const matchesSearch = kit.kit_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      kit.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      kit.part_number?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = categoryFilter === "all" || kit.kit_category === categoryFilter;
    return matchesSearch && matchesCategory;
  }) || [];

  const handleAddKit = async () => {
    await createKit.mutateAsync({ ...newKit, brand });
    setAddDialogOpen(false);
    setNewKit({
      brand,
      kit_code: "",
      part_number: "",
      description: "",
      kit_category: "developer",
      dealer_price: 0,
      yield_mono: 100000,
    });
  };

  const handleEditPrice = (kit: PMKit) => {
    setEditingId(kit.id);
    setEditPrice(kit.dealer_price);
    setEditYield(kit.yield_mono);
  };

  const handleSaveEdit = async (id: string) => {
    await updateKit.mutateAsync({
      id,
      dealer_price: editPrice,
      yield_mono: editYield,
    });
    setEditingId(null);
  };

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(value);

  const formatNumber = (value: number) =>
    new Intl.NumberFormat("it-IT").format(value);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const brandConfig = BRAND_CONFIG[brand];

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Wrench className="h-5 w-5" />
              Ricambi {brand}
            </CardTitle>
            <CardDescription>
              Gestisci i kit di manutenzione e ricambi {brand} con prezzi e durate
            </CardDescription>
          </div>
          <div className="flex gap-2">
            <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
              <DialogTrigger asChild>
                <Button className="gap-2">
                  <Plus className="h-4 w-4" />
                  Aggiungi Ricambio
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Nuovo Ricambio {brand}</DialogTitle>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>Codice</Label>
                      <Input
                        value={newKit.kit_code}
                        onChange={(e) => setNewKit({ ...newKit, kit_code: e.target.value })}
                        placeholder={brand === 'Brother' ? "DR-3400" : "DEV-KIT-5008A"}
                      />
                    </div>
                    <div>
                      <Label>Part Number</Label>
                      <Input
                        value={newKit.part_number}
                        onChange={(e) => setNewKit({ ...newKit, part_number: e.target.value })}
                        placeholder={brand === 'Brother' ? "DR3400" : "6LK72105000"}
                      />
                    </div>
                  </div>
                  <div>
                    <Label>Descrizione</Label>
                    <Input
                      value={newKit.description}
                      onChange={(e) => setNewKit({ ...newKit, description: e.target.value })}
                      placeholder="Kit sviluppo / Tamburo / Fusore..."
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>Categoria</Label>
                      <Select
                        value={newKit.kit_category}
                        onValueChange={(v) => setNewKit({ ...newKit, kit_category: v })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(CATEGORY_LABELS).map(([key, { label }]) => (
                            <SelectItem key={key} value={key}>{label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Prezzo (€)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        value={newKit.dealer_price}
                        onChange={(e) => setNewKit({ ...newKit, dealer_price: Number(e.target.value) })}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>Durata B/N (pagine)</Label>
                      <Input
                        type="number"
                        value={newKit.yield_mono}
                        onChange={(e) => setNewKit({ ...newKit, yield_mono: Number(e.target.value) })}
                      />
                    </div>
                    <div>
                      <Label>Durata Colore (pagine)</Label>
                      <Input
                        type="number"
                        value={newKit.yield_color || ""}
                        onChange={(e) => setNewKit({ ...newKit, yield_color: e.target.value ? Number(e.target.value) : undefined })}
                        placeholder="Opzionale"
                      />
                    </div>
                  </div>
                  <div>
                    <Label>Modelli Applicabili (separati da virgola)</Label>
                    <Input
                      value={newKit.applicable_models?.join(", ") || ""}
                      onChange={(e) => setNewKit({ 
                        ...newKit, 
                        applicable_models: e.target.value ? e.target.value.split(",").map(m => m.trim()) : undefined 
                      })}
                      placeholder={brand === 'Brother' ? "HL-L5100DN, MFC-L5750DW" : "e-STUDIO2508A, e-STUDIO3008A"}
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setAddDialogOpen(false)}>Annulla</Button>
                  <Button onClick={handleAddKit} disabled={!newKit.kit_code || createKit.isPending}>
                    {createKit.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                    Aggiungi
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Filtri */}
        <div className="flex items-center gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cerca ricambio..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Categoria" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tutte</SelectItem>
              {Object.entries(CATEGORY_LABELS).map(([key, { label }]) => (
                <SelectItem key={key} value={key}>{label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Tabella */}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Codice</TableHead>
              <TableHead>Categoria</TableHead>
              <TableHead>Descrizione</TableHead>
              <TableHead className="text-right">Prezzo</TableHead>
              <TableHead className="text-right">Durata</TableHead>
              <TableHead className="text-right">CPP</TableHead>
              <TableHead className="w-[100px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredKits.map((kit) => {
              const cpp = kit.dealer_price / kit.yield_mono;
              const categoryInfo = CATEGORY_LABELS[kit.kit_category] || { label: kit.kit_category, color: "bg-gray-100" };
              
              return (
                <TableRow key={kit.id}>
                  <TableCell className="font-medium">
                    <div>
                      <span>{kit.kit_code}</span>
                      {kit.part_number && (
                        <span className="block text-xs text-muted-foreground">{kit.part_number}</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge className={categoryInfo.color}>{categoryInfo.label}</Badge>
                  </TableCell>
                  <TableCell className="max-w-[200px] truncate" title={kit.description || ""}>
                    {kit.description}
                  </TableCell>
                  <TableCell className="text-right">
                    {editingId === kit.id ? (
                      <Input
                        type="number"
                        step="0.01"
                        value={editPrice}
                        onChange={(e) => setEditPrice(Number(e.target.value))}
                        className="w-24 text-right"
                        autoFocus
                      />
                    ) : (
                      <span 
                        className="cursor-pointer hover:text-primary"
                        onClick={() => handleEditPrice(kit)}
                      >
                        {formatCurrency(kit.dealer_price)}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {editingId === kit.id ? (
                      <Input
                        type="number"
                        value={editYield}
                        onChange={(e) => setEditYield(Number(e.target.value))}
                        className="w-24 text-right"
                      />
                    ) : (
                      <span>{(kit.yield_mono / 1000).toFixed(0)}K</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm">
                    €{cpp.toFixed(5)}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      {editingId === kit.id ? (
                        <>
                          <Button size="sm" variant="ghost" onClick={() => handleSaveEdit(kit.id)}>
                            <Save className="h-4 w-4" />
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                            <X className="h-4 w-4" />
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button size="sm" variant="ghost" onClick={() => handleEditPrice(kit)}>
                            <Edit2 className="h-4 w-4" />
                          </Button>
                          <Button 
                            size="sm" 
                            variant="ghost" 
                            className="text-destructive"
                            onClick={() => deleteKit.mutate(kit.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
            {filteredKits.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                  {pmKits?.length === 0 ? (
                    <div>
                      <p>Nessun ricambio {brand} configurato</p>
                      <p className="text-sm">Aggiungi i ricambi usando il pulsante sopra</p>
                    </div>
                  ) : (
                    "Nessun risultato trovato"
                  )}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

export function PMKitTabs() {
  return (
    <Tabs defaultValue="toshiba" className="w-full">
      <TabsList className="grid w-full grid-cols-3 max-w-lg">
        <TabsTrigger value="toshiba" className="gap-2">
          <div className="w-2 h-2 rounded-full bg-red-600" />
          PM-KIT Toshiba
        </TabsTrigger>
        <TabsTrigger value="brother" className="gap-2">
          <div className="w-2 h-2 rounded-full bg-blue-600" />
          Ricambi Brother
        </TabsTrigger>
        <TabsTrigger value="epson" className="gap-2">
          <div className="w-2 h-2 rounded-full bg-indigo-600" />
          Ricambi Epson
        </TabsTrigger>
      </TabsList>

      <TabsContent value="toshiba" className="mt-6">
        <PMKitManager brand="Toshiba" />
      </TabsContent>

      <TabsContent value="brother" className="mt-6">
        <PMKitManager brand="Brother" />
      </TabsContent>

      <TabsContent value="epson" className="mt-6">
        <PMKitManager brand="Epson" />
      </TabsContent>
    </Tabs>
  );
}
