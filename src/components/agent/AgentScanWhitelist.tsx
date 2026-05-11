import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Plus, Trash2, Shield, ShieldOff } from "lucide-react";

interface Props {
  agentInstanceId: string;
  companyId?: string;
}

interface WhitelistEntry {
  id: string;
  subnet_cidr: string;
  allowed: boolean;
  description: string | null;
  created_at: string;
}

function isValidCIDR(cidr: string): boolean {
  const re = /^(\d{1,3}\.){3}\d{1,3}\/\d{1,2}$/;
  if (!re.test(cidr)) return false;
  const [ip, mask] = cidr.split("/");
  const octets = ip.split(".").map(Number);
  if (octets.some((o) => o < 0 || o > 255)) return false;
  const m = parseInt(mask, 10);
  return m >= 0 && m <= 32;
}

export function AgentScanWhitelist({ agentInstanceId, companyId }: Props) {
  const [entries, setEntries] = useState<WhitelistEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newSubnet, setNewSubnet] = useState("");
  const [newAllowed, setNewAllowed] = useState(true);
  const [newDescription, setNewDescription] = useState("");

  useEffect(() => {
    if (agentInstanceId) void load();
  }, [agentInstanceId]);

  async function load() {
    setLoading(true);
    const { data, error } = await supabase
      .from("agent_scan_whitelist")
      .select("*")
      .eq("agent_instance_id", agentInstanceId)
      .order("created_at", { ascending: false });
    setLoading(false);
    if (error) {
      toast.error("Errore caricamento whitelist");
      return;
    }
    setEntries(data as WhitelistEntry[]);
  }

  async function addEntry() {
    if (!isValidCIDR(newSubnet)) {
      toast.error("CIDR non valido (es. 192.168.1.0/24)");
      return;
    }
    const { data: userData } = await supabase.auth.getUser();
    const { error } = await supabase.from("agent_scan_whitelist").insert({
      agent_instance_id: agentInstanceId,
      company_id: companyId,
      subnet_cidr: newSubnet,
      allowed: newAllowed,
      description: newDescription || null,
      created_by: userData?.user?.id,
    });
    if (error) {
      toast.error(`Errore: ${error.message}`);
      return;
    }
    toast.success("Regola aggiunta");
    setDialogOpen(false);
    setNewSubnet("");
    setNewDescription("");
    setNewAllowed(true);
    void load();
  }

  async function deleteEntry(id: string) {
    const { error } = await supabase.from("agent_scan_whitelist").delete().eq("id", id);
    if (error) {
      toast.error(`Errore: ${error.message}`);
      return;
    }
    toast.success("Regola rimossa");
    void load();
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="text-base flex items-center gap-2">
            <Shield className="h-4 w-4" />
            Whitelist scansioni
          </CardTitle>
          <p className="text-xs text-muted-foreground mt-1">
            L'agent v4.4.0+ rifiuterà scansioni fuori dalle subnet permesse.
          </p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="h-4 w-4 mr-1" /> Aggiungi regola
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Nuova regola whitelist</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div>
                <Label>Subnet CIDR</Label>
                <Input
                  placeholder="192.168.1.0/24"
                  value={newSubnet}
                  onChange={(e) => setNewSubnet(e.target.value)}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label>Modalità</Label>
                <div className="flex items-center gap-2">
                  <span className="text-sm">{newAllowed ? "Permetti" : "Blocca"}</span>
                  <Switch checked={newAllowed} onCheckedChange={setNewAllowed} />
                </div>
              </div>
              <div>
                <Label>Descrizione (opzionale)</Label>
                <Input
                  placeholder="Es. Rete uffici sede principale"
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Annulla
              </Button>
              <Button onClick={addEntry}>Aggiungi</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p className="text-sm text-muted-foreground">Caricamento...</p>
        ) : entries.length === 0 ? (
          <div className="text-center py-6 text-sm text-muted-foreground">
            <ShieldOff className="h-8 w-8 mx-auto mb-2 opacity-50" />
            Nessuna regola configurata. L'agent scansiona tutte le subnet rilevate.
          </div>
        ) : (
          <div className="space-y-2">
            {entries.map((e) => (
              <div
                key={e.id}
                className="flex items-center justify-between p-3 border rounded-md"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Badge variant={e.allowed ? "default" : "destructive"}>
                    {e.allowed ? "Permetti" : "Blocca"}
                  </Badge>
                  <div className="min-w-0">
                    <p className="font-mono text-sm">{e.subnet_cidr}</p>
                    {e.description && (
                      <p className="text-xs text-muted-foreground truncate">{e.description}</p>
                    )}
                  </div>
                </div>
                <Button size="sm" variant="ghost" onClick={() => deleteEntry(e.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
