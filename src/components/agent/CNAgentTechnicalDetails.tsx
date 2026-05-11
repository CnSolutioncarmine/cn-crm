import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Network, Clock, Cpu, Hash, Wifi, ServerCog, Calendar } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";

interface Props {
  device: any;
}

function Row({ icon, label, value, mono = false }: { icon?: React.ReactNode; label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-0.5 sm:gap-3 py-1.5 border-b last:border-0">
      <div className="flex items-center gap-2 text-xs text-muted-foreground sm:min-w-[140px]">
        {icon}
        <span>{label}</span>
      </div>
      <div className={`text-sm sm:text-right break-all ${mono ? "font-mono" : "font-medium"}`}>
        {value ?? <span className="text-muted-foreground">—</span>}
      </div>
    </div>
  );
}

export function CNAgentTechnicalDetails({ device }: Props) {
  const mpsDeviceId = device?.mps_device_id;
  const serial = device?.serial_number;

  // First reading
  const { data: firstReading } = useQuery({
    queryKey: ["device-first-reading", mpsDeviceId],
    queryFn: async () => {
      if (!mpsDeviceId) return null;
      const { data } = await supabase
        .from("agent_readings_history")
        .select("reading_at, counter_mono, counter_color")
        .eq("mps_device_id", mpsDeviceId)
        .order("reading_at", { ascending: true })
        .limit(1)
        .maybeSingle();
      return data;
    },
    enabled: !!mpsDeviceId,
    staleTime: 60 * 60 * 1000,
  });

  // Per-supply install dates
  const { data: installations = [] } = useQuery({
    queryKey: ["device-supply-installations-detail", mpsDeviceId],
    queryFn: async () => {
      if (!mpsDeviceId) return [];
      const { data } = await supabase
        .from("device_supply_installations")
        .select("supply_description, supply_color, supply_type, installed_at")
        .eq("mps_device_id", mpsDeviceId)
        .order("installed_at", { ascending: false });
      return data || [];
    },
    enabled: !!mpsDeviceId,
    staleTime: 5 * 60 * 1000,
  });

  // Latest installations grouped per (type+color)
  const latestPerSupply = (() => {
    const seen = new Map<string, any>();
    for (const i of installations) {
      const key = `${i.supply_type}-${(i.supply_color || "").toLowerCase()}`;
      if (!seen.has(key)) seen.set(key, i);
    }
    return Array.from(seen.values());
  })();

  const ext = device?.extended_telemetry || {};
  const firmware = ext.firmware || ext.epson_data?.firmware || device?.firmware_version || null;
  const tcpPorts: number[] | undefined = ext.open_tcp_ports || ext.tcp_ports || ext.network?.open_ports;
  const snmpVersions: string[] | undefined = ext.snmp_versions || ext.snmp_supported || (ext.snmp_v1 ? ["v1"] : undefined);
  const sysName = device?.host_name || ext.sys_name || ext.sysName || null;

  // Last comm = newest of last_update / cached_at / updated_at
  const lastComm = device?.last_update || device?.cached_at || device?.updated_at || null;

  return (
    <Card className="border-primary/20">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm flex items-center gap-2">
          <ServerCog className="h-4 w-4 text-primary" /> Dettagli tecnici CN Agent
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Communication */}
        <div>
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground mb-1.5">Comunicazione</div>
          <Row
            icon={<Clock className="h-3.5 w-3.5" />}
            label="Ultima comunicazione"
            value={lastComm ? format(new Date(lastComm), "dd/MM/yyyy HH:mm:ss", { locale: it }) : null}
            mono
          />
          <Row
            icon={<Calendar className="h-3.5 w-3.5" />}
            label="Data prima lettura"
            value={firstReading?.reading_at ? format(new Date(firstReading.reading_at), "dd/MM/yyyy HH:mm", { locale: it }) : null}
            mono
          />
        </div>

        {/* Network */}
        <div>
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground mb-1.5">Rete</div>
          <Row icon={<Network className="h-3.5 w-3.5" />} label="Indirizzo IP" value={device?.ip_address} mono />
          <Row icon={<Hash className="h-3.5 w-3.5" />} label="MAC Address" value={device?.mac_address} mono />
          <Row icon={<Cpu className="h-3.5 w-3.5" />} label="System Name" value={sysName} mono />
          <Row
            icon={<Wifi className="h-3.5 w-3.5" />}
            label="Porte TCP aperte"
            value={
              tcpPorts && tcpPorts.length > 0 ? (
                <div className="flex flex-wrap gap-1 sm:justify-end">
                  {tcpPorts.map((p) => (
                    <Badge key={p} variant="outline" className="text-[10px] font-mono px-1.5">{p}</Badge>
                  ))}
                </div>
              ) : null
            }
          />
          <Row
            label="Protocolli SNMP"
            value={
              snmpVersions && snmpVersions.length > 0 ? (
                <div className="flex flex-wrap gap-1 sm:justify-end">
                  {snmpVersions.map((v) => (
                    <Badge key={v} variant="secondary" className="text-[10px] uppercase">{v}</Badge>
                  ))}
                </div>
              ) : null
            }
          />
          <Row label="Firmware" value={firmware} mono />
        </div>

        {/* Installation counters */}
        <div>
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground mb-1.5">Contatori a installazione</div>
          <Row
            label="Mono installazione"
            value={device?.installation_counter_mono != null ? Number(device.installation_counter_mono).toLocaleString("it-IT") : null}
            mono
          />
          <Row
            label="Colore installazione"
            value={device?.installation_counter_color != null ? Number(device.installation_counter_color).toLocaleString("it-IT") : null}
            mono
          />
          <Row
            label="Data installazione"
            value={device?.installation_date ? format(new Date(device.installation_date), "dd/MM/yyyy", { locale: it }) : null}
            mono
          />
        </div>

        {/* Per-supply install dates */}
        {latestPerSupply.length > 0 && (
          <div>
            <div className="text-[11px] uppercase tracking-wide text-muted-foreground mb-1.5">Installazione consumabili</div>
            <div className="space-y-1">
              {latestPerSupply.map((i, idx) => (
                <div key={idx} className="flex items-center justify-between text-xs py-1 border-b last:border-0">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-[10px] uppercase">{i.supply_type}</Badge>
                    <span className="font-medium">{i.supply_description || i.supply_color || "—"}</span>
                  </div>
                  <span className="font-mono text-muted-foreground">
                    {format(new Date(i.installed_at), "dd/MM/yyyy HH:mm", { locale: it })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
