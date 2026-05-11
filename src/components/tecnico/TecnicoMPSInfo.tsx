import { Activity, AlertTriangle, MessageSquare } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { translateMPSMessage } from "@/lib/mpsAlertCodes";

interface TecnicoMPSInfoProps {
  machineId: string;
  variant?: "compact" | "expanded";
}

interface MPSExtraData {
  last_update: string | null;
  panel_message: string | null;
  last_error_message: string | null;
  device_status_description: string | null;
  counter_mono: number | null;
  counter_color: number | null;
}

function useMPSExtraData(machineId: string | null) {
  return useQuery({
    queryKey: ["mps-extra-data", machineId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("mps_device_cache")
        .select("last_update, panel_message, last_error_message, device_status_description, counter_mono, counter_color")
        .eq("machine_id", machineId!)
        .maybeSingle();
      if (error) throw error;
      return data as MPSExtraData | null;
    },
    staleTime: 5 * 60 * 1000,
    enabled: !!machineId,
  });
}

export function TecnicoMPSInfo({ machineId, variant = "compact" }: TecnicoMPSInfoProps) {
  const { data } = useMPSExtraData(machineId);

  if (!data) return null;

  const hasMessages = data.panel_message || data.last_error_message || data.device_status_description;

  if (variant === "compact") {
    // Compact: show only error/panel message inline if present
    if (!data.last_error_message && !data.panel_message) return null;

    return (
      <div className="mt-1.5 space-y-0.5">
        {data.last_error_message && (
          <div className="flex items-center gap-1 text-[10px] text-destructive">
            <AlertTriangle className="h-3 w-3 flex-shrink-0" />
            <span className="line-clamp-1">{translateMPSMessage(data.last_error_message)}</span>
          </div>
        )}
        {data.panel_message && !data.last_error_message && (
          <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
            <MessageSquare className="h-3 w-3 flex-shrink-0" />
            <span className="line-clamp-1">{translateMPSMessage(data.panel_message)}</span>
          </div>
        )}
      </div>
    );
  }

  // Expanded variant for preview drawer
  return (
    <div className="space-y-2 mt-2">
      {/* Last MPS update */}
      {data.last_update && (
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground flex items-center gap-1">
            <Activity className="h-3 w-3" />
            Ultima lettura MPS
          </span>
          <span className="font-medium">
            {format(new Date(data.last_update), "d MMM yyyy, HH:mm", { locale: it })}
          </span>
        </div>
      )}

      {/* Counters from MPS */}
      {(data.counter_mono != null || data.counter_color != null) && (
        <div className="flex items-center gap-3 text-xs">
          {data.counter_mono != null && (
            <span>
              <span className="text-muted-foreground">B/N: </span>
              <span className="font-mono font-medium">{data.counter_mono.toLocaleString()}</span>
            </span>
          )}
          {data.counter_color != null && data.counter_color > 0 && (
            <span>
              <span className="text-muted-foreground">Colore: </span>
              <span className="font-mono font-medium">{data.counter_color.toLocaleString()}</span>
            </span>
          )}
        </div>
      )}

      {/* Panel messages */}
      {hasMessages && (
        <div className="space-y-1">
          <p className="text-xs font-medium flex items-center gap-1">
            <MessageSquare className="h-3 w-3" />
            Messaggi Pannello
          </p>
          {data.panel_message && (
            <div className="p-1.5 rounded bg-muted text-[11px] font-mono line-clamp-2">
              {translateMPSMessage(data.panel_message)}
            </div>
          )}
          {data.device_status_description && data.device_status_description !== data.panel_message && (
            <div className="p-1.5 rounded bg-muted text-[11px]">
              <span className="text-muted-foreground">Stato: </span>{translateMPSMessage(data.device_status_description)}
            </div>
          )}
          {data.last_error_message && (
            <div className="p-1.5 rounded bg-destructive/10 text-[11px] text-destructive">
              <AlertTriangle className="h-3 w-3 inline mr-1" />
              {translateMPSMessage(data.last_error_message)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
