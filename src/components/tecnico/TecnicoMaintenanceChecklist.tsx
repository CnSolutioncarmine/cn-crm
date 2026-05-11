import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, ClipboardCheck, CheckCircle, AlertTriangle } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { cn } from "@/lib/utils";

interface Props {
  ticketId?: string;
  modelId?: string;
  onBack?: () => void;
  readOnly?: boolean;
}

export function TecnicoMaintenanceChecklist({ ticketId, modelId, onBack, readOnly = false }: Props) {
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();

  const { data: templates = [], isLoading: tLoading } = useQuery({
    queryKey: ["maintenance-checklist-templates", currentCompany?.id, modelId],
    queryFn: async () => {
      if (!currentCompany?.id || !modelId) return [];
      const { data, error } = await (supabase as any)
        .from("checklist_templates")
        .select("*")
        .eq("company_id", currentCompany.id)
        .eq("checklist_scope", "machine_model")
        .eq("model_id", modelId)
        .eq("is_active", true)
        .order("sort_order");
      if (error) throw error;
      return data as any[];
    },
    enabled: !!currentCompany?.id && !!modelId,
  });

  const { data: results = [], isLoading: rLoading } = useQuery({
    queryKey: ["ticket-checklist-results", ticketId],
    queryFn: async () => {
      if (!ticketId) return [];
      const { data, error } = await (supabase as any)
        .from("ticket_checklist_results")
        .select("*")
        .eq("ticket_id", ticketId);
      if (error) throw error;
      return data as any[];
    },
    enabled: !!ticketId,
  });

  const [items, setItems] = useState<{ id: string; label: string; required: boolean; checked: boolean; notes: string }[]>([]);

  useEffect(() => {
    if (templates.length > 0) {
      setItems(
        templates.map((t: any) => {
          const existing = results.find((r: any) => r.item_id === t.item_id);
          return {
            id: t.item_id,
            label: t.label,
            required: t.is_required,
            checked: existing?.completed ?? false,
            notes: existing?.notes ?? "",
          };
        })
      );
    }
  }, [templates, results]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!ticketId) return;
      const { data: { user } } = await supabase.auth.getUser();
      await (supabase as any).from("ticket_checklist_results").delete().eq("ticket_id", ticketId);
      const rows = items.map((item) => ({
        ticket_id: ticketId,
        item_id: item.id,
        completed: item.checked,
        notes: item.notes || null,
        completed_at: item.checked ? new Date().toISOString() : null,
        completed_by: item.checked ? user?.id : null,
      }));
      const { error } = await (supabase as any).from("ticket_checklist_results").insert(rows);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ticket-checklist-results", ticketId] });
    },
  });

  const toggle = (id: string) => {
    if (readOnly) return;
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, checked: !i.checked } : i)));
  };

  const completedCount = items.filter((i) => i.checked).length;
  const progress = items.length > 0 ? (completedCount / items.length) * 100 : 0;
  const requiredDone = items.filter((i) => i.required && i.checked).length === items.filter((i) => i.required).length;

  if (tLoading || rLoading) {
    return (
      <div className="p-4 space-y-3">
        {onBack && <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="h-4 w-4 mr-1" />Indietro</Button>}
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (!modelId || templates.length === 0) {
    return (
      <div className="p-4 text-center py-12 text-muted-foreground">
        {onBack && <Button variant="ghost" size="sm" onClick={onBack} className="mb-4"><ArrowLeft className="h-4 w-4 mr-1" />Indietro</Button>}
        <ClipboardCheck className="h-10 w-10 mx-auto mb-2 opacity-50" />
        <p className="text-sm">Nessuna checklist manutenzione configurata per questo modello</p>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      {onBack && <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="h-4 w-4 mr-1" />Indietro</Button>}

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4" />
              Checklist Manutenzione
            </CardTitle>
            <Badge variant={requiredDone ? "default" : "secondary"} className={cn(requiredDone && "bg-green-500")}>
              {completedCount}/{items.length}
            </Badge>
          </div>
          <Progress value={progress} className="h-2 mt-2" />
        </CardHeader>
        <CardContent className="space-y-2">
          {!requiredDone && (
            <div className="flex items-center gap-2 text-sm text-yellow-600 dark:text-yellow-500 bg-yellow-50 dark:bg-yellow-950/30 p-2 rounded-md">
              <AlertTriangle className="h-4 w-4 flex-shrink-0" />
              <span>Completa tutti i punti obbligatori</span>
            </div>
          )}
          {requiredDone && (
            <div className="flex items-center gap-2 text-sm text-green-600 dark:text-green-500 bg-green-50 dark:bg-green-950/30 p-2 rounded-md">
              <CheckCircle className="h-4 w-4 flex-shrink-0" />
              <span>Checklist completata</span>
            </div>
          )}

          {items.map((item) => (
            <div key={item.id} className={cn("flex items-start gap-3 p-2 rounded-md transition-colors", !readOnly && "cursor-pointer hover:bg-muted/50", item.checked && "bg-muted/30")} onClick={() => toggle(item.id)}>
              <Checkbox checked={item.checked} disabled={readOnly} className="mt-0.5" />
              <div className="flex-1 min-w-0">
                <span className={cn("text-sm", item.checked && "line-through text-muted-foreground")}>{item.label}</span>
                {item.required && !item.checked && <span className="text-xs text-destructive ml-1">*</span>}
              </div>
            </div>
          ))}

          {ticketId && !readOnly && (
            <Button className="w-full mt-3" size="sm" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
              Salva Checklist
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
