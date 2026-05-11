import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Plus, Trash2, ArrowUp, ArrowDown, Save, Loader2, ClipboardCheck, RotateCcw 
} from "lucide-react";
import { useChecklistTemplates, useUpsertChecklistItems } from "@/hooks/useChecklistTemplates";
import { toast } from "sonner";

const TICKET_TYPES = [
  { value: "guasto", label: "Guasto" },
  { value: "manutenzione", label: "Manutenzione" },
  { value: "installazione", label: "Installazione" },
  { value: "ritiro_toner", label: "Ritiro Toner" },
  { value: "consegna_toner", label: "Consegna Toner" },
  { value: "consulenza", label: "Consulenza" },
];

// Same defaults from TecnicoChecklist for "populate from defaults"
const defaultChecklists: Record<string, { item_id: string; label: string; is_required: boolean }[]> = {
  guasto: [
    { item_id: "safety", label: "Verificato sicurezza area di lavoro", is_required: true },
    { item_id: "power", label: "Macchina spenta e scollegata", is_required: true },
    { item_id: "customer", label: "Cliente informato dell'intervento", is_required: true },
    { item_id: "tools", label: "Attrezzatura necessaria disponibile", is_required: true },
    { item_id: "backup", label: "Verificato backup dati (se applicabile)", is_required: false },
    { item_id: "symptoms", label: "Sintomi del guasto verificati con cliente", is_required: true },
  ],
  manutenzione: [
    { item_id: "safety", label: "Verificato sicurezza area di lavoro", is_required: true },
    { item_id: "power", label: "Macchina spenta e scollegata", is_required: true },
    { item_id: "customer", label: "Cliente informato dell'intervento", is_required: true },
    { item_id: "tools", label: "Attrezzatura per manutenzione disponibile", is_required: true },
    { item_id: "consumables", label: "Consumabili di ricambio pronti", is_required: false },
    { item_id: "counters", label: "Contatori rilevati prima dell'intervento", is_required: true },
  ],
  installazione: [
    { item_id: "safety", label: "Verificato sicurezza area di lavoro", is_required: true },
    { item_id: "site", label: "Sito di installazione idoneo", is_required: true },
    { item_id: "power", label: "Alimentazione elettrica disponibile", is_required: true },
    { item_id: "network", label: "Connessione di rete disponibile (se richiesta)", is_required: false },
    { item_id: "customer", label: "Cliente presente per istruzioni", is_required: true },
    { item_id: "accessories", label: "Tutti gli accessori presenti", is_required: true },
  ],
  ritiro_toner: [
    { item_id: "customer", label: "Cliente contattato per ritiro", is_required: true },
    { item_id: "packaging", label: "Materiale per imballaggio pronto", is_required: false },
    { item_id: "list", label: "Lista materiale da ritirare verificata", is_required: true },
  ],
  consegna_toner: [
    { item_id: "customer", label: "Cliente contattato per consegna", is_required: true },
    { item_id: "materials", label: "Materiale da consegnare verificato", is_required: true },
    { item_id: "document", label: "Documento di consegna preparato", is_required: false },
  ],
  consulenza: [
    { item_id: "customer", label: "Appuntamento confermato con cliente", is_required: true },
    { item_id: "docs", label: "Documentazione necessaria preparata", is_required: false },
    { item_id: "requirements", label: "Requisiti cliente verificati", is_required: true },
  ],
};

interface EditableItem {
  item_id: string;
  label: string;
  is_required: boolean;
  sort_order: number;
}

function TicketTypeEditor({ ticketType }: { ticketType: string }) {
  const { data: templates = [], isLoading } = useChecklistTemplates(ticketType);
  const upsert = useUpsertChecklistItems();
  const [items, setItems] = useState<EditableItem[] | null>(null);
  const [dirty, setDirty] = useState(false);

  // Use local state if editing, otherwise DB data
  const currentItems: EditableItem[] = items ?? templates.map(t => ({
    item_id: t.item_id,
    label: t.label,
    is_required: t.is_required,
    sort_order: t.sort_order,
  }));

  const updateItems = (newItems: EditableItem[]) => {
    setItems(newItems);
    setDirty(true);
  };

  const addItem = () => {
    const id = `item_${Date.now()}`;
    updateItems([...currentItems, { item_id: id, label: "", is_required: false, sort_order: currentItems.length }]);
  };

  const removeItem = (index: number) => {
    updateItems(currentItems.filter((_, i) => i !== index).map((item, i) => ({ ...item, sort_order: i })));
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    const newIndex = index + direction;
    if (newIndex < 0 || newIndex >= currentItems.length) return;
    const arr = [...currentItems];
    [arr[index], arr[newIndex]] = [arr[newIndex], arr[index]];
    updateItems(arr.map((item, i) => ({ ...item, sort_order: i })));
  };

  const updateField = (index: number, field: keyof EditableItem, value: any) => {
    updateItems(currentItems.map((item, i) => i === index ? { ...item, [field]: value } : item));
  };

  const loadDefaults = () => {
    const defaults = defaultChecklists[ticketType] || [];
    updateItems(defaults.map((d, i) => ({ ...d, sort_order: i })));
  };

  const handleSave = async () => {
    const validItems = currentItems.filter(i => i.label.trim());
    try {
      await upsert.mutateAsync({ ticketType, items: validItems });
      setDirty(false);
      setItems(null);
      toast.success("Checklist salvata");
    } catch {
      toast.error("Errore nel salvataggio");
    }
  };

  if (isLoading) {
    return <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Badge variant="outline">{currentItems.length} voci</Badge>
          {dirty && <Badge variant="secondary">Modifiche non salvate</Badge>}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={loadDefaults}>
            <RotateCcw className="h-4 w-4 mr-1" />
            Carica Default
          </Button>
          <Button variant="outline" size="sm" onClick={addItem}>
            <Plus className="h-4 w-4 mr-1" />
            Aggiungi Voce
          </Button>
          <Button size="sm" onClick={handleSave} disabled={!dirty || upsert.isPending}>
            {upsert.isPending ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}
            Salva
          </Button>
        </div>
      </div>

      {currentItems.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            <ClipboardCheck className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p>Nessuna voce configurata per questo tipo.</p>
            <p className="text-xs mt-1">I tecnici vedranno la checklist predefinita.</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={loadDefaults}>
              Carica voci predefinite
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {currentItems.map((item, index) => (
            <Card key={item.item_id}>
              <CardContent className="py-3 px-4 flex items-center gap-3">
                <div className="flex flex-col gap-1">
                  <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => moveItem(index, -1)} disabled={index === 0}>
                    <ArrowUp className="h-3 w-3" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => moveItem(index, 1)} disabled={index === currentItems.length - 1}>
                    <ArrowDown className="h-3 w-3" />
                  </Button>
                </div>
                <span className="text-xs text-muted-foreground w-6">{index + 1}.</span>
                <Input
                  value={item.label}
                  onChange={(e) => updateField(index, "label", e.target.value)}
                  placeholder="Descrizione voce checklist..."
                  className="flex-1"
                />
                <div className="flex items-center gap-2 min-w-[120px]">
                  <Switch
                    checked={item.is_required}
                    onCheckedChange={(v) => updateField(index, "is_required", v)}
                  />
                  <span className="text-xs text-muted-foreground">{item.is_required ? "Obbligatorio" : "Facoltativo"}</span>
                </div>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => removeItem(index)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function ChecklistTemplateManager() {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5" />
            Configurazione Checklist Pre-Intervento
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Configura le voci della checklist che i tecnici devono completare prima di ogni intervento, per tipo di ticket.
          </p>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="guasto">
            <TabsList className="flex-wrap h-auto gap-1">
              {TICKET_TYPES.map((type) => (
                <TabsTrigger key={type.value} value={type.value}>
                  {type.label}
                </TabsTrigger>
              ))}
            </TabsList>
            {TICKET_TYPES.map((type) => (
              <TabsContent key={type.value} value={type.value}>
                <TicketTypeEditor ticketType={type.value} />
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
