import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type CommissionAction =
  | "created"
  | "status_changed"
  | "signed"
  | "document_uploaded"
  | "email_sent"
  | "link_generated";

export const actionLabels: Record<CommissionAction, string> = {
  created: "Commissione creata",
  status_changed: "Cambio stato",
  signed: "Firmata",
  document_uploaded: "Documento caricato",
  email_sent: "Email inviata",
  link_generated: "Link upload generato",
};

export interface CommissionActivityLogEntry {
  id: string;
  commission_id: string;
  action: string;
  actor_email: string | null;
  metadata: Record<string, any> | null;
  created_at: string;
}

export function useCommissionActivityLog(commissionId: string | null) {
  return useQuery({
    queryKey: ["commission-activity-log", commissionId],
    queryFn: async () => {
      if (!commissionId) return [];
      const { data, error } = await supabase
        .from("commission_activity_log")
        .select("*")
        .eq("commission_id", commissionId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as CommissionActivityLogEntry[];
    },
    enabled: !!commissionId,
  });
}
