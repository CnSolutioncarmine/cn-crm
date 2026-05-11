import { useEffect, useMemo, useState } from "react";
import { useOutletContext, useNavigate, useParams } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import {
  RefreshCw, Search, Printer, Camera, Phone, Battery, HardDrive, Cable, Wifi, Cpu, Map,
} from "lucide-react";
import { toast } from "sonner";
import type { AgentCenterContext } from "@/components/agent/control-center/AgentControlCenterShell";
import { FloorPlanRoomAssignment, FloorPlanDevice } from "@/components/agent/control-center/FloorPlanRoomAssignment";

interface DiscoveredDevice {
  id: string;
  device_brand: string | null;
  device_model: string | null;
  device_ip: string | null;
  device_mac: string | null;
  device_serial: string | null;
  change_type: string;
  detected_at: string;
  device_info: any;
}

const CATEGORY_META: Record<string, { label: string; icon: typeof Printer; color: string }> = {
  printer: { label: "Stampanti", icon: Printer, color: "text-blue-500 bg-blue-500/10 border-blue-500/30" },
  camera: { label: "Camere IP", icon: Camera, color: "text-rose-500 bg-rose-500/10 border-rose-500/30" },
  voip: { label: "VoIP", icon: Phone, color: "text-violet-500 bg-violet-500/10 border-violet-500/30" },
  ups: { label: "UPS", icon: Battery, color: "text-amber-500 bg-amber-500/10 border-amber-500/30" },
  nas: { label: "NAS", icon: HardDrive, color: "text-emerald-500 bg-emerald-500/10 border-emerald-500/30" },
  switch: { label: "Switch", icon: Cable, color: "text-cyan-500 bg-cyan-500/10 border-cyan-500/30" },
  iot: { label: "IoT / Altri", icon: Wifi, color: "text-pink-500 bg-pink-500/10 border-pink-500/30" },
  unknown: { label: "Sconosciuti", icon: Cpu, color: "text-muted-foreground bg-muted border-border" },
};

function categorize(d: DiscoveredDevice): string {
  const info = d.device_info || {};
  const cat = (info.category || info.device_type || "").toLowerCase();
  if (cat.includes("print")) return "printer";
  if (cat.includes("cam") || cat.includes("onvif")) return "camera";
  if (cat.includes("voip") || cat.includes("sip")) return "voip";
  if (cat.includes("ups")) return "ups";
  if (cat.includes("nas")) return "nas";
  if (cat.includes("switch")) return "switch";
  if (cat.includes("iot") || cat.includes("opc") || cat.includes("modbus") || cat.includes("mqtt")) return "iot";
  const brand = (d.device_brand || "").toLowerCase();
  if (brand.match(/hp|epson|kyocera|canon|brother|xerox|lexmark/)) return "printer";
  return "unknown";
}

export default function AgentCenterNetwork() {
  const ctx = useOutletContext<AgentCenterContext>();
  const navigate = useNavigate();
  const { agentId } = useParams();
  const [devices, setDevices] = useState<DiscoveredDevice[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [filter, setFilter] = useState("");
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [showFloorPlan, setShowFloorPlan] = useState(false);

  // Build floor plan device list from discovered devices (categorized)
  const floorDevices: FloorPlanDevice[] = useMemo(() =>
    devices.slice(0, 50).map((d) => ({
      id: d.id,
      label: `${d.device_brand || "?"} ${d.device_model || ""}`.trim() || d.device_ip || d.id.slice(0, 6),
      brand: d.device_brand,
      model: d.device_model,
      category: categorize(d),
    })),
  [devices]);

  // Persist floor plan in localStorage per agent (lightweight)
  const planKey = ctx.agent?.id ? `floor-plan-${ctx.agent.id}` : "";
  const savedPlan = planKey ? safeJSON(localStorage.getItem(planKey)) : null;

  const fetchDevices = async () => {
    if (!ctx.agent?.id) return;
    setLoading(true);
    const { data } = await supabase
      .from("agent_device_changes")
      .select("id, device_brand, device_model, device_ip, device_mac, device_serial, change_type, detected_at, device_info")
      .eq("agent_instance_id", ctx.agent.id)
      .order("detected_at", { ascending: false })
      .limit(500);
    setDevices((data as DiscoveredDevice[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchDevices();
  }, [ctx.agent?.id]);

  const triggerScan = async () => {
    if (!ctx.agent?.id) return;
    setScanning(true);
    try {
      const { error } = await supabase.from("agent_remote_commands").insert({
        agent_instance_id: ctx.agent.id,
        command_type: "extended_discovery",
        payload: { categories: ["printer", "camera", "voip", "ups", "nas", "switch", "iot"] },
        status: "pending",
      });
      if (error) throw error;
      toast.success("Scansione avviata", { description: "I risultati appariranno tra qualche minuto." });
      setTimeout(fetchDevices, 5000);
    } catch (e: any) {
      toast.error("Impossibile avviare la scansione", { description: e.message });
    } finally {
      setScanning(false);
    }
  };

  const grouped = devices
    .filter((d) => {
      if (!filter) return true;
      const f = filter.toLowerCase();
      return (
        d.device_ip?.toLowerCase().includes(f) ||
        d.device_brand?.toLowerCase().includes(f) ||
        d.device_model?.toLowerCase().includes(f) ||
        d.device_mac?.toLowerCase().includes(f)
      );
    })
    .reduce((acc, d) => {
      const c = categorize(d);
      if (activeCategory && c !== activeCategory) return acc;
      (acc[c] = acc[c] || []).push(d);
      return acc;
    }, {} as Record<string, DiscoveredDevice[]>);

  const categories = Object.keys(CATEGORY_META).map((k) => ({
    key: k,
    ...CATEGORY_META[k],
    count: devices.filter((d) => categorize(d) === k).length,
  })).filter((c) => c.count > 0);

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Mappa di rete</h1>
          <p className="text-sm text-muted-foreground">
            {devices.length} dispositivi scoperti su questo agent
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Filtra per IP, brand, modello…"
              className="pl-8 h-9 w-full md:w-72"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </div>
          <Button variant="outline" size="sm" onClick={fetchDevices} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-1.5 ${loading ? "animate-spin" : ""}`} />
            Aggiorna
          </Button>
          <Button size="sm" onClick={triggerScan} disabled={scanning}>
            {scanning ? "Avvio…" : "Scan ora"}
          </Button>
        </div>
      </div>

      {/* Category chips */}
      <div className="flex gap-2 flex-wrap">
        <button
          onClick={() => setActiveCategory(null)}
          className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
            !activeCategory ? "bg-primary text-primary-foreground border-primary" : "bg-card hover:bg-muted border-border"
          }`}
        >
          Tutti ({devices.length})
        </button>
        {categories.map((c) => (
          <button
            key={c.key}
            onClick={() => setActiveCategory(activeCategory === c.key ? null : c.key)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all flex items-center gap-1.5 ${
              activeCategory === c.key ? c.color : "bg-card hover:bg-muted border-border"
            }`}
          >
            <c.icon className="h-3 w-3" />
            {c.label} ({c.count})
          </button>
        ))}
      </div>

      {/* Visual grid map */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {Object.entries(grouped).map(([category, list]) => {
          const meta = CATEGORY_META[category];
          return (
            <Card key={category} className={`border-2 ${meta.color}`}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <meta.icon className="h-4 w-4" />
                  {meta.label}
                  <Badge variant="secondary" className="ml-auto">{list.length}</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-3 pt-0">
                <ScrollArea className="h-[280px] pr-2">
                  <div className="space-y-1.5">
                    {list.map((d) => (
                      <button
                        key={d.id}
                        onClick={() => navigate(`/agent-control-center/${agentId}/printers/${d.id}`)}
                        className="w-full text-left p-2 rounded-md hover:bg-muted transition-colors group"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate">
                              {d.device_brand} {d.device_model}
                            </p>
                            <p className="text-xs text-muted-foreground font-mono">
                              {d.device_ip || d.device_mac || "—"}
                            </p>
                          </div>
                          <div className={`h-2 w-2 rounded-full shrink-0 ${
                            d.change_type === "added" ? "bg-success" : "bg-amber-500"
                          }`} />
                        </div>
                      </button>
                    ))}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Floor plan toggle */}
      <div className="flex items-center justify-between border-t pt-3">
        <p className="text-xs text-muted-foreground">
          Visualizza i dispositivi su una planimetria caricata dall'utente
        </p>
        <Button variant="outline" size="sm" onClick={() => setShowFloorPlan((v) => !v)}>
          <Map className="h-3.5 w-3.5 mr-2" />
          {showFloorPlan ? "Nascondi planimetria" : "Mostra planimetria"}
        </Button>
      </div>

      {showFloorPlan && (
        <FloorPlanRoomAssignment
          devices={floorDevices.map((d) => ({
            ...d,
            x: savedPlan?.positions?.[d.id]?.x,
            y: savedPlan?.positions?.[d.id]?.y,
          }))}
          initialImageUrl={savedPlan?.imageDataUrl || null}
          onSave={(data) => {
            if (planKey) localStorage.setItem(planKey, JSON.stringify(data));
          }}
        />
      )}

      {devices.length === 0 && !loading && (
        <Card>
          <CardContent className="py-12 text-center">
            <Wifi className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm text-muted-foreground mb-4">
              Nessun dispositivo scoperto. Avvia una scansione per popolare la mappa.
            </p>
            <Button onClick={triggerScan} disabled={scanning}>
              {scanning ? "Avvio…" : "Avvia discovery"}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function safeJSON(s: string | null): { imageDataUrl?: string | null; positions?: Record<string, { x: number; y: number }> } | null {
  if (!s) return null;
  try { return JSON.parse(s); } catch { return null; }
}
