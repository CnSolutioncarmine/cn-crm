import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Activity } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";

interface Props {
  mpsDeviceId: string;
  serialNumber?: string | null;
}

export function DeviceConsumableTimeline({ mpsDeviceId, serialNumber }: Props) {
  const { data: events = [] } = useQuery({
    queryKey: ["device-timeline-events", mpsDeviceId, serialNumber],
    queryFn: async () => {
      if (!serialNumber && !mpsDeviceId) return [];
      const cutoff = new Date();
      cutoff.setMonth(cutoff.getMonth() - 12);

      const { data: deliveries } = await supabase
        .from("agent_supply_deliveries")
        .select("id, created_at, installed_at, supply_name, supply_type, level_before_install, installation_behavior")
        .or(`mps_device_id.eq.${mpsDeviceId}${serialNumber ? `,serial_number.eq.${serialNumber}` : ''}`)
        .gte("created_at", cutoff.toISOString())
        .order("created_at", { ascending: true });

      const events: Array<{ date: string; type: 'delivery' | 'install' | 'critical'; label: string; color: string }> = [];

      (deliveries || []).forEach((d: any) => {
        events.push({
          date: d.created_at,
          type: 'delivery',
          label: `📦 Consegna ${d.supply_name || d.supply_type}`,
          color: 'bg-blue-500',
        });
        if (d.installed_at) {
          events.push({
            date: d.installed_at,
            type: 'install',
            label: `✓ Installato (${d.installation_behavior || 'n/d'}) — livello pre: ${d.level_before_install ?? '?'}%`,
            color: d.installation_behavior === 'puntuale' ? 'bg-green-500' : d.installation_behavior === 'anticipata' ? 'bg-yellow-500' : 'bg-orange-500',
          });
        }
      });

      return events.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    },
    enabled: !!(mpsDeviceId || serialNumber),
  });

  if (events.length === 0) return null;

  const minDate = new Date(events[0].date).getTime();
  const maxDate = Date.now();
  const range = Math.max(1, maxDate - minDate);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <Activity className="h-4 w-4" />
          Timeline ciclo vita consumabili (12 mesi)
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="relative h-20 border-t border-b">
          <div className="absolute inset-x-0 top-1/2 h-px bg-border" />
          {events.map((e, i) => {
            const left = ((new Date(e.date).getTime() - minDate) / range) * 100;
            return (
              <div
                key={i}
                className={`absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full ${e.color} border-2 border-background cursor-help hover:scale-150 transition-transform`}
                style={{ left: `${left}%` }}
                title={`${format(new Date(e.date), "dd MMM yyyy HH:mm", { locale: it })}\n${e.label}`}
              />
            );
          })}
        </div>
        <div className="flex justify-between text-[10px] text-muted-foreground mt-2">
          <span>{format(new Date(minDate), "MMM yy", { locale: it })}</span>
          <span>oggi</span>
        </div>
        <div className="flex gap-3 mt-3 text-xs">
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-500" />Consegna</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-500" />Inst. puntuale</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-yellow-500" />Anticipata</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-orange-500" />Molto anticipata</span>
        </div>
      </CardContent>
    </Card>
  );
}
