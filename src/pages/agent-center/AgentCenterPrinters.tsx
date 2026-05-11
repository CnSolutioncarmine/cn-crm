import { useEffect, useState } from "react";
import { useNavigate, useOutletContext, useParams } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Printer, Search, Cpu } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { AgentCenterContext } from "@/components/agent/control-center/AgentControlCenterShell";

interface DeviceRow {
  id: string;
  device_brand: string | null;
  device_model: string | null;
  device_ip: string | null;
  device_serial: string | null;
  detected_at: string;
}

export default function AgentCenterPrinters() {
  const ctx = useOutletContext<AgentCenterContext>();
  const navigate = useNavigate();
  const { agentId } = useParams();
  const [rows, setRows] = useState<DeviceRow[]>([]);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!ctx.agent?.id) return;
    setLoading(true);
    supabase
      .from("agent_device_changes")
      .select("id, device_brand, device_model, device_ip, device_serial, detected_at")
      .eq("agent_instance_id", ctx.agent.id)
      .eq("change_type", "discovered")
      .order("detected_at", { ascending: false })
      .limit(200)
      .then(({ data }) => {
        setRows((data || []) as DeviceRow[]);
        setLoading(false);
      });
  }, [ctx.agent?.id]);

  const filtered = rows.filter((r) => {
    if (!filter) return true;
    const q = filter.toLowerCase();
    return (
      (r.device_brand || "").toLowerCase().includes(q) ||
      (r.device_model || "").toLowerCase().includes(q) ||
      (r.device_ip || "").toLowerCase().includes(q) ||
      (r.device_serial || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-4">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Printer className="h-6 w-6 text-primary" />
          Stampanti rilevate
        </h1>
        <p className="text-sm text-muted-foreground">
          {rows.length} dispositivo{rows.length === 1 ? "" : "i"} scoperto{rows.length === 1 ? "" : "i"} dalla discovery
        </p>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Cerca brand, modello, IP, serial..."
          className="pl-9"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </div>

      {loading ? (
        <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">Caricamento...</CardContent></Card>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <Cpu className="h-10 w-10 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">Nessun dispositivo trovato</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((r) => (
            <Card
              key={r.id}
              className="cursor-pointer hover:shadow-md hover:-translate-y-0.5 transition-all"
              onClick={() => navigate(`/agent-control-center/${agentId}/printers/${r.id}`)}
            >
              <CardContent className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-sm truncate">{r.device_brand || "Brand sconosciuto"}</p>
                    <p className="text-xs text-muted-foreground truncate">{r.device_model || "—"}</p>
                  </div>
                  <Printer className="h-4 w-4 text-muted-foreground shrink-0" />
                </div>
                <div className="flex flex-wrap gap-1">
                  {r.device_ip && <Badge variant="outline" className="font-mono text-[10px]">{r.device_ip}</Badge>}
                  {r.device_serial && <Badge variant="outline" className="font-mono text-[10px]">SN: {r.device_serial}</Badge>}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
