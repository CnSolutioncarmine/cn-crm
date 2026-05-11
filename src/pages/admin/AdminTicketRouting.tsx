import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Loader2, Plus, Trash2, Workflow } from "lucide-react";

const TICKET_TYPES: { value: string; label: string }[] = [
  { value: "guasto", label: "Guasto" },
  { value: "manutenzione", label: "Manutenzione" },
  { value: "installazione", label: "Installazione" },
  { value: "ritiro", label: "Ritiro" },
  { value: "formazione", label: "Formazione" },
  { value: "consegna_toner", label: "Consegna toner" },
  { value: "richiesta_materiale", label: "Richiesta materiale" },
  { value: "consulenza", label: "Consulenza" },
  { value: "altro", label: "Altro" },
];

export default function AdminTicketRouting() {
  const { currentCompany } = useCompanyContext();
  const companyId = currentCompany?.id;
  const qc = useQueryClient();

  const { data: employees = [] } = useQuery({
    queryKey: ["employees-for-routing", companyId],
    queryFn: async () => {
      if (!companyId) return [];
      const { data, error } = await supabase
        .from("employees")
        .select("id, first_name, last_name")
        .eq("company_id", companyId)
        .not("user_id", "is", null)
        .order("last_name");
      if (error) throw error;
      return data;
    },
    enabled: !!companyId,
  });

  const { data: rules = [], isLoading } = useQuery({
    queryKey: ["ticket-auto-assignment-rules", companyId],
    queryFn: async () => {
      if (!companyId) return [];
      const { data, error } = await supabase
        .from("ticket_auto_assignment_rules")
        .select("*")
        .eq("company_id", companyId)
        .order("ticket_type");
      if (error) throw error;
      return data;
    },
    enabled: !!companyId,
  });

  const [newType, setNewType] = useState<string>("");
  const [newAssignee, setNewAssignee] = useState<string>("");
  const [newFallback, setNewFallback] = useState<string>("");
  const [newNotes, setNewNotes] = useState("");

  const usedTypes = new Set((rules as any[]).map((r) => r.ticket_type));
  const availableTypes = TICKET_TYPES.filter((t) => !usedTypes.has(t.value));

  const create = useMutation({
    mutationFn: async () => {
      if (!companyId || !newType || !newAssignee) throw new Error("Tipo e assegnatario obbligatori");
      const { error } = await supabase.from("ticket_auto_assignment_rules").insert({
        company_id: companyId,
        ticket_type: newType as any,
        assignee_employee_id: newAssignee,
        fallback_employee_id: newFallback || null,
        notes: newNotes || null,
        is_active: true,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Regola creata");
      setNewType(""); setNewAssignee(""); setNewFallback(""); setNewNotes("");
      qc.invalidateQueries({ queryKey: ["ticket-auto-assignment-rules", companyId] });
    },
    onError: (e: any) => toast.error(e?.message || "Errore"),
  });

  const update = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: any }) => {
      const { error } = await supabase.from("ticket_auto_assignment_rules").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ticket-auto-assignment-rules", companyId] }),
    onError: (e: any) => toast.error(e?.message || "Errore"),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("ticket_auto_assignment_rules").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Regola eliminata");
      qc.invalidateQueries({ queryKey: ["ticket-auto-assignment-rules", companyId] });
    },
    onError: (e: any) => toast.error(e?.message || "Errore"),
  });

  const empName = (id?: string | null) => {
    if (!id) return "—";
    const e = (employees as any[]).find((x) => x.id === id);
    return e ? `${e.first_name ?? ""} ${e.last_name ?? ""}`.trim() : "—";
  };

  const labelOf = (t: string) => TICKET_TYPES.find((x) => x.value === t)?.label ?? t;

  return (
    <div className="container max-w-5xl py-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Workflow className="h-6 w-6 text-primary" />
          Routing automatico ticket
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Definisci a chi vengono assegnati automaticamente i nuovi ticket in base al loro tipo. Il fallback viene usato se l'assegnatario principale non è disponibile.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Nuova regola</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <Label className="text-xs">Tipo ticket</Label>
              <Select value={newType} onValueChange={setNewType}>
                <SelectTrigger><SelectValue placeholder="Seleziona tipo" /></SelectTrigger>
                <SelectContent>
                  {availableTypes.map((t) => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Assegnatario principale *</Label>
              <Select value={newAssignee} onValueChange={setNewAssignee}>
                <SelectTrigger><SelectValue placeholder="Seleziona dipendente" /></SelectTrigger>
                <SelectContent>
                  {(employees as any[]).map((e) => (
                    <SelectItem key={e.id} value={e.id}>{e.first_name} {e.last_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Fallback (opzionale)</Label>
              <Select value={newFallback} onValueChange={setNewFallback}>
                <SelectTrigger><SelectValue placeholder="Nessuno" /></SelectTrigger>
                <SelectContent>
                  {(employees as any[]).map((e) => (
                    <SelectItem key={e.id} value={e.id}>{e.first_name} {e.last_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label className="text-xs">Note (opzionale)</Label>
            <Input value={newNotes} onChange={(e) => setNewNotes(e.target.value)} placeholder="Es: Solo zona Nord, urgenze inclusa" />
          </div>
          <div className="flex justify-end">
            <Button onClick={() => create.mutate()} disabled={!newType || !newAssignee || create.isPending} className="gap-1.5">
              {create.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Aggiungi regola
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Regole attive ({(rules as any[]).length})</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading && <div className="text-sm text-muted-foreground py-4 text-center">Caricamento...</div>}
          {!isLoading && (rules as any[]).length === 0 && (
            <div className="text-sm text-muted-foreground text-center py-8 border border-dashed rounded-lg">
              Nessuna regola configurata. I ticket non verranno assegnati automaticamente.
            </div>
          )}
          <div className="space-y-2">
            {(rules as any[]).map((r) => (
              <div key={r.id} className="flex items-center gap-3 border rounded-lg p-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-semibold text-sm">{labelOf(r.ticket_type)}</span>
                    {!r.is_active && <span className="text-xs text-muted-foreground">(inattiva)</span>}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    → <span className="text-foreground font-medium">{empName(r.assignee_employee_id)}</span>
                    {r.fallback_employee_id && <> · fallback: {empName(r.fallback_employee_id)}</>}
                  </div>
                  {r.notes && <div className="text-xs text-muted-foreground italic mt-1">{r.notes}</div>}
                </div>
                <div className="flex items-center gap-3">
                  <Switch
                    checked={r.is_active}
                    onCheckedChange={(v) => update.mutate({ id: r.id, patch: { is_active: v } })}
                  />
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-destructive"
                    onClick={() => { if (confirm("Eliminare questa regola?")) remove.mutate(r.id); }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}