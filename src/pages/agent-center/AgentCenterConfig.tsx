import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Settings, Save, Plus, Trash2, Loader2, Network, Clock, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import type { AgentCenterContext } from "@/components/agent/control-center/AgentControlCenterShell";

interface WhitelistRow {
  id: string;
  subnet_cidr: string;
  description: string | null;
  allowed: boolean;
}

export default function AgentCenterConfig() {
  const ctx = useOutletContext<AgentCenterContext>();
  const agentId = ctx.agent?.id;

  const [whitelist, setWhitelist] = useState<WhitelistRow[]>([]);
  const [newSubnet, setNewSubnet] = useState("");
  const [newDescr, setNewDescr] = useState("");
  const [scanInterval, setScanInterval] = useState<number>(60);
  const [updateChannel, setUpdateChannel] = useState<string>("stable");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  async function load() {
    if (!agentId) return;
    setLoading(true);
    const [{ data: wl }, { data: a }] = await Promise.all([
      supabase
        .from("agent_scan_whitelist")
        .select("id, subnet_cidr, description, allowed")
        .eq("agent_instance_id", agentId)
        .order("created_at", { ascending: false }),
      supabase
        .from("agent_instances")
        .select("scan_interval_minutes, update_channel")
        .eq("id", agentId)
        .maybeSingle(),
    ]);
    setWhitelist((wl || []) as WhitelistRow[]);
    if (a) {
      setScanInterval(a.scan_interval_minutes || 60);
      setUpdateChannel(a.update_channel || "stable");
    }
    setLoading(false);
  }

  useEffect(() => { load(); }, [agentId]);

  async function addSubnet() {
    if (!newSubnet || !agentId) return;
    if (!/^\d{1,3}(\.\d{1,3}){3}\/\d{1,2}$/.test(newSubnet)) {
      toast.error("Formato CIDR non valido (es. 192.168.1.0/24)");
      return;
    }
    const { error } = await supabase.from("agent_scan_whitelist").insert({
      agent_instance_id: agentId,
      subnet_cidr: newSubnet,
      description: newDescr || null,
      allowed: true,
      company_id: ctx.agent?.company_id,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    setNewSubnet("");
    setNewDescr("");
    toast.success("Subnet aggiunta");
    load();
  }

  async function deleteSubnet(id: string) {
    const { error } = await supabase.from("agent_scan_whitelist").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Subnet rimossa");
    load();
  }

  async function toggleSubnet(row: WhitelistRow) {
    const { error } = await supabase
      .from("agent_scan_whitelist")
      .update({ allowed: !row.allowed })
      .eq("id", row.id);
    if (error) { toast.error(error.message); return; }
    load();
  }

  async function saveAgentSettings() {
    if (!agentId) return;
    setSaving(true);
    const { error } = await supabase
      .from("agent_instances")
      .update({
        scan_interval_minutes: scanInterval,
        update_channel: updateChannel,
      })
      .eq("id", agentId);
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Configurazione salvata. L'agent applicherà le modifiche al prossimo heartbeat.");
  }

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-4">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Settings className="h-6 w-6 text-primary" />
          Configurazione agent
        </h1>
        <p className="text-sm text-muted-foreground">Whitelist subnet, intervalli scan, canale auto-update</p>
      </div>

      {/* Scan settings */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Clock className="h-4 w-4 text-primary" />
            Intervalli &amp; canale di update
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
            <div>
              <Label className="text-xs">Intervallo scan (minuti)</Label>
              <Input
                type="number"
                min={5}
                max={1440}
                value={scanInterval}
                onChange={(e) => setScanInterval(parseInt(e.target.value) || 60)}
              />
            </div>
            <div>
              <Label className="text-xs">Canale aggiornamenti</Label>
              <select
                className="w-full h-10 px-3 rounded-md border bg-background text-sm"
                value={updateChannel}
                onChange={(e) => setUpdateChannel(e.target.value)}
              >
                <option value="stable">stable</option>
                <option value="beta">beta</option>
                <option value="canary">canary</option>
              </select>
            </div>
            <Button onClick={saveAgentSettings} disabled={saving}>
              {saving ? <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" /> : <Save className="h-3.5 w-3.5 mr-2" />}
              Salva impostazioni
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Whitelist subnets */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Network className="h-4 w-4 text-primary" />
            Subnet autorizzate alla scansione
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-[2fr_2fr_auto] gap-2 items-end">
            <div>
              <Label className="text-xs">Subnet (CIDR)</Label>
              <Input placeholder="192.168.1.0/24" value={newSubnet} onChange={(e) => setNewSubnet(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs">Descrizione</Label>
              <Input placeholder="Sede principale piano 2" value={newDescr} onChange={(e) => setNewDescr(e.target.value)} />
            </div>
            <Button onClick={addSubnet} disabled={!newSubnet}>
              <Plus className="h-3.5 w-3.5 mr-2" />Aggiungi
            </Button>
          </div>

          <div className="border rounded-md divide-y">
            {loading ? (
              <div className="p-4 text-center text-sm text-muted-foreground">Caricamento...</div>
            ) : whitelist.length === 0 ? (
              <div className="p-4 text-center text-sm text-muted-foreground">Nessuna subnet configurata</div>
            ) : (
              whitelist.map((w) => (
                <div key={w.id} className="flex items-center gap-3 p-3">
                  <Badge variant={w.allowed ? "default" : "secondary"} className="font-mono text-[10px]">
                    {w.subnet_cidr}
                  </Badge>
                  <span className="text-sm flex-1 text-muted-foreground truncate">
                    {w.description || "—"}
                  </span>
                  <Switch checked={w.allowed} onCheckedChange={() => toggleSubnet(w)} />
                  <Button variant="ghost" size="icon" onClick={() => deleteSubnet(w.id)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <RefreshCw className="h-4 w-4 text-primary" />
            Manutenzione
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Button variant="outline" size="sm" onClick={load}>
            <RefreshCw className="h-3.5 w-3.5 mr-2" />
            Ricarica configurazione
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
