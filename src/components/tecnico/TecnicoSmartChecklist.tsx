import { useState, useEffect, useCallback, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ClipboardCheck, AlertTriangle, CheckCircle, RotateCcw, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { useChecklistTemplates } from "@/hooks/useChecklistTemplates";
import { format } from "date-fns";

interface ChecklistItem {
  id: string;
  label: string;
  required: boolean;
  checked: boolean;
  phase: "pre" | "post";
  completedAt?: string | null;
  note?: string;
}

interface TecnicoSmartChecklistProps {
  ticketType: string;
  sessionId?: string;
  isActive?: boolean;
  onChecklistComplete?: (isComplete: boolean) => void;
  readOnly?: boolean;
}

const defaultChecklists: Record<string, Omit<ChecklistItem, "checked" | "completedAt" | "note">[]> = {
  guasto: [
    { id: "pre_safety", label: "Verificato sicurezza area di lavoro", required: true, phase: "pre" },
    { id: "pre_power", label: "Macchina spenta e scollegata", required: true, phase: "pre" },
    { id: "pre_customer", label: "Cliente informato dell'intervento", required: true, phase: "pre" },
    { id: "pre_tools", label: "Attrezzatura necessaria disponibile", required: true, phase: "pre" },
    { id: "pre_symptoms", label: "Sintomi del guasto verificati con cliente", required: true, phase: "pre" },
    { id: "post_test", label: "Test funzionamento completato", required: true, phase: "post" },
    { id: "post_clean", label: "Area di lavoro pulita", required: false, phase: "post" },
    { id: "post_customer", label: "Cliente informato dell'esito", required: true, phase: "post" },
  ],
  manutenzione: [
    { id: "pre_safety", label: "Verificato sicurezza area di lavoro", required: true, phase: "pre" },
    { id: "pre_power", label: "Macchina spenta e scollegata", required: true, phase: "pre" },
    { id: "pre_counters", label: "Contatori rilevati prima dell'intervento", required: true, phase: "pre" },
    { id: "pre_consumables", label: "Consumabili di ricambio pronti", required: false, phase: "pre" },
    { id: "post_counters", label: "Contatori rilevati dopo l'intervento", required: true, phase: "post" },
    { id: "post_test", label: "Test funzionamento completato", required: true, phase: "post" },
    { id: "post_clean", label: "Pulizia completata", required: false, phase: "post" },
  ],
  installazione: [
    { id: "pre_site", label: "Sito di installazione idoneo", required: true, phase: "pre" },
    { id: "pre_power", label: "Alimentazione elettrica disponibile", required: true, phase: "pre" },
    { id: "pre_network", label: "Connessione di rete disponibile", required: false, phase: "pre" },
    { id: "pre_accessories", label: "Tutti gli accessori presenti", required: true, phase: "pre" },
    { id: "post_config", label: "Configurazione completata", required: true, phase: "post" },
    { id: "post_test", label: "Test stampa/funzionamento OK", required: true, phase: "post" },
    { id: "post_training", label: "Istruzioni fornite al cliente", required: true, phase: "post" },
  ],
  ritiro_toner: [
    { id: "pre_customer", label: "Cliente contattato per ritiro", required: true, phase: "pre" },
    { id: "pre_list", label: "Lista materiale da ritirare verificata", required: true, phase: "pre" },
    { id: "post_check", label: "Materiale ritirato verificato", required: true, phase: "post" },
  ],
  consegna_toner: [
    { id: "pre_customer", label: "Cliente contattato per consegna", required: true, phase: "pre" },
    { id: "pre_materials", label: "Materiale da consegnare verificato", required: true, phase: "pre" },
    { id: "post_delivered", label: "Consegna completata e confermata", required: true, phase: "post" },
  ],
  consulenza: [
    { id: "pre_customer", label: "Appuntamento confermato", required: true, phase: "pre" },
    { id: "pre_docs", label: "Documentazione preparata", required: false, phase: "pre" },
    { id: "post_report", label: "Report consulenza redatto", required: true, phase: "post" },
  ],
};

function getStorageKey(sessionId?: string) {
  return sessionId ? `checklist_${sessionId}` : null;
}

export function TecnicoSmartChecklist({
  ticketType,
  sessionId,
  isActive = false,
  onChecklistComplete,
  readOnly = false,
}: TecnicoSmartChecklistProps) {
  const { data: dbTemplates = [], isLoading } = useChecklistTemplates(ticketType);

  const [items, setItems] = useState<ChecklistItem[]>(() => {
    const key = getStorageKey(sessionId);
    if (key) {
      try {
        const saved = localStorage.getItem(key);
        if (saved) return JSON.parse(saved);
      } catch { /* ignore */ }
    }
    const template = defaultChecklists[ticketType] || defaultChecklists.guasto;
    return template.map((item) => ({ ...item, checked: false, completedAt: null, note: "" }));
  });

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && dbTemplates.length > 0) {
      const key = getStorageKey(sessionId);
      const hasSaved = key && localStorage.getItem(key);
      if (!hasSaved) {
        setItems(
          dbTemplates.map((t) => ({
            id: t.item_id,
            label: t.label,
            required: t.is_required,
            checked: false,
            phase: t.item_id.startsWith("post_") ? "post" as const : "pre" as const,
            completedAt: null,
            note: "",
          }))
        );
      }
    }
  }, [dbTemplates, isLoading, sessionId]);

  useEffect(() => {
    const key = getStorageKey(sessionId);
    if (key) {
      localStorage.setItem(key, JSON.stringify(items));
    }
  }, [items, sessionId]);

  const preItems = items.filter((i) => i.phase === "pre");
  const postItems = items.filter((i) => i.phase === "post");
  const currentPhaseItems = isActive ? items : preItems;
  const completedCount = currentPhaseItems.filter((i) => i.checked).length;
  const requiredCount = currentPhaseItems.filter((i) => i.required).length;
  const requiredCompleted = currentPhaseItems.filter((i) => i.required && i.checked).length;
  const progress = currentPhaseItems.length > 0 ? (completedCount / currentPhaseItems.length) * 100 : 0;
  const isComplete = requiredCompleted === requiredCount;

  // Elapsed time from first to last checked
  const elapsedTime = useMemo(() => {
    const timestamps = items.filter(i => i.completedAt).map(i => new Date(i.completedAt!).getTime());
    if (timestamps.length < 2) return null;
    const diff = Math.max(...timestamps) - Math.min(...timestamps);
    const mins = Math.round(diff / 60000);
    return mins > 0 ? `${mins} min` : null;
  }, [items]);

  useEffect(() => {
    onChecklistComplete?.(isComplete);
  }, [isComplete, onChecklistComplete]);

  const toggleItem = useCallback(
    (id: string) => {
      if (readOnly) return;
      setItems((prev) => prev.map((item) => {
        if (item.id !== id) return item;
        const newChecked = !item.checked;
        return { ...item, checked: newChecked, completedAt: newChecked ? new Date().toISOString() : null };
      }));
    },
    [readOnly]
  );

  const updateNote = useCallback((id: string, note: string) => {
    setItems(prev => prev.map(item => item.id === id ? { ...item, note } : item));
  }, []);

  const handleReset = () => {
    if (!confirm("Vuoi resettare la checklist?")) return;
    const template = defaultChecklists[ticketType] || defaultChecklists.guasto;
    setItems(template.map((item) => ({ ...item, checked: false, completedAt: null, note: "" })));
    const key = getStorageKey(sessionId);
    if (key) localStorage.removeItem(key);
  };

  const renderSection = (title: string, sectionItems: ChecklistItem[]) => {
    if (sectionItems.length === 0) return null;
    const sectionCompleted = sectionItems.filter((i) => i.checked).length;
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <span className="text-xs text-muted-foreground">{sectionCompleted}/{sectionItems.length}</span>
        </div>
        {sectionItems.map((item) => (
          <div key={item.id} className="space-y-1">
            <div
              className={cn(
                "flex items-start gap-3 p-2 rounded-md transition-all",
                !readOnly && "cursor-pointer hover:bg-muted/50",
                item.checked && "bg-muted/30"
              )}
              onClick={() => toggleItem(item.id)}
            >
              <Checkbox checked={item.checked} disabled={readOnly} className="mt-0.5" />
              <div className="flex-1 min-w-0">
                <span className={cn("text-sm", item.checked && "line-through text-muted-foreground")}>
                  {item.label}
                </span>
                {item.required && !item.checked && <span className="text-xs text-destructive ml-1">*</span>}
                {item.completedAt && (
                  <span className="text-[10px] text-muted-foreground ml-2">
                    ✓ {format(new Date(item.completedAt), "HH:mm")}
                  </span>
                )}
              </div>
              {!readOnly && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-6 w-6 p-0 text-muted-foreground"
                  onClick={e => { e.stopPropagation(); setEditingNoteId(editingNoteId === item.id ? null : item.id); }}
                >
                  📝
                </Button>
              )}
            </div>
            {editingNoteId === item.id && (
              <Input
                placeholder="Nota..."
                value={item.note || ""}
                onChange={e => updateNote(item.id, e.target.value)}
                className="ml-8 text-xs h-7"
                onClick={e => e.stopPropagation()}
              />
            )}
            {item.note && editingNoteId !== item.id && (
              <p className="ml-8 text-[11px] text-muted-foreground italic">📝 {item.note}</p>
            )}
          </div>
        ))}
      </div>
    );
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4" />
            Checklist Intervento
          </CardTitle>
          <div className="flex items-center gap-2">
            {elapsedTime && (
              <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                <Clock className="h-3 w-3" /> {elapsedTime}
              </span>
            )}
            <Badge variant={isComplete ? "default" : "secondary"} className={cn(isComplete && "bg-green-500")}>
              {completedCount}/{currentPhaseItems.length}
            </Badge>
          </div>
        </div>
        <Progress value={progress} className="h-2 mt-2" />
      </CardHeader>
      <CardContent className="space-y-4">
        {!isComplete && (
          <div className="flex items-center gap-2 text-sm text-yellow-600 dark:text-yellow-500 bg-yellow-50 dark:bg-yellow-950/30 p-2 rounded-md">
            <AlertTriangle className="h-4 w-4 flex-shrink-0" />
            <span>Completa tutti i punti obbligatori</span>
          </div>
        )}
        {isComplete && (
          <div className="flex items-center gap-2 text-sm text-green-600 dark:text-green-500 bg-green-50 dark:bg-green-950/30 p-2 rounded-md">
            <CheckCircle className="h-4 w-4 flex-shrink-0" />
            <span>Checklist completata</span>
          </div>
        )}

        {isActive ? (
          <>
            {renderSection("PRE-Intervento", preItems)}
            {postItems.length > 0 && <div className="border-t pt-2" />}
            {renderSection("POST-Intervento", postItems)}
          </>
        ) : (
          renderSection("PRE-Intervento", preItems)
        )}

        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">* Punti obbligatori</p>
          {!readOnly && (
            <Button variant="ghost" size="sm" className="h-7 text-xs text-muted-foreground" onClick={handleReset}>
              <RotateCcw className="h-3 w-3 mr-1" /> Reset
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
