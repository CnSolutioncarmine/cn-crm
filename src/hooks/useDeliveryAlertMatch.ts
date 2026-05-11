import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Trova un alert attivo non risolto compatibile con la consegna in corso.
 * Compatibilità: stesso device (mps_device_id o serial_number) + tipo materiale coerente
 * (e, se disponibile, colore coerente).
 */
export interface AlertMatchInput {
  mps_device_id?: string | null;
  serial_number?: string | null;
  supply_type?: string | null;
  color?: string | null;
  enabled?: boolean;
}

export interface MatchedAlert {
  id: string;
  title: string;
  alert_type: string;
  severity: string;
  message: string | null;
  created_at: string;
  details: any;
  serial_number: string | null;
  mps_device_id: string | null;
}

const SUPPLY_KEYWORDS: Record<string, string[]> = {
  toner: ["toner", "ink"],
  drum: ["drum", "tambur"],
  waste_toner: ["waste", "vaschet", "maintenance_box"],
  fuser: ["fuser", "fusor"],
  transfer_belt: ["belt", "cinghi"],
  maintenance_kit: ["maintenance_kit", "kit"],
};

const COLOR_NORMALIZE = (c: string | null | undefined): string => {
  const s = (c || "").toLowerCase();
  if (s.includes("nero") || s === "k" || s.includes("black")) return "k";
  if (s.includes("ciano") || s === "c" || s.includes("cyan")) return "c";
  if (s.includes("magenta") || s === "m") return "m";
  if (s.includes("giallo") || s === "y" || s.includes("yellow")) return "y";
  return "";
};

export function useDeliveryAlertMatch({
  mps_device_id,
  serial_number,
  supply_type,
  color,
  enabled = true,
}: AlertMatchInput) {
  const queryEnabled = !!enabled && (!!mps_device_id || !!serial_number) && !!supply_type;

  const query = useQuery({
    queryKey: ["delivery-alert-match", mps_device_id, serial_number, supply_type, color],
    queryFn: async (): Promise<MatchedAlert | null> => {
      let q = supabase
        .from("agent_alerts")
        .select("id, title, alert_type, severity, message, created_at, details, serial_number, mps_device_id")
        .is("resolved_at", null)
        .order("created_at", { ascending: false })
        .limit(20);

      if (mps_device_id) {
        q = q.eq("mps_device_id", mps_device_id);
      } else if (serial_number) {
        q = q.eq("serial_number", serial_number);
      }

      const { data, error } = await q;
      if (error) throw error;

      const keywords = SUPPLY_KEYWORDS[supply_type || ""] || [];
      const wantedColor = COLOR_NORMALIZE(color);

      const matches = (data || []).filter((a: any) => {
        const hay = `${a.alert_type || ""} ${a.title || ""} ${JSON.stringify(a.details || {})}`.toLowerCase();
        const supplyOk = keywords.length === 0 || keywords.some(k => hay.includes(k));
        if (!supplyOk) return false;
        if (!wantedColor) return true;
        const alertColor = COLOR_NORMALIZE(a?.details?.toner_color || a?.details?.color || "");
        if (!alertColor) return true; // alert generico → compatibile
        return alertColor === wantedColor;
      });

      // Preferisci severity critical
      matches.sort((a: any, b: any) => {
        const sev = (s: string) => (s === "critical" ? 0 : s === "warning" ? 1 : 2);
        return sev(a.severity) - sev(b.severity);
      });

      return (matches[0] as MatchedAlert) || null;
    },
    enabled: queryEnabled,
    staleTime: 30_000,
  });

  return {
    matchingAlert: query.data || null,
    isLoading: query.isLoading,
  };
}
