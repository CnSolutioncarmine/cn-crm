import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ShieldCheck, User, Clock } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";

const ACTION_LABELS: Record<string, { label: string; tone: "default" | "secondary" | "destructive" | "outline" }> = {
  view: { label: "Visualizzazione", tone: "outline" },
  export_excel: { label: "Export Excel", tone: "secondary" },
  export_qr: { label: "Etichetta QR", tone: "secondary" },
  ai_suggestions_view: { label: "AI Suggestions", tone: "default" },
  cve_check: { label: "Check CVE", tone: "default" },
  privacy_toggle: { label: "Privacy Mode", tone: "destructive" },
  remote_command: { label: "Comando remoto", tone: "destructive" },
  delivery_create: { label: "Consegna creata", tone: "default" },
  config_change: { label: "Modifica config", tone: "destructive" },
  preference_update: { label: "Preferenze", tone: "outline" },
  bookmark_add: { label: "Segnalibro +", tone: "secondary" },
  bookmark_delete: { label: "Segnalibro -", tone: "secondary" },
};

interface Props {
  mpsDeviceId: string;
  limit?: number;
}

export function DeviceAuditTrail({ mpsDeviceId, limit = 30 }: Props) {
  const { data: logs = [], isLoading } = useQuery({
    queryKey: ["device-audit-log", mpsDeviceId, limit],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("device_audit_log")
        .select("*")
        .eq("mps_device_id", mpsDeviceId)
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data || [];
    },
    refetchInterval: 60000,
  });

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm">
          <ShieldCheck className="h-4 w-4 text-primary" />
          Audit Trail accessi
          <Badge variant="outline" className="ml-auto">{logs.length}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-xs text-muted-foreground">Caricamento...</p>
        ) : logs.length === 0 ? (
          <p className="text-xs text-muted-foreground">Nessun accesso registrato.</p>
        ) : (
          <ScrollArea className="h-64 pr-3">
            <div className="space-y-2">
              {logs.map((log: any) => {
                const meta = ACTION_LABELS[log.action] || { label: log.action, tone: "outline" as const };
                return (
                  <div
                    key={log.id}
                    className="flex items-start gap-2 text-xs border-l-2 border-muted pl-2 py-1 hover:bg-muted/30 rounded-r"
                  >
                    <Badge variant={meta.tone} className="text-[10px] shrink-0">
                      {meta.label}
                    </Badge>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <User className="h-3 w-3" />
                        <span className="truncate">{log.user_email || "—"}</span>
                      </div>
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {formatDistanceToNow(new Date(log.created_at), { addSuffix: true, locale: it })}
                      </div>
                      {log.details && Object.keys(log.details).length > 0 && (
                        <div className="mt-1 text-[10px] font-mono text-muted-foreground/80 truncate">
                          {JSON.stringify(log.details)}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}
