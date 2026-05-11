import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, ShieldCheck, Search } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";

interface WarrantyForm {
  name: string;
  description: string;
  duration_months: number;
  cost: number;
  warranty_type: string;
  applicable_model_ids: string[];
  applicable_brands: string[];
  applicable_device_types: string[];
  is_active: boolean;
}

const emptyForm: WarrantyForm = {
  name: "",
  description: "",
  duration_months: 12,
  cost: 0,
  warranty_type: "standard",
  applicable_model_ids: [],
  applicable_brands: [],
  applicable_device_types: [],
  is_active: true,
};

const WARRANTY_TYPES = [
  { value: "standard", label: "Standard" },
  { value: "estesa", label: "Estesa" },
  { value: "on_site", label: "On-Site" },
  { value: "premium", label: "Premium" },
];

const DEVICE_TYPES = [
  { value: "printing", label: "Stampante / MFP" },
  { value: "computing", label: "Computer" },
  { value: "networking", label: "Networking" },
  { value: "other", label: "Altro" },
];

export default function GaranzieVendita() {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<WarrantyForm>(emptyForm);
  const [search, setSearch] = useState("");
  const [modelSearch, setModelSearch] = useState("");

  const { data: warranties = [], isLoading } = useQuery({
    queryKey: ["warranties"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("warranties")
        .select("*")
        .order("sort_order", { ascending: true });
      if (error) throw error;
      return data;
    },
  });

  const { data: machineModels = [] } = useQuery({
    queryKey: ["machine_models_for_warranties"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("machine_models")
        .select("id, brand, model, device_type")
        .order("brand")
        .order("model");
      if (error) throw error;
      return data;
    },
  });

  const brands = [...new Set(machineModels.map((m) => m.brand).filter(Boolean))].sort();

  const saveMutation = useMutation({
    mutationFn: async (w: WarrantyForm & { id?: string }) => {
      const payload = {
        name: w.name,
        description: w.description || null,
        duration_months: w.duration_months,
        cost: w.cost,
        warranty_type: w.warranty_type,
        applicable_model_ids: w.applicable_model_ids,
        applicable_brands: w.applicable_brands,
        applicable_device_types: w.applicable_device_types,
        is_active: w.is_active,
      };
      if (w.id) {
        const { error } = await supabase.from("warranties").update(payload).eq("id", w.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("warranties").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["warranties"] });
      toast.success(editingId ? "Garanzia aggiornata" : "Garanzia creata");
      closeDialog();
    },
    onError: () => toast.error("Errore nel salvataggio"),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("warranties").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["warranties"] });
      toast.success("Garanzia eliminata");
    },
    onError: () => toast.error("Errore nell'eliminazione"),
  });

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEdit = (w: any) => {
    setEditingId(w.id);
    setForm({
      name: w.name,
      description: w.description || "",
      duration_months: w.duration_months,
      cost: Number(w.cost),
      warranty_type: w.warranty_type,
      applicable_model_ids: w.applicable_model_ids || [],
      applicable_brands: w.applicable_brands || [],
      applicable_device_types: w.applicable_device_types || [],
      is_active: w.is_active,
    });
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setEditingId(null);
    setForm(emptyForm);
    setModelSearch("");
  };

  const handleSave = () => {
    if (!form.name.trim()) {
      toast.error("Inserisci un nome per la garanzia");
      return;
    }
    saveMutation.mutate({ ...form, id: editingId || undefined });
  };

  const toggleModelId = (id: string) => {
    setForm((prev) => ({
      ...prev,
      applicable_model_ids: prev.applicable_model_ids.includes(id)
        ? prev.applicable_model_ids.filter((x) => x !== id)
        : [...prev.applicable_model_ids, id],
    }));
  };

  const toggleBrand = (brand: string) => {
    setForm((prev) => ({
      ...prev,
      applicable_brands: prev.applicable_brands.includes(brand)
        ? prev.applicable_brands.filter((x) => x !== brand)
        : [...prev.applicable_brands, brand],
    }));
  };

  const toggleDeviceType = (dt: string) => {
    setForm((prev) => ({
      ...prev,
      applicable_device_types: prev.applicable_device_types.includes(dt)
        ? prev.applicable_device_types.filter((x) => x !== dt)
        : [...prev.applicable_device_types, dt],
    }));
  };

  const filtered = warranties.filter(
    (w: any) =>
      w.name.toLowerCase().includes(search.toLowerCase()) ||
      (w.description || "").toLowerCase().includes(search.toLowerCase())
  );

  const filteredModelsForDialog = machineModels.filter(
    (m) =>
      !modelSearch ||
      `${m.brand} ${m.model}`.toLowerCase().includes(modelSearch.toLowerCase())
  );

  const getModelLabel = (id: string) => {
    const m = machineModels.find((x) => x.id === id);
    return m ? `${m.brand} ${m.model}` : id;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Garanzie</h1>
          <p className="text-muted-foreground">
            Gestisci le garanzie disponibili per le commissioni di vendita
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4 mr-2" />
          Nuova Garanzia
        </Button>
      </div>

      <div className="max-w-sm">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Cerca garanzia..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground">Caricamento...</p>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <ShieldCheck className="h-12 w-12 mx-auto mb-4 opacity-30" />
            <p>Nessuna garanzia configurata</p>
            <p className="text-sm">Crea la prima garanzia per poterla associare alle commissioni</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((w: any) => (
            <Card key={w.id} className={!w.is_active ? "opacity-60" : ""}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-primary" />
                    <CardTitle className="text-base">{w.name}</CardTitle>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(w)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive"
                      onClick={() => {
                        if (confirm("Eliminare questa garanzia?")) deleteMutation.mutate(w.id);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                {w.description && <p className="text-sm text-muted-foreground">{w.description}</p>}
                <div className="flex flex-wrap gap-2">
                  <Badge variant="secondary">{w.duration_months} mesi</Badge>
                  <Badge variant="outline">
                    {WARRANTY_TYPES.find((t) => t.value === w.warranty_type)?.label || w.warranty_type}
                  </Badge>
                  <Badge variant={w.cost > 0 ? "default" : "secondary"}>
                    {w.cost > 0 ? `€${Number(w.cost).toFixed(2)}` : "Inclusa"}
                  </Badge>
                  {!w.is_active && <Badge variant="destructive">Disattivata</Badge>}
                </div>
                {((w.applicable_brands?.length || 0) > 0 || (w.applicable_device_types?.length || 0) > 0) && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {(w.applicable_brands || []).map((b: string) => (
                      <Badge key={b} variant="outline" className="text-[10px]">{b}</Badge>
                    ))}
                    {(w.applicable_device_types || []).map((dt: string) => (
                      <Badge key={dt} variant="outline" className="text-[10px]">
                        {DEVICE_TYPES.find((d) => d.value === dt)?.label || dt}
                      </Badge>
                    ))}
                  </div>
                )}
                {(w.applicable_model_ids?.length || 0) > 0 && (
                  <p className="text-xs text-muted-foreground">
                    {w.applicable_model_ids.length} modell{w.applicable_model_ids.length === 1 ? "o" : "i"} abbinato/i
                  </p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Dialog */}
      <Dialog open={dialogOpen} onOpenChange={(o) => !o && closeDialog()}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingId ? "Modifica Garanzia" : "Nuova Garanzia"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Nome *</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Es. Garanzia Estesa 36 mesi" />
            </div>
            <div>
              <Label>Descrizione</Label>
              <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} placeholder="Descrizione della garanzia..." />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Durata (mesi)</Label>
                <Input type="number" value={form.duration_months} onChange={(e) => setForm({ ...form, duration_months: parseInt(e.target.value) || 0 })} />
              </div>
              <div>
                <Label>Costo €</Label>
                <Input type="number" step="0.01" value={form.cost} onChange={(e) => setForm({ ...form, cost: parseFloat(e.target.value) || 0 })} />
              </div>
            </div>
            <div>
              <Label>Tipo</Label>
              <Select value={form.warranty_type} onValueChange={(v) => setForm({ ...form, warranty_type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {WARRANTY_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Device types */}
            <div>
              <Label className="text-sm font-medium">Categorie dispositivo</Label>
              <div className="flex flex-wrap gap-2 mt-1">
                {DEVICE_TYPES.map((dt) => (
                  <label key={dt.value} className="flex items-center gap-1.5 cursor-pointer">
                    <Checkbox
                      checked={form.applicable_device_types.includes(dt.value)}
                      onCheckedChange={() => toggleDeviceType(dt.value)}
                    />
                    <span className="text-sm">{dt.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Brands */}
            {brands.length > 0 && (
              <div>
                <Label className="text-sm font-medium">Marchi</Label>
                <div className="flex flex-wrap gap-2 mt-1">
                  {brands.map((b) => (
                    <label key={b} className="flex items-center gap-1.5 cursor-pointer">
                      <Checkbox
                        checked={form.applicable_brands.includes(b)}
                        onCheckedChange={() => toggleBrand(b)}
                      />
                      <span className="text-sm">{b}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Models */}
            <div>
              <Label className="text-sm font-medium">Modelli specifici (opzionale)</Label>
              {form.applicable_model_ids.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1 mb-2">
                  {form.applicable_model_ids.map((id) => (
                    <Badge key={id} variant="secondary" className="text-xs cursor-pointer" onClick={() => toggleModelId(id)}>
                      {getModelLabel(id)} ✕
                    </Badge>
                  ))}
                </div>
              )}
              <div className="relative">
                <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder="Cerca modello..."
                  value={modelSearch}
                  onChange={(e) => setModelSearch(e.target.value)}
                  className="pl-8 h-8 text-sm"
                />
              </div>
              {modelSearch && (
                <div className="border rounded-md max-h-32 overflow-y-auto mt-1">
                  {filteredModelsForDialog.slice(0, 20).map((m) => (
                    <div
                      key={m.id}
                      className="px-3 py-1.5 text-sm cursor-pointer hover:bg-accent flex items-center gap-2"
                      onClick={() => { toggleModelId(m.id); setModelSearch(""); }}
                    >
                      <Checkbox checked={form.applicable_model_ids.includes(m.id)} />
                      <span>{m.brand} {m.model}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Active */}
            <div className="flex items-center gap-2">
              <Switch checked={form.is_active} onCheckedChange={(v) => setForm({ ...form, is_active: v })} />
              <Label>Attiva</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeDialog}>Annulla</Button>
            <Button onClick={handleSave} disabled={saveMutation.isPending}>
              {saveMutation.isPending ? "Salvataggio..." : editingId ? "Aggiorna" : "Crea"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
