import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Trash2, Plus, BookTemplate, FileInput } from "lucide-react";
import { useQuoteTemplates, useSaveQuoteTemplate, useDeleteQuoteTemplate, type QuoteTemplate } from "@/hooks/useRentalQuoteActions";
import type { RentalQuote } from "@/hooks/useRentalQuotes";
import { format } from "date-fns";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentQuote?: RentalQuote | null;
  currentItems?: any[];
  onLoadTemplate?: (template: QuoteTemplate) => void;
  mode: "save" | "load";
}

export function QuoteTemplatesDialog({ open, onOpenChange, currentQuote, currentItems = [], onLoadTemplate, mode }: Props) {
  const [templateName, setTemplateName] = useState("");
  const [templateDesc, setTemplateDesc] = useState("");
  const { data: templates = [] } = useQuoteTemplates();
  const saveMut = useSaveQuoteTemplate();
  const deleteMut = useDeleteQuoteTemplate();

  const handleSave = () => {
    if (!currentQuote || !templateName.trim()) return;
    saveMut.mutate({
      name: templateName.trim(),
      description: templateDesc.trim() || undefined,
      quote: currentQuote,
      items: currentItems,
    }, {
      onSuccess: () => {
        setTemplateName("");
        setTemplateDesc("");
        onOpenChange(false);
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BookTemplate className="h-5 w-5 text-primary" />
            {mode === "save" ? "Salva come Template" : "Carica da Template"}
          </DialogTitle>
        </DialogHeader>

        {mode === "save" && (
          <div className="space-y-4">
            <div>
              <Label>Nome Template *</Label>
              <Input value={templateName} onChange={e => setTemplateName(e.target.value)} placeholder="Es. Noleggio Standard 36 mesi" />
            </div>
            <div>
              <Label>Descrizione</Label>
              <Input value={templateDesc} onChange={e => setTemplateDesc(e.target.value)} placeholder="Descrizione opzionale" />
            </div>
            <Button onClick={handleSave} disabled={!templateName.trim() || saveMut.isPending} className="w-full">
              <Plus className="h-4 w-4 mr-2" />
              Salva Template
            </Button>
          </div>
        )}

        {mode === "load" && (
          <ScrollArea className="max-h-[60vh]">
            {templates.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-8">
                Nessun template salvato. Crea un preventivo e salvalo come template.
              </p>
            )}
            <div className="space-y-3 p-1">
              {templates.map(t => (
                <div key={t.id} className="flex items-center justify-between p-4 rounded-xl border border-border bg-card hover:border-primary/30 transition-all group">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-foreground">{t.name}</p>
                    {t.description && <p className="text-sm text-muted-foreground truncate">{t.description}</p>}
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="secondary" className="text-xs">
                        €{Number((t.template_data as any)?.monthly_fee || 0).toFixed(2)}/mese
                      </Badge>
                      <Badge variant="outline" className="text-xs">
                        {(t.template_items as any[])?.length || 0} prodotti
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {format(new Date(t.created_at), "dd/MM/yyyy")}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 ml-3">
                    <Button size="sm" variant="outline" onClick={() => onLoadTemplate?.(t)}>
                      <FileInput className="h-4 w-4 mr-1" />
                      Usa
                    </Button>
                    <Button size="icon" variant="ghost" onClick={() => deleteMut.mutate(t.id)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        )}
      </DialogContent>
    </Dialog>
  );
}
