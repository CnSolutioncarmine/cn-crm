/**
 * EnvSensorsCharts — Sprint 3 v4.6.0 (B.4)
 * Sensori ambientali (temperature/umidità/cicli) per stampanti enterprise.
 */
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Thermometer, Droplets, Activity, Loader2 } from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  agentInstanceId: string;
}

export function EnvSensorsCharts({ open, onOpenChange, agentInstanceId }: Props) {
  const [ip, setIp] = useState("");
  const [brand, setBrand] = useState("");
  const [community, setCommunity] = useState("public");
  const [loading, setLoading] = useState(false);
  const [reading, setReading] = useState<any | null>(null);
  const [commandId, setCommandId] = useState<string | null>(null);

  useEffect(() => {
    if (!commandId) return;
    const channel = supabase
      .channel(`cmd_${commandId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "agent_remote_commands", filter: `id=eq.${commandId}` },
        (payload: any) => {
          const cmd = payload.new;
          if (cmd.status === "completed" && cmd.result) {
            setReading(cmd.result);
            setLoading(false);
            if (cmd.result.source === "unsupported") {
              toast.warning("Brand non supportato per sensori enterprise");
            } else {
              toast.success("Lettura sensori completata");
            }
          } else if (cmd.status === "failed") {
            toast.error(cmd.error_message || "Lettura fallita");
            setLoading(false);
          }
        },
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [commandId]);

  const read = async () => {
    if (!ip) { toast.error("Inserisci l'IP"); return; }
    setLoading(true);
    setReading(null);
    try {
      const { data, error } = await supabase.functions.invoke("agent-remote-commands/enqueue", {
        body: {
          agent_instance_id: agentInstanceId,
          command_type: "read_env_sensors",
          payload: { ip, brand, community },
          ttl_minutes: 5,
        },
      });
      if (error) throw error;
      setCommandId(data.command.id);
    } catch (e: any) {
      toast.error(e.message);
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Thermometer className="h-5 w-5" /> Sensori ambientali
          </DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <Label>IP device</Label>
            <Input value={ip} onChange={(e) => setIp(e.target.value)} placeholder="192.168.1.45" />
          </div>
          <div>
            <Label>Brand</Label>
            <Input value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Konica / Ricoh" />
          </div>
          <div>
            <Label>Community</Label>
            <Input value={community} onChange={(e) => setCommunity(e.target.value)} />
          </div>
        </div>

        {reading && (
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 border rounded-md">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Thermometer className="h-4 w-4" /> Temperature
              </div>
              {reading.temperatures?.length > 0 ? (
                reading.temperatures.map((t: any, i: number) => (
                  <div key={i} className="text-2xl font-bold mt-1">
                    {t.celsius.toFixed(1)}°C{" "}
                    <span className="text-xs text-muted-foreground">{t.label}</span>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">N/D</p>
              )}
            </div>

            <div className="p-3 border rounded-md">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Droplets className="h-4 w-4" /> Umidità
              </div>
              {reading.humidity?.length > 0 ? (
                reading.humidity.map((h: any, i: number) => (
                  <div key={i} className="text-2xl font-bold mt-1">
                    {h.percent}%{" "}
                    <span className="text-xs text-muted-foreground">{h.label}</span>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">N/D</p>
              )}
            </div>

            {Object.keys(reading.cycles || {}).length > 0 && (
              <div className="col-span-2 p-3 border rounded-md">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Activity className="h-4 w-4" /> Cicli motore
                </div>
                <div className="grid grid-cols-2 gap-2 mt-1 text-sm">
                  {Object.entries(reading.cycles).map(([k, v]) => (
                    <div key={k}>
                      <span className="text-muted-foreground">{k}:</span>{" "}
                      <strong>{String(v)}</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          <Button onClick={read} disabled={loading}>
            {loading && <Loader2 className="h-4 w-4 mr-1 animate-spin" />} Leggi sensori
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
