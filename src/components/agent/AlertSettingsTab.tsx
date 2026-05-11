import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Bell, Plus, Trash2, Loader2, Settings } from "lucide-react";

const THRESHOLD_TYPES = [
  { value: "toner_low", label: "Toner basso", unit: "%" },
  { value: "toner_critical", label: "Toner critico", unit: "%" },
  { value: "offline_minutes", label: "Offline", unit: "minuti" },
  { value: "counter_high", label: "Contatore alto", unit: "pagine" },
  { value: "drum_low", label: "Tamburo basso", unit: "%" },
];

export default function AlertSettingsTab() {
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();
  const [newType, setNewType] = useState("toner_low");
  const [newValue, setNewValue] = useState("10");
  const [newEmails, setNewEmails] = useState("");
  const [newAutoOrder, setNewAutoOrder] = useState(false);

  const { data: thresholds = [], isLoading } = useQuery({
    queryKey: ["alert-thresholds", currentCompany?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("alert_thresholds")
        .select("*")
        .eq("company_id", currentCompany!.id)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data || [];
    },
    enabled: !!currentCompany?.id,
  });

  const createThreshold = useMutation({
    mutationFn: async () => {
      const emails = newEmails.split("\n").map(e => e.trim()).filter(Boolean);
      const { error } = await supabase.from("alert_thresholds").insert({
        company_id: currentCompany!.id,
        threshold_type: newType,
        threshold_value: parseFloat(newValue),
        notification_emails: emails.length > 0 ? emails : null,
        auto_order_enabled: newAutoOrder,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["alert-thresholds"] });
      toast.success("Soglia creata!");
      setNewValue("10");
      setNewEmails("");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const toggleThreshold = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase.from("alert_thresholds").update({ is_active }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["alert-thresholds"] });
    },
  });

  const deleteThreshold = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("alert_thresholds").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["alert-thresholds"] });
      toast.success("Soglia rimossa");
    },
  });

  const toggleAutoOrder = useMutation({
    mutationFn: async ({ id, auto_order_enabled }: { id: string; auto_order_enabled: boolean }) => {
      const { error } = await supabase.from("alert_thresholds").update({ auto_order_enabled }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["alert-thresholds"] });
      toast.success("Auto-ordine aggiornato");
    },
  });

  const typeLabel = (type: string) => THRESHOLD_TYPES.find(t => t.value === type)?.label || type;
  const typeUnit = (type: string) => THRESHOLD_TYPES.find(t => t.value === type)?.unit || "";

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold flex items-center gap-2">
        <Settings className="h-5 w-5" />Configurazione alert e soglie
      </h3>

      {/* Current thresholds */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Soglie attive</CardTitle></CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Caricamento...</p>
          ) : thresholds.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nessuna soglia configurata. Le soglie predefinite del sistema (toner 10% warning, 5% critico) sono sempre attive.</p>
          ) : (
            <div className="space-y-3">
              {thresholds.map((t: any) => (
                <div key={t.id} className="flex items-center gap-3 p-3 rounded-lg border">
                  <Switch checked={t.is_active} onCheckedChange={v => toggleThreshold.mutate({ id: t.id, is_active: v })} />
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <Badge variant={t.is_active ? "default" : "secondary"}>{typeLabel(t.threshold_type)}</Badge>
                      <span className="font-mono text-sm">{t.threshold_value} {typeUnit(t.threshold_type)}</span>
                    </div>
                    {t.notification_emails?.length > 0 && (
                      <p className="text-xs text-muted-foreground mt-1">📧 {t.notification_emails.join(", ")}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1">
                      <Switch checked={t.auto_order_enabled} onCheckedChange={v => toggleAutoOrder.mutate({ id: t.id, auto_order_enabled: v })} />
                      <span className="text-xs text-muted-foreground">Auto-ordine</span>
                    </div>
                    <Button size="icon" variant="ghost" className="text-destructive" onClick={() => deleteThreshold.mutate(t.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add new threshold */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Plus className="h-4 w-4" />Aggiungi soglia</CardTitle></CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-4 gap-3">
            <div>
              <Label>Tipo</Label>
              <Select value={newType} onValueChange={setNewType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {THRESHOLD_TYPES.map(t => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Valore ({typeUnit(newType)})</Label>
              <Input type="number" value={newValue} onChange={e => setNewValue(e.target.value)} />
            </div>
            <div>
              <Label>Email notifiche (una per riga)</Label>
              <Textarea value={newEmails} onChange={e => setNewEmails(e.target.value)} rows={2} placeholder="tecnico@azienda.it" className="text-sm" />
            </div>
            <div className="flex flex-col justify-end gap-2">
              <div className="flex items-center gap-2">
                <Switch checked={newAutoOrder} onCheckedChange={setNewAutoOrder} />
                <Label className="text-sm">🔄 Auto-ordine</Label>
              </div>
              <Button onClick={() => createThreshold.mutate()} disabled={createThreshold.isPending}>
                {createThreshold.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Plus className="h-4 w-4 mr-2" />}
                Aggiungi
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Info card */}
      <Card>
        <CardContent className="pt-4">
          <div className="p-3 rounded-lg bg-muted/50 text-sm space-y-2">
            <h4 className="font-semibold">ℹ️ Come funzionano gli alert</h4>
            <ul className="text-muted-foreground space-y-1 list-disc list-inside text-xs">
              <li><strong>Toner basso/critico</strong>: L'agent genera alert automatici al raggiungimento della soglia</li>
              <li><strong>Auto-ordine</strong>: Quando attivo, crea automaticamente una consegna nella tab "Consegne" al raggiungimento della soglia</li>
              <li><strong>Email</strong>: Se configurate, inviano notifica immediata ai destinatari indicati</li>
              <li><strong>Offline</strong>: Notifica dopo X minuti di mancata comunicazione del dispositivo</li>
              <li><strong>Le soglie di sistema</strong> (toner 10% warning, 5% critico) sono sempre attive in aggiunta alle soglie personalizzate</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
