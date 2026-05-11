import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Network, ArrowRight, History } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { Skeleton } from "@/components/ui/skeleton";

interface MachineIPHistoryProps {
  /** Identificatore macchina interno (preferito) */
  machineId?: string | null;
  /** Identificatore MPS (alternativa a machineId) */
  mpsDeviceId?: string | null;
  /** Numero seriale (ultima alternativa) */
  serialNumber?: string | null;
  /** Limite righe (default 30) */
  limit?: number;
  /** Versione compatta senza Card wrapper */
  compact?: boolean;
}

interface IPHistoryRow {
  id: string;
  ip_address: string;
  previous_ip: string | null;
  mac_address: string | null;
  host_name: string | null;
  detected_at: string;
  source: string | null;
}

export function MachineIPHistory({
  machineId,
  mpsDeviceId,
  serialNumber,
  limit = 30,
  compact = false,
}: MachineIPHistoryProps) {
  const { data, isLoading } = useQuery({
    queryKey: ["mps-ip-history", machineId, mpsDeviceId, serialNumber, limit],
    queryFn: async () => {
      let q = supabase
        .from("mps_device_ip_history")
        .select("id, ip_address, previous_ip, mac_address, host_name, detected_at, source")
        .order("detected_at", { ascending: false })
        .limit(limit);

      if (machineId) q = q.eq("machine_id", machineId);
      else if (mpsDeviceId) q = q.eq("mps_device_id", mpsDeviceId);
      else if (serialNumber) q = q.eq("serial_number", serialNumber);
      else return [] as IPHistoryRow[];

      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as IPHistoryRow[];
    },
    enabled: !!(machineId || mpsDeviceId || serialNumber),
    staleTime: 60 * 1000,
  });

  const content = (
    <div className="space-y-2">
      {isLoading && (
        <div className="space-y-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      )}

      {!isLoading && (!data || data.length === 0) && (
        <p className="text-sm text-muted-foreground italic">
          Nessun cambio IP registrato per questa macchina.
        </p>
      )}

      {!isLoading && data && data.length > 0 && (
        <div className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
          {data.map((row, idx) => {
            const isCurrent = idx === 0;
            const isChange = !!row.previous_ip && row.previous_ip !== row.ip_address;
            return (
              <div
                key={row.id}
                className={`flex items-center justify-between gap-3 rounded-md border p-2 text-sm ${
                  isCurrent ? "border-primary/40 bg-primary/5" : "bg-muted/30"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Network className={`h-4 w-4 flex-shrink-0 ${isCurrent ? "text-primary" : "text-muted-foreground"}`} />
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {isChange && row.previous_ip && (
                        <>
                          <span className="font-mono text-xs text-muted-foreground line-through">
                            {row.previous_ip}
                          </span>
                          <ArrowRight className="h-3 w-3 text-muted-foreground" />
                        </>
                      )}
                      <span className="font-mono font-medium">{row.ip_address}</span>
                      {isCurrent && (
                        <Badge variant="outline" className="text-[10px] h-4 px-1">
                          Attuale
                        </Badge>
                      )}
                      {row.source === "backfill" && (
                        <Badge variant="secondary" className="text-[10px] h-4 px-1">
                          Iniziale
                        </Badge>
                      )}
                    </div>
                    {(row.mac_address || row.host_name) && (
                      <span className="text-[11px] text-muted-foreground truncate">
                        {row.host_name && <span>{row.host_name}</span>}
                        {row.host_name && row.mac_address && " · "}
                        {row.mac_address && (
                          <span className="font-mono">{row.mac_address}</span>
                        )}
                      </span>
                    )}
                  </div>
                </div>
                <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                  {format(new Date(row.detected_at), "d MMM yyyy HH:mm", { locale: it })}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  if (compact) return content;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <History className="h-4 w-4" />
          Storico Indirizzi IP
        </CardTitle>
      </CardHeader>
      <CardContent>{content}</CardContent>
    </Card>
  );
}