import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ClipboardCheck, AlertTriangle, CheckCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useChecklistTemplates } from "@/hooks/useChecklistTemplates";

interface ChecklistItem {
  id: string;
  label: string;
  required: boolean;
  checked: boolean;
}

interface TecnicoChecklistProps {
  ticketType: string;
  onChecklistChange?: (items: ChecklistItem[], isComplete: boolean) => void;
  initialItems?: ChecklistItem[];
  readOnly?: boolean;
}

const defaultChecklists: Record<string, Omit<ChecklistItem, 'checked'>[]> = {
  guasto: [
    { id: "safety", label: "Verificato sicurezza area di lavoro", required: true },
    { id: "power", label: "Macchina spenta e scollegata", required: true },
    { id: "customer", label: "Cliente informato dell'intervento", required: true },
    { id: "tools", label: "Attrezzatura necessaria disponibile", required: true },
    { id: "backup", label: "Verificato backup dati (se applicabile)", required: false },
    { id: "symptoms", label: "Sintomi del guasto verificati con cliente", required: true },
  ],
  manutenzione: [
    { id: "safety", label: "Verificato sicurezza area di lavoro", required: true },
    { id: "power", label: "Macchina spenta e scollegata", required: true },
    { id: "customer", label: "Cliente informato dell'intervento", required: true },
    { id: "tools", label: "Attrezzatura per manutenzione disponibile", required: true },
    { id: "consumables", label: "Consumabili di ricambio pronti", required: false },
    { id: "counters", label: "Contatori rilevati prima dell'intervento", required: true },
  ],
  installazione: [
    { id: "safety", label: "Verificato sicurezza area di lavoro", required: true },
    { id: "site", label: "Sito di installazione idoneo", required: true },
    { id: "power", label: "Alimentazione elettrica disponibile", required: true },
    { id: "network", label: "Connessione di rete disponibile (se richiesta)", required: false },
    { id: "customer", label: "Cliente presente per istruzioni", required: true },
    { id: "accessories", label: "Tutti gli accessori presenti", required: true },
  ],
  ritiro_toner: [
    { id: "customer", label: "Cliente contattato per ritiro", required: true },
    { id: "packaging", label: "Materiale per imballaggio pronto", required: false },
    { id: "list", label: "Lista materiale da ritirare verificata", required: true },
  ],
  consegna_toner: [
    { id: "customer", label: "Cliente contattato per consegna", required: true },
    { id: "materials", label: "Materiale da consegnare verificato", required: true },
    { id: "document", label: "Documento di consegna preparato", required: false },
  ],
  consulenza: [
    { id: "customer", label: "Appuntamento confermato con cliente", required: true },
    { id: "docs", label: "Documentazione necessaria preparata", required: false },
    { id: "requirements", label: "Requisiti cliente verificati", required: true },
  ],
};

export function TecnicoChecklist({ 
  ticketType, 
  onChecklistChange, 
  initialItems,
  readOnly = false 
}: TecnicoChecklistProps) {
  const { data: dbTemplates = [], isLoading: templatesLoading } = useChecklistTemplates(ticketType);

  const [items, setItems] = useState<ChecklistItem[]>(() => {
    if (initialItems && initialItems.length > 0) {
      return initialItems;
    }
    const template = defaultChecklists[ticketType] || defaultChecklists.guasto;
    return template.map(item => ({ ...item, checked: false }));
  });

  // When DB templates load, override defaults (but not initialItems)
  useEffect(() => {
    if (!templatesLoading && dbTemplates.length > 0 && !(initialItems && initialItems.length > 0)) {
      setItems(dbTemplates.map(t => ({
        id: t.item_id,
        label: t.label,
        required: t.is_required,
        checked: false,
      })));
    }
  }, [dbTemplates, templatesLoading, initialItems]);

  const completedCount = items.filter(i => i.checked).length;
  const requiredCount = items.filter(i => i.required).length;
  const requiredCompleted = items.filter(i => i.required && i.checked).length;
  const progress = items.length > 0 ? (completedCount / items.length) * 100 : 0;
  const isComplete = requiredCompleted === requiredCount;

  useEffect(() => {
    onChecklistChange?.(items, isComplete);
  }, [items, isComplete, onChecklistChange]);

  const toggleItem = (id: string) => {
    if (readOnly) return;
    setItems(prev => 
      prev.map(item => 
        item.id === id ? { ...item, checked: !item.checked } : item
      )
    );
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4" />
            Checklist Pre-Intervento
          </CardTitle>
          <Badge 
            variant={isComplete ? "default" : "secondary"}
            className={cn(isComplete && "bg-green-500")}
          >
            {completedCount}/{items.length}
          </Badge>
        </div>
        <Progress value={progress} className="h-2 mt-2" />
      </CardHeader>
      <CardContent className="space-y-3">
        {!isComplete && (
          <div className="flex items-center gap-2 text-sm text-yellow-600 dark:text-yellow-500 bg-yellow-50 dark:bg-yellow-950/30 p-2 rounded-md">
            <AlertTriangle className="h-4 w-4 flex-shrink-0" />
            <span>Completa tutti i punti obbligatori prima di iniziare</span>
          </div>
        )}
        
        {isComplete && (
          <div className="flex items-center gap-2 text-sm text-green-600 dark:text-green-500 bg-green-50 dark:bg-green-950/30 p-2 rounded-md">
            <CheckCircle className="h-4 w-4 flex-shrink-0" />
            <span>Checklist completata, puoi procedere</span>
          </div>
        )}

        <div className="space-y-2">
          {items.map((item) => (
            <div
              key={item.id}
              className={cn(
                "flex items-start gap-3 p-2 rounded-md transition-colors",
                !readOnly && "cursor-pointer hover:bg-muted/50",
                item.checked && "bg-muted/30"
              )}
              onClick={() => toggleItem(item.id)}
            >
              <Checkbox
                checked={item.checked}
                disabled={readOnly}
                className="mt-0.5"
              />
              <div className="flex-1 min-w-0">
                <span className={cn(
                  "text-sm",
                  item.checked && "line-through text-muted-foreground"
                )}>
                  {item.label}
                </span>
                {item.required && !item.checked && (
                  <span className="text-xs text-destructive ml-1">*</span>
                )}
              </div>
            </div>
          ))}
        </div>

        <p className="text-xs text-muted-foreground">
          * Punti obbligatori
        </p>
      </CardContent>
    </Card>
  );
}
