import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { ArrowLeft, Zap, Plus, Copy, Trash2, Edit2 } from "lucide-react";
import { toast } from "sonner";

interface TecnicoQuickNotesProps {
  onBack: () => void;
  onSelectNote?: (text: string) => void;
}

interface NoteTemplate {
  id: string;
  title: string;
  text: string;
  custom?: boolean;
}

const DEFAULT_TEMPLATES: NoteTemplate[] = [
  { id: "absent", title: "Cliente assente", text: "Il cliente non era presente al momento dell'intervento. Lasciato avviso." },
  { id: "part_missing", title: "Pezzo non disponibile", text: "Intervento non completato: ricambio [componente] non disponibile. Ordine effettuato." },
  { id: "replaced", title: "Risolto con sostituzione", text: "Problema risolto sostituendo [componente]. Test funzionamento OK." },
  { id: "maintenance", title: "Manutenzione completata", text: "Manutenzione preventiva eseguita secondo checklist standard. Contatori rilevati." },
  { id: "second_visit", title: "Secondo intervento", text: "Richiede ulteriore intervento per [motivo]. Appuntamento da fissare." },
  { id: "software", title: "Problema software", text: "Aggiornamento firmware/driver effettuato. Test funzionamento OK." },
  { id: "toner", title: "Consegna toner", text: "Consegnati consumabili: [elenco]. Verificato corretto funzionamento." },
  { id: "training", title: "Formazione utente", text: "Fornita formazione all'utente su [funzionalità]. Nessun problema riscontrato." },
];

const STORAGE_KEY = "tecnico_custom_notes";

export function TecnicoQuickNotes({ onBack, onSelectNote }: TecnicoQuickNotesProps) {
  const [customTemplates, setCustomTemplates] = useState<NoteTemplate[]>([]);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newText, setNewText] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setCustomTemplates(JSON.parse(saved));
    } catch {}
  }, []);

  const saveCustom = (templates: NoteTemplate[]) => {
    setCustomTemplates(templates);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(templates));
  };

  const handleSelect = (template: NoteTemplate) => {
    if (onSelectNote) {
      onSelectNote(template.text);
      toast.success("Nota inserita");
    } else {
      navigator.clipboard.writeText(template.text);
      toast.success("Testo copiato negli appunti");
    }
  };

  const handleAdd = () => {
    if (!newTitle || !newText) return;
    const t: NoteTemplate = { id: `custom_${Date.now()}`, title: newTitle, text: newText, custom: true };
    saveCustom([...customTemplates, t]);
    setShowAddDialog(false);
    setNewTitle("");
    setNewText("");
    toast.success("Template aggiunto");
  };

  const handleDelete = (id: string) => {
    saveCustom(customTemplates.filter(t => t.id !== id));
    toast.success("Template eliminato");
  };

  const allTemplates = [...DEFAULT_TEMPLATES, ...customTemplates];

  return (
    <div className="flex flex-col h-full bg-background">
      <div className="p-4 border-b border-border bg-card">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={onBack}><ArrowLeft className="h-5 w-5" /></Button>
            <Zap className="h-5 w-5 text-primary" />
            <h1 className="font-semibold">Note Rapide</h1>
          </div>
          <Button variant="outline" size="sm" onClick={() => setShowAddDialog(true)}>
            <Plus className="h-4 w-4 mr-1" /> Nuovo
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-2">
          <p className="text-xs text-muted-foreground mb-2">
            Tocca un template per {onSelectNote ? "inserirlo" : "copiarlo"}. I campi [tra parentesi] sono da modificare.
          </p>
          {allTemplates.map(t => (
            <Card key={t.id} className="cursor-pointer hover:bg-accent/50 transition-colors" onClick={() => handleSelect(t)}>
              <CardContent className="py-3 px-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="text-sm font-medium">{t.title}</p>
                      {t.custom && <Badge variant="secondary" className="text-[10px]">Personalizzato</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-2">{t.text}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Copy className="h-4 w-4 text-muted-foreground" />
                    {t.custom && (
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={e => { e.stopPropagation(); handleDelete(t.id); }}>
                        <Trash2 className="h-3 w-3 text-destructive" />
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </ScrollArea>

      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nuovo Template</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Input placeholder="Titolo (es. Guasto risolto)" value={newTitle} onChange={e => setNewTitle(e.target.value)} />
            <Textarea placeholder="Testo del template... Usa [campo] per variabili." value={newText} onChange={e => setNewText(e.target.value)} rows={4} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDialog(false)}>Annulla</Button>
            <Button onClick={handleAdd} disabled={!newTitle || !newText}>Salva</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
