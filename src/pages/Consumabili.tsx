import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Plus, Search, Package, Edit, Trash2, Copy, Droplets, Wand2,
} from "lucide-react";
import { toast } from "sonner";
import { detectConsumableType } from "@/lib/consumable-type-detector";

const BRANDS = ["Epson", "Brother", "Toshiba", "HP", "Kyocera", "Ricoh", "Canon", "Lexmark", "OKI", "Samsung", "Xerox", "Sharp", "Konica Minolta"];

const CONSUMABLE_TYPES = [
  { value: "toner_black", label: "Toner Nero" },
  { value: "toner_cyan", label: "Toner Ciano" },
  { value: "toner_magenta", label: "Toner Magenta" },
  { value: "toner_yellow", label: "Toner Giallo" },
  { value: "drum", label: "Tamburo" },
  { value: "drum_black", label: "Tamburo Nero" },
  { value: "drum_cyan", label: "Tamburo Ciano" },
  { value: "drum_magenta", label: "Tamburo Magenta" },
  { value: "drum_yellow", label: "Tamburo Giallo" },
  { value: "maintenance_kit", label: "Kit Manutenzione" },
  { value: "waste_toner", label: "Vaschetta Recupero" },
  { value: "fuser", label: "Fusore" },
  { value: "belt", label: "Cinghia Trasferimento" },
  { value: "ink_black", label: "Inchiostro Nero" },
  { value: "ink_cyan", label: "Inchiostro Ciano" },
  { value: "ink_magenta", label: "Inchiostro Magenta" },
  { value: "ink_yellow", label: "Inchiostro Giallo" },
];

const COLOR_MAP: Record<string, string> = {
  toner_black: "bg-gray-900", toner_cyan: "bg-cyan-500", toner_magenta: "bg-pink-500", toner_yellow: "bg-yellow-400",
  ink_black: "bg-gray-900", ink_cyan: "bg-cyan-500", ink_magenta: "bg-pink-500", ink_yellow: "bg-yellow-400",
  drum: "bg-purple-500", drum_black: "bg-gray-700", drum_cyan: "bg-cyan-600", drum_magenta: "bg-pink-600", drum_yellow: "bg-yellow-500",
  maintenance_kit: "bg-orange-500", waste_toner: "bg-green-600", fuser: "bg-red-500", belt: "bg-blue-500",
};

interface ConsumableSpec {
  id: string;
  company_id: string;
  brand: string;
  part_number: string;
  consumable_type: string;
  color: string | null;
  description: string | null;
  yield_pages: number | null;
  reference_coverage_percent: number;
  compatible_models: string[];
  snmp_codes: string[];
  purchase_price: number | null;
  sale_price: number | null;
  supplier: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

const emptyForm = {
  brand: "", part_number: "", consumable_type: "toner_black", color: "",
  description: "", yield_pages: "", reference_coverage_percent: "5",
  compatible_models: "", snmp_codes: "", purchase_price: "", sale_price: "", supplier: "", notes: "", is_active: true,
};

export default function Consumabili() {
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [selectedBrand, setSelectedBrand] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [typeManuallySet, setTypeManuallySet] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const { data: consumables = [], isLoading } = useQuery({
    queryKey: ["consumable-specifications", currentCompany?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("consumable_specifications")
        .select("*")
        .or(`company_id.eq.${currentCompany!.id},company_id.is.null`)
        .order("brand", { ascending: true })
        .order("part_number", { ascending: true });
      if (error) throw error;
      return data as ConsumableSpec[];
    },
    enabled: !!currentCompany?.id,
  });

  const saveMutation = useMutation({
    mutationFn: async (values: typeof form) => {
      const payload = {
        company_id: currentCompany!.id,
        brand: values.brand,
        part_number: values.part_number,
        consumable_type: values.consumable_type,
        color: values.color || null,
        description: values.description || null,
        yield_pages: values.yield_pages ? parseInt(values.yield_pages) : null,
        reference_coverage_percent: parseFloat(values.reference_coverage_percent) || 5,
        compatible_models: values.compatible_models ? values.compatible_models.split(",").map(s => s.trim()).filter(Boolean) : [],
        snmp_codes: values.snmp_codes ? values.snmp_codes.split(",").map(s => s.trim()).filter(Boolean) : [],
        purchase_price: values.purchase_price ? parseFloat(values.purchase_price) : null,
        sale_price: values.sale_price ? parseFloat(values.sale_price) : null,
        supplier: values.supplier || null,
        notes: values.notes || null,
        is_active: values.is_active,
      };
      if (editingId) {
        const { error } = await supabase.from("consumable_specifications").update(payload).eq("id", editingId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("consumable_specifications").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(editingId ? "Consumabile aggiornato" : "Consumabile creato");
      queryClient.invalidateQueries({ queryKey: ["consumable-specifications"] });
      setDialogOpen(false);
      setEditingId(null);
      setForm(emptyForm);
    },
    onError: (err: any) => toast.error("Errore: " + err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("consumable_specifications").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Consumabile eliminato");
      queryClient.invalidateQueries({ queryKey: ["consumable-specifications"] });
      setDeleteConfirm(null);
    },
    onError: (err: any) => toast.error("Errore: " + err.message),
  });

  const brands = useMemo(() => {
    const set = new Set(consumables.map(c => c.brand));
    return Array.from(set).sort();
  }, [consumables]);

  const filtered = useMemo(() => {
    return consumables.filter(c => {
      if (selectedBrand !== "all" && c.brand !== selectedBrand) return false;
      if (search) {
        const q = search.toLowerCase();
        return c.part_number.toLowerCase().includes(q) ||
          c.description?.toLowerCase().includes(q) ||
          c.brand.toLowerCase().includes(q) ||
          c.compatible_models?.some(m => m.toLowerCase().includes(q)) ||
          c.snmp_codes?.some(s => s.toLowerCase().includes(q));
      }
      return true;
    });
  }, [consumables, selectedBrand, search]);

  const openEdit = (c: ConsumableSpec) => {
    setEditingId(c.id);
    setTypeManuallySet(true); // existing record: don't auto-overwrite
    setForm({
      brand: c.brand,
      part_number: c.part_number,
      consumable_type: c.consumable_type,
      color: c.color || "",
      description: c.description || "",
      yield_pages: c.yield_pages?.toString() || "",
      reference_coverage_percent: c.reference_coverage_percent.toString(),
      compatible_models: c.compatible_models?.join(", ") || "",
      snmp_codes: c.snmp_codes?.join(", ") || "",
      purchase_price: c.purchase_price?.toString() || "",
      sale_price: c.sale_price?.toString() || "",
      supplier: c.supplier || "",
      notes: c.notes || "",
      is_active: c.is_active,
    });
    setDialogOpen(true);
  };

  const openNew = (brand?: string) => {
    setEditingId(null);
    setTypeManuallySet(false);
    setForm({ ...emptyForm, brand: brand || "" });
    setDialogOpen(true);
  };

  const duplicate = (c: ConsumableSpec) => {
    setEditingId(null);
    setTypeManuallySet(true); // duplicated record already has a known type
    setForm({
      brand: c.brand,
      part_number: c.part_number + "-COPY",
      consumable_type: c.consumable_type,
      color: c.color || "",
      description: c.description || "",
      yield_pages: c.yield_pages?.toString() || "",
      reference_coverage_percent: c.reference_coverage_percent.toString(),
      compatible_models: c.compatible_models?.join(", ") || "",
      snmp_codes: c.snmp_codes?.join(", ") || "",
      purchase_price: c.purchase_price?.toString() || "",
      sale_price: c.sale_price?.toString() || "",
      supplier: c.supplier || "",
      notes: c.notes || "",
      is_active: c.is_active,
    });
    setDialogOpen(true);
  };

  // Apply detection now (used by the "Rileva" button and by part_number/description handlers).
  const applyDetection = (partNumber: string, description: string, force = false) => {
    if (!force && typeManuallySet) return;
    const result = detectConsumableType(partNumber, description);
    if (!result.type) return;
    setForm(f => ({
      ...f,
      consumable_type: result.type!,
      color: f.color || result.color || "",
    }));
  };

  const getTypeLabel = (type: string) => CONSUMABLE_TYPES.find(t => t.value === type)?.label || type;

  const tabBrands = brands.length > 0 ? brands : BRANDS.slice(0, 5);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Droplets className="h-6 w-6 text-primary" />
            Consumabili
          </h1>
          <p className="text-sm text-muted-foreground">Gestione toner, tamburi, kit manutenzione e consumabili per marca</p>
        </div>
        <Button onClick={() => openNew()} className="gap-2">
          <Plus className="h-4 w-4" /> Nuovo Consumabile
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Cerca per codice, descrizione, modello..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card><CardContent className="pt-4 pb-3 text-center">
          <div className="text-2xl font-bold">{consumables.length}</div>
          <div className="text-xs text-muted-foreground">Totale</div>
        </CardContent></Card>
        <Card><CardContent className="pt-4 pb-3 text-center">
          <div className="text-2xl font-bold">{brands.length}</div>
          <div className="text-xs text-muted-foreground">Marchi</div>
        </CardContent></Card>
        <Card><CardContent className="pt-4 pb-3 text-center">
          <div className="text-2xl font-bold">{consumables.filter(c => c.yield_pages).length}</div>
          <div className="text-xs text-muted-foreground">Con resa</div>
        </CardContent></Card>
        <Card><CardContent className="pt-4 pb-3 text-center">
          <div className="text-2xl font-bold">{consumables.filter(c => !c.is_active).length}</div>
          <div className="text-xs text-muted-foreground">Disattivi</div>
        </CardContent></Card>
      </div>

      {/* Tabs by brand */}
      <Tabs value={selectedBrand} onValueChange={setSelectedBrand}>
        <TabsList className="flex-wrap h-auto gap-1">
          <TabsTrigger value="all">Tutti</TabsTrigger>
          {tabBrands.map(b => (
            <TabsTrigger key={b} value={b} className="gap-1">
              {b}
              <Badge variant="secondary" className="ml-1 text-xs px-1.5 py-0">
                {consumables.filter(c => c.brand === b).length}
              </Badge>
            </TabsTrigger>
          ))}
        </TabsList>

        {/* Table */}
        <Card className="mt-4">
          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-6 space-y-3">
                {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
              </div>
            ) : filtered.length === 0 ? (
              <div className="p-12 text-center text-muted-foreground">
                <Package className="h-12 w-12 mx-auto mb-3 opacity-40" />
                <p className="font-medium">Nessun consumabile trovato</p>
                <p className="text-sm mt-1">Aggiungi il primo consumabile per questa marca</p>
                <Button variant="outline" className="mt-4 gap-2" onClick={() => openNew(selectedBrand !== "all" ? selectedBrand : undefined)}>
                  <Plus className="h-4 w-4" /> Aggiungi
                </Button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tipo</TableHead>
                      <TableHead>Marca</TableHead>
                      <TableHead>Part Number</TableHead>
                      <TableHead>Descrizione</TableHead>
                      <TableHead className="text-right">Resa (pag)</TableHead>
                      <TableHead className="text-right">Cop. Rif.</TableHead>
                      <TableHead>Modelli</TableHead>
                      <TableHead className="text-right">Prezzo Acq.</TableHead>
                      <TableHead className="text-right">Prezzo Vend.</TableHead>
                      <TableHead>Stato</TableHead>
                      <TableHead className="text-right">Azioni</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map(c => (
                      <TableRow key={c.id} className="cursor-pointer hover:bg-muted/50" onClick={() => openEdit(c)}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <div className={`w-3 h-3 rounded-full ${COLOR_MAP[c.consumable_type] || "bg-gray-400"}`} />
                            <span className="text-xs">{getTypeLabel(c.consumable_type)}</span>
                          </div>
                        </TableCell>
                        <TableCell className="font-medium">{c.brand}</TableCell>
                        <TableCell><code className="text-xs bg-muted px-1.5 py-0.5 rounded">{c.part_number}</code></TableCell>
                        <TableCell className="max-w-[200px] truncate text-sm">{c.description || "-"}</TableCell>
                        <TableCell className="text-right font-mono">{c.yield_pages?.toLocaleString("it-IT") || "-"}</TableCell>
                        <TableCell className="text-right">{c.reference_coverage_percent}%</TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1 max-w-[150px]">
                            {c.compatible_models?.slice(0, 2).map(m => (
                              <Badge key={m} variant="outline" className="text-[10px] px-1">{m}</Badge>
                            ))}
                            {(c.compatible_models?.length || 0) > 2 && (
                              <Badge variant="secondary" className="text-[10px] px-1">+{c.compatible_models!.length - 2}</Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm">
                          {c.purchase_price ? `€${c.purchase_price.toFixed(2)}` : "-"}
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm">
                          {c.sale_price ? `€${c.sale_price.toFixed(2)}` : "-"}
                        </TableCell>
                        <TableCell>
                          <Badge variant={c.is_active ? "default" : "secondary"}>
                            {c.is_active ? "Attivo" : "Disattivo"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1" onClick={e => e.stopPropagation()}>
                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(c)}>
                              <Edit className="h-3.5 w-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => duplicate(c)}>
                              <Copy className="h-3.5 w-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeleteConfirm(c.id)}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </Tabs>

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={o => { if (!o) { setDialogOpen(false); setEditingId(null); setForm(emptyForm); } }}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingId ? "Modifica Consumabile" : "Nuovo Consumabile"}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Marca *</Label>
              <Select value={form.brand} onValueChange={v => setForm(f => ({ ...f, brand: v }))}>
                <SelectTrigger><SelectValue placeholder="Seleziona marca" /></SelectTrigger>
                <SelectContent>
                  {BRANDS.map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Part Number *</Label>
              <Input
                value={form.part_number}
                onChange={e => {
                  const v = e.target.value;
                  setForm(f => ({ ...f, part_number: v }));
                  applyDetection(v, form.description);
                }}
                placeholder="es. T8871, TN-2420"
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Tipo Consumabile *</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-xs gap-1"
                  onClick={() => {
                    const result = detectConsumableType(form.part_number, form.description);
                    if (!result.type) {
                      toast.warning("Impossibile rilevare il tipo. Controlla part number e descrizione.");
                      return;
                    }
                    setForm(f => ({
                      ...f,
                      consumable_type: result.type!,
                      color: result.color || f.color,
                    }));
                    setTypeManuallySet(false);
                    toast.success(`Tipo rilevato: ${CONSUMABLE_TYPES.find(t => t.value === result.type)?.label}`);
                  }}
                >
                  <Wand2 className="h-3 w-3" /> Rileva
                </Button>
              </div>
              <Select
                value={form.consumable_type}
                onValueChange={v => {
                  setForm(f => ({ ...f, consumable_type: v }));
                  setTypeManuallySet(true);
                }}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CONSUMABLE_TYPES.map(t => (
                    <SelectItem key={t.value} value={t.value}>
                      <div className="flex items-center gap-2">
                        <div className={`w-2.5 h-2.5 rounded-full ${COLOR_MAP[t.value] || "bg-gray-400"}`} />
                        {t.label}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Resa Dichiarata (pagine)</Label>
              <Input type="number" value={form.yield_pages} onChange={e => setForm(f => ({ ...f, yield_pages: e.target.value }))} placeholder="es. 10000" />
            </div>
            <div className="space-y-2">
              <Label>Copertura di Riferimento (%)</Label>
              <Input type="number" step="0.5" value={form.reference_coverage_percent} onChange={e => setForm(f => ({ ...f, reference_coverage_percent: e.target.value }))} placeholder="5" />
            </div>
            <div className="space-y-2">
              <Label>Colore</Label>
              <Input value={form.color} onChange={e => setForm(f => ({ ...f, color: e.target.value }))} placeholder="es. nero, ciano" />
            </div>
            <div className="col-span-2 space-y-2">
              <Label>Descrizione</Label>
              <Input
                value={form.description}
                onChange={e => {
                  const v = e.target.value;
                  setForm(f => ({ ...f, description: v }));
                  applyDetection(form.part_number, v);
                }}
                placeholder="es. Black Ink Cartridge T8871"
              />
            </div>
            <div className="col-span-2 space-y-2">
              <Label>Modelli Compatibili (separati da virgola)</Label>
              <Input value={form.compatible_models} onChange={e => setForm(f => ({ ...f, compatible_models: e.target.value }))} placeholder="es. WF-C17590, WF-C20590" />
            </div>
            <div className="col-span-2 space-y-2">
              <Label>Codici SNMP Agent (separati da virgola)</Label>
              <Input value={form.snmp_codes} onChange={e => setForm(f => ({ ...f, snmp_codes: e.target.value }))} placeholder="es. TN3480, TN-3480, TN3480XL" />
              <p className="text-xs text-muted-foreground">Codici rilevati dall'agent SNMP (supply_description) per il match automatico con i toner installati</p>
            </div>
            <div className="space-y-2">
              <Label>Prezzo Acquisto (€)</Label>
              <Input type="number" step="0.01" value={form.purchase_price} onChange={e => setForm(f => ({ ...f, purchase_price: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>Prezzo Vendita (€)</Label>
              <Input type="number" step="0.01" value={form.sale_price} onChange={e => setForm(f => ({ ...f, sale_price: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>Fornitore</Label>
              <Input value={form.supplier} onChange={e => setForm(f => ({ ...f, supplier: e.target.value }))} />
            </div>
            <div className="flex items-center gap-3 pt-6">
              <Switch checked={form.is_active} onCheckedChange={v => setForm(f => ({ ...f, is_active: v }))} />
              <Label>Attivo</Label>
            </div>
            <div className="col-span-2 space-y-2">
              <Label>Note</Label>
              <Textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Annulla</Button>
            <Button onClick={() => saveMutation.mutate(form)} disabled={!form.brand || !form.part_number || saveMutation.isPending}>
              {saveMutation.isPending ? "Salvataggio..." : editingId ? "Aggiorna" : "Crea"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <Dialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Conferma eliminazione</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Vuoi eliminare questo consumabile? L'azione non è reversibile.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirm(null)}>Annulla</Button>
            <Button variant="destructive" onClick={() => deleteConfirm && deleteMutation.mutate(deleteConfirm)} disabled={deleteMutation.isPending}>
              Elimina
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
