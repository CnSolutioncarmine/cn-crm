import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { DPIType, DPI_CATEGORIES, useCreateDPIType, useUpdateDPIType } from "@/hooks/useDPI";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companyId: string;
  editItem?: DPIType | null;
}

export function DPITypeDialog({ open, onOpenChange, companyId, editItem }: Props) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState("altro");
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [sku, setSku] = useState("");
  const [defaultCondition, setDefaultCondition] = useState("nuovo");
  const [requiresExpiry, setRequiresExpiry] = useState(false);
  const [requiresSerial, setRequiresSerial] = useState(false);
  const [validityMonths, setValidityMonths] = useState("");
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");

  const createMut = useCreateDPIType();
  const updateMut = useUpdateDPIType();

  useEffect(() => {
    if (editItem) {
      setName(editItem.name);
      setCategory(editItem.category);
      setBrand(editItem.brand || "");
      setModel(editItem.model || "");
      setSku(editItem.sku || "");
      setDefaultCondition(editItem.default_condition || "nuovo");
      setRequiresExpiry(editItem.requires_expiry);
      setRequiresSerial(editItem.requires_serial ?? false);
      setValidityMonths(editItem.validity_months?.toString() || "");
      setDescription(editItem.description || "");
      setNotes(editItem.notes || "");
    } else {
      setName(""); setCategory("altro"); setBrand(""); setModel(""); setSku("");
      setDefaultCondition("nuovo"); setRequiresExpiry(false); setRequiresSerial(false);
      setValidityMonths(""); setDescription(""); setNotes("");
    }
  }, [editItem, open]);

  const handleSubmit = () => {
    const payload = {
      company_id: companyId,
      name,
      category,
      brand: brand || null,
      model: model || null,
      sku: sku || null,
      default_condition: defaultCondition,
      requires_expiry: requiresExpiry,
      requires_serial: requiresSerial,
      validity_months: requiresExpiry && validityMonths ? parseInt(validityMonths) : null,
      description: description || null,
      notes: notes || null,
    };
    if (editItem) {
      updateMut.mutate({ id: editItem.id, ...payload }, { onSuccess: () => onOpenChange(false) });
    } else {
      createMut.mutate(payload, { onSuccess: () => onOpenChange(false) });
    }
  };

  // Show serial-related fields for categories that commonly have serial numbers
  const showSerialHint = ["informatica", "telefonia", "veicoli"].includes(category);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editItem ? "Modifica Dotazione" : "Nuova Dotazione"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Nome *</Label>
            <Input value={name} onChange={e => setName(e.target.value)} placeholder="Es. Scarpe antinfortunistiche, Notebook Dell, iPhone 15" />
          </div>
          <div>
            <Label>Categoria *</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(DPI_CATEGORIES).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Marca</Label>
              <Input value={brand} onChange={e => setBrand(e.target.value)} placeholder="Es. Dell, Apple, 3M" />
            </div>
            <div>
              <Label>Modello</Label>
              <Input value={model} onChange={e => setModel(e.target.value)} placeholder="Es. Latitude 5540" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>SKU / Codice</Label>
              <Input value={sku} onChange={e => setSku(e.target.value)} placeholder="Codice prodotto" />
            </div>
            <div>
              <Label>Condizione Default</Label>
              <Select value={defaultCondition} onValueChange={setDefaultCondition}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="nuovo">Nuovo</SelectItem>
                  <SelectItem value="ricondizionato">Ricondizionato</SelectItem>
                  <SelectItem value="usato">Usato</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
            <Switch checked={requiresSerial} onCheckedChange={setRequiresSerial} />
            <div>
              <Label>Richiede Matricola / S/N</Label>
              {showSerialHint && !requiresSerial && (
                <p className="text-xs text-muted-foreground">Consigliato per questa categoria</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
            <Switch checked={requiresExpiry} onCheckedChange={setRequiresExpiry} />
            <Label>Ha scadenza</Label>
          </div>
          {requiresExpiry && (
            <div>
              <Label>Validità (mesi)</Label>
              <Input type="number" value={validityMonths} onChange={e => setValidityMonths(e.target.value)} placeholder="12" />
            </div>
          )}

          <div>
            <Label>Descrizione</Label>
            <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Descrizione dettagliata della dotazione..." rows={2} />
          </div>
          <div>
            <Label>Note</Label>
            <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} />
          </div>
          <Button onClick={handleSubmit} disabled={!name || createMut.isPending || updateMut.isPending} className="w-full">
            {editItem ? "Salva Modifiche" : "Crea Dotazione"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
