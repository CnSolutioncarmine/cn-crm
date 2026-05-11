import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  Loader2, Camera, Phone, Battery, HardDrive, Network, Cpu, Search, RefreshCw,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  agentInstanceId: string;
}

type DiscoveredDevice = {
  id: string;
  device_category: string;
  device_brand: string | null;
  device_model: string | null;
  ip_address: string;
  hostname: string | null;
  status: string | null;
  last_seen_at: string;
  capabilities: any;
  last_metrics: any;
  raw_discovery: any;
};

const CATEGORY_META: Record<string, { label: string; icon: any; color: string }> = {
  ip_camera: { label: "Camere IP", icon: Camera, color: "bg-purple-500" },
  voip: { label: "VoIP/SIP", icon: Phone, color: "bg-blue-500" },
  ups: { label: "UPS", icon: Battery, color: "bg-green-500" },
  nas: { label: "NAS/Storage", icon: HardDrive, color: "bg-orange-500" },
  managed_switch: { label: "Switch", icon: Network, color: "bg-cyan-500" },
  iot: { label: "IoT/Industrial", icon: Cpu, color: "bg-pink-500" },
};

const ALL_MODULES = ["onvif", "sip", "ups", "nas", "switch", "iot"];

export function NetworkDiscoveryDashboard({ open, onOpenChange, agentInstanceId }: Props) {
  const [devices, setDevices] = useState<DiscoveredDevice[]>([]);
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [subnet, setSubnet] = useState("192.168.1.0/24");
  const [selectedModules, setSelectedModules] = useState<string[]>([...ALL_MODULES]);
  const [activeTab, setActiveTab] = useState("all");

  useEffect(() => {
    if (!open || !agentInstanceId) return;
    void loadDevices();

    const channel = supabase
      .channel(`non_printer_${agentInstanceId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "discovered_non_printer_devices",
          filter: `agent_instance_id=eq.${agentInstanceId}`,
        },
        () => void loadDevices(),
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [open, agentInstanceId]);

  async function loadDevices() {
    setLoading(true);
    const { data, error } = await supabase
      .from("discovered_non_printer_devices")
      .select("*")
      .eq("agent_instance_id", agentInstanceId)
      .order("last_seen_at", { ascending: false });
    setLoading(false);
    if (error) {
      toast.error(`Errore caricamento: ${error.message}`);
      return;
    }
    setDevices((data as any) || []);
  }

  async function launchDiscovery() {
    if (!subnet.trim()) {
      toast.error("Inserisci una subnet (es. 192.168.1.0/24)");
      return;
    }
    if (selectedModules.length === 0) {
      toast.error("Seleziona almeno un modulo di discovery");
      return;
    }
    setScanning(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const { error } = await supabase.functions.invoke("agent-remote-commands/enqueue", {
        body: {
          agent_instance_id: agentInstanceId,
          command_type: "extended_discovery",
          payload: { subnet, modules: selectedModules, community: "public" },
          requested_by: userData?.user?.id,
          ttl_minutes: 10,
        },
      });
      if (error) throw error;
      toast.success("Extended discovery avviata. Risultati visibili tra qualche minuto.");
    } catch (e: any) {
      toast.error(`Errore: ${e.message}`);
    } finally {
      setScanning(false);
    }
  }

  function toggleModule(mod: string, checked: boolean) {
    setSelectedModules((prev) =>
      checked ? [...new Set([...prev, mod])] : prev.filter((m) => m !== mod),
    );
  }

  const counts = ALL_MODULES.reduce<Record<string, number>>((acc, m) => {
    const cat = m === "onvif" ? "ip_camera" : m === "sip" ? "voip" : m === "switch" ? "managed_switch" : m;
    acc[cat] = devices.filter((d) => d.device_category === cat).length;
    return acc;
  }, {});

  function deviceCard(d: DiscoveredDevice) {
    const meta = CATEGORY_META[d.device_category] || { label: d.device_category, icon: Search, color: "bg-muted" };
    const Icon = meta.icon;
    return (
      <Card key={d.id} className="border-l-4" style={{ borderLeftColor: "hsl(var(--primary))" }}>
        <CardContent className="pt-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Icon className="h-5 w-5 text-muted-foreground flex-shrink-0" />
              <div className="min-w-0">
                <p className="font-medium truncate">
                  {d.device_brand || "Unknown"} {d.device_model || ""}
                </p>
                <p className="text-xs text-muted-foreground">
                  {d.ip_address} {d.hostname ? `· ${d.hostname}` : ""}
                </p>
              </div>
            </div>
            <Badge variant={d.status === "online" ? "default" : "secondary"} className="text-xs">
              {d.status || "unknown"}
            </Badge>
          </div>
          {d.last_metrics && Object.keys(d.last_metrics).length > 0 && (
            <pre className="text-xs mt-2 p-2 bg-muted rounded max-h-32 overflow-auto">
              {JSON.stringify(d.last_metrics, null, 2)}
            </pre>
          )}
          <p className="text-xs text-muted-foreground mt-2">
            Visto {formatDistanceToNow(new Date(d.last_seen_at), { addSuffix: true, locale: it })}
          </p>
        </CardContent>
      </Card>
    );
  }

  const filteredDevices = activeTab === "all"
    ? devices
    : devices.filter((d) => d.device_category === activeTab);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Network className="h-5 w-5" />
            Network Discovery — Dispositivi non-stampante
          </DialogTitle>
        </DialogHeader>

        {/* Launch panel */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Avvia scansione estesa</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-1">
                <Label className="text-xs">Subnet</Label>
                <Input
                  value={subnet}
                  onChange={(e) => setSubnet(e.target.value)}
                  placeholder="192.168.1.0/24"
                />
              </div>
              <div className="md:col-span-2">
                <Label className="text-xs">Moduli attivi</Label>
                <div className="flex flex-wrap gap-3 mt-2">
                  {ALL_MODULES.map((m) => (
                    <label key={m} className="flex items-center gap-1 text-xs cursor-pointer">
                      <Checkbox
                        checked={selectedModules.includes(m)}
                        onCheckedChange={(c) => toggleModule(m, !!c)}
                      />
                      {m.toUpperCase()}
                    </label>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <Button onClick={launchDiscovery} disabled={scanning} size="sm">
                {scanning ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Search className="h-4 w-4 mr-2" />}
                Avvia discovery
              </Button>
              <Button variant="outline" size="sm" onClick={loadDevices} disabled={loading}>
                <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
                Aggiorna
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              ⚠️ Richiede agent v4.7.0+. La discovery può richiedere fino a 5 minuti per subnet /24.
              Camere IP e NAS sono visibili solo a admin/responsabile tecnico per privacy.
            </p>
          </CardContent>
        </Card>

        <Separator />

        {/* Tabs by category */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col min-h-0">
          <TabsList className="flex-wrap h-auto justify-start">
            <TabsTrigger value="all" className="text-xs">
              Tutti ({devices.length})
            </TabsTrigger>
            {Object.entries(CATEGORY_META).map(([key, meta]) => {
              const Icon = meta.icon;
              return (
                <TabsTrigger key={key} value={key} className="text-xs gap-1">
                  <Icon className="h-3 w-3" />
                  {meta.label} ({counts[key] || 0})
                </TabsTrigger>
              );
            })}
          </TabsList>

          <TabsContent value={activeTab} className="flex-1 mt-3 overflow-hidden">
            <ScrollArea className="h-[400px] pr-3">
              {loading ? (
                <p className="text-sm text-muted-foreground">Caricamento...</p>
              ) : filteredDevices.length === 0 ? (
                <p className="text-sm text-muted-foreground py-8 text-center">
                  Nessun dispositivo trovato in questa categoria. Avvia una nuova discovery.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredDevices.map(deviceCard)}
                </div>
              )}
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
