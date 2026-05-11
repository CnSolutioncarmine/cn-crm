import { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Clock, Save } from "lucide-react";

interface UpdateScheduleConfig {
  enabled: boolean;
  start_hour: number;
  end_hour: number;
  timezone: string;
}

interface AgentUpdateScheduleConfigProps {
  agentId: string;
  initial?: UpdateScheduleConfig | null;
}

const DEFAULT: UpdateScheduleConfig = {
  enabled: false,
  start_hour: 2,
  end_hour: 4,
  timezone: "Europe/Rome",
};

const TIMEZONES = [
  "Europe/Rome",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "UTC",
];

export function AgentUpdateScheduleConfig({ agentId, initial }: AgentUpdateScheduleConfigProps) {
  const qc = useQueryClient();
  const [cfg, setCfg] = useState<UpdateScheduleConfig>(() => ({ ...DEFAULT, ...(initial || {}) }));

  useEffect(() => {
    if (initial) setCfg({ ...DEFAULT, ...initial });
  }, [initial]);

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("agent_instances")
        .update({ update_schedule: cfg as never })
        .eq("id", agentId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Programmazione aggiornamenti salvata");
      qc.invalidateQueries({ queryKey: ["agent-instances"] });
    },
    onError: (e) => toast.error("Errore: " + (e as Error).message),
  });

  return (
    <Card>
      <CardContent className="pt-4 space-y-4">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="flex items-center gap-2 text-sm font-semibold">
              <Clock className="h-4 w-4" />
              Programmazione aggiornamenti agent
            </Label>
            <p className="text-xs text-muted-foreground">
              L'agent verrà aggiornato solo nella fascia oraria indicata (riduce disturbi durante l'orario lavorativo).
            </p>
          </div>
          <Switch
            checked={cfg.enabled}
            onCheckedChange={(v) => setCfg({ ...cfg, enabled: v })}
          />
        </div>

        {cfg.enabled && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <Label className="text-xs">Ora inizio</Label>
              <Input
                type="number"
                min={0}
                max={23}
                value={cfg.start_hour}
                onChange={(e) => setCfg({ ...cfg, start_hour: Number(e.target.value) })}
              />
            </div>
            <div>
              <Label className="text-xs">Ora fine</Label>
              <Input
                type="number"
                min={0}
                max={23}
                value={cfg.end_hour}
                onChange={(e) => setCfg({ ...cfg, end_hour: Number(e.target.value) })}
              />
            </div>
            <div>
              <Label className="text-xs">Fuso orario</Label>
              <Select value={cfg.timezone} onValueChange={(v) => setCfg({ ...cfg, timezone: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TIMEZONES.map((tz) => <SelectItem key={tz} value={tz}>{tz}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}

        {cfg.enabled && (
          <p className="text-xs text-muted-foreground">
            Finestra: <strong>{String(cfg.start_hour).padStart(2, "0")}:00 → {String(cfg.end_hour).padStart(2, "0")}:00</strong> ({cfg.timezone})
            {cfg.start_hour > cfg.end_hour && " (notte, attraversa la mezzanotte)"}
          </p>
        )}

        <Button onClick={() => save.mutate()} disabled={save.isPending} size="sm">
          <Save className="h-4 w-4 mr-2" />
          Salva programmazione
        </Button>
      </CardContent>
    </Card>
  );
}

export default AgentUpdateScheduleConfig;
