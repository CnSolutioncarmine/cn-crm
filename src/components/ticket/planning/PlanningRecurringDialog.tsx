import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

interface PlanningRecurringDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companyId: string;
}

const frequencyLabels: Record<string, string> = {
  weekly: "Settimanale",
  biweekly: "Bisettimanale",
  monthly: "Mensile",
  quarterly: "Trimestrale",
  semiannual: "Semestrale",
  annual: "Annuale",
};

export function PlanningRecurringDialog({ open, onOpenChange, companyId }: PlanningRecurringDialogProps) {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    subject: "",
    frequency: "monthly",
    day_of_month: 1,
    preferred_time: "09:00",
    client_id: "",
    priority: "normale",
    ticket_type: "on_site",
    estimated_duration: 60,
    description: "",
  });

  const { data: schedules = [], isLoading } = useQuery({
    queryKey: ["recurring-schedules", companyId],
    queryFn: async () => {
      const { data } = await supabase
        .from("recurring_ticket_schedules")
        .select("*, clients(company_name)")
        .eq("company_id", companyId)
        .order("created_at", { ascending: false });
      return data || [];
    },
    enabled: !!companyId && open,
  });

  const { data: clients = [] } = useQuery({
    queryKey: ["clients-list-recurring", companyId],
    queryFn: async () => {
      const { data } = await supabase
        .from("clients")
        .select("id, company_name")
        .eq("company_id", companyId)
        .order("company_name");
      return data || [];
    },
    enabled: !!companyId && showForm,
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      // Calculate next occurrence
      const now = new Date();
      const nextOccurrence = new Date(now.getFullYear(), now.getMonth(), form.day_of_month);
      if (nextOccurrence <= now) nextOccurrence.setMonth(nextOccurrence.getMonth() + 1);

      const { error } = await supabase.from("recurring_ticket_schedules").insert({
        company_id: companyId,
        subject: form.subject,
        frequency: form.frequency,
        day_of_month: form.day_of_month,
        preferred_time: form.preferred_time,
        client_id: form.client_id,
        priority: form.priority,
        ticket_type: form.ticket_type,
        estimated_duration: form.estimated_duration,
        description: form.description,
        next_occurrence: format(nextOccurrence, "yyyy-MM-dd"),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["recurring-schedules"] });
      setShowForm(false);
      setForm({ subject: "", frequency: "monthly", day_of_month: 1, preferred_time: "09:00", client_id: "", priority: "normale", ticket_type: "on_site", estimated_duration: 60, description: "" });
      toast.success("Schedulazione creata");
    },
    onError: () => toast.error("Errore nella creazione"),
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase.from("recurring_ticket_schedules").update({ is_active }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["recurring-schedules"] }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("recurring_ticket_schedules").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["recurring-schedules"] });
      toast.success("Eliminata");
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <RefreshCw className="h-5 w-5" />
            Interventi Ricorrenti
          </DialogTitle>
        </DialogHeader>

        {!showForm ? (
          <div className="space-y-3">
            <Button size="sm" onClick={() => setShowForm(true)}>
              <Plus className="h-3.5 w-3.5 mr-1.5" />
              Nuova schedulazione
            </Button>

            {schedules.length === 0 && !isLoading && (
              <div className="text-center text-muted-foreground py-8 text-sm">
                Nessun intervento ricorrente configurato
              </div>
            )}

            <div className="space-y-2">
              {schedules.map((s: any) => (
                <div key={s.id} className="border rounded-lg p-3 flex items-center gap-3">
                  <Switch
                    checked={s.is_active}
                    onCheckedChange={(checked) => toggleMutation.mutate({ id: s.id, is_active: checked })}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-sm truncate">{s.subject}</div>
                    <div className="text-xs text-muted-foreground">
                      {(s.clients as any)?.company_name} · {frequencyLabels[s.frequency] || s.frequency} · Giorno {s.day_of_month}
                    </div>
                  </div>
                  <Badge variant={s.is_active ? "secondary" : "outline"} className="text-xs shrink-0">
                    Prossimo: {s.next_occurrence ? format(new Date(s.next_occurrence), "dd/MM/yyyy") : "—"}
                  </Badge>
                  <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={() => deleteMutation.mutate(s.id)}>
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <Label className="text-xs">Oggetto</Label>
                <Input value={form.subject} onChange={(e) => setForm(f => ({ ...f, subject: e.target.value }))} placeholder="Es. Manutenzione preventiva" />
              </div>
              <div>
                <Label className="text-xs">Cliente</Label>
                <Select value={form.client_id} onValueChange={(v) => setForm(f => ({ ...f, client_id: v }))}>
                  <SelectTrigger><SelectValue placeholder="Seleziona" /></SelectTrigger>
                  <SelectContent>
                    {clients.map((c: any) => (
                      <SelectItem key={c.id} value={c.id}>{c.company_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Frequenza</Label>
                <Select value={form.frequency} onValueChange={(v) => setForm(f => ({ ...f, frequency: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(frequencyLabels).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Giorno del mese</Label>
                <Input type="number" min={1} max={31} value={form.day_of_month} onChange={(e) => setForm(f => ({ ...f, day_of_month: parseInt(e.target.value) || 1 }))} />
              </div>
              <div>
                <Label className="text-xs">Orario preferito</Label>
                <Input type="time" value={form.preferred_time} onChange={(e) => setForm(f => ({ ...f, preferred_time: e.target.value }))} />
              </div>
              <div>
                <Label className="text-xs">Priorità</Label>
                <Select value={form.priority} onValueChange={(v) => setForm(f => ({ ...f, priority: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bassa">Bassa</SelectItem>
                    <SelectItem value="normale">Normale</SelectItem>
                    <SelectItem value="alta">Alta</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Durata (min)</Label>
                <Input type="number" min={15} value={form.estimated_duration} onChange={(e) => setForm(f => ({ ...f, estimated_duration: parseInt(e.target.value) || 60 }))} />
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setShowForm(false)}>Annulla</Button>
              <Button onClick={() => createMutation.mutate()} disabled={!form.subject || !form.client_id}>
                Crea schedulazione
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
