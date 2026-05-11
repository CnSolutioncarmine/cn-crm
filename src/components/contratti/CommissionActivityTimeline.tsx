import { format } from "date-fns";
import { it } from "date-fns/locale";
import { Loader2, History, Plus, RefreshCw, Pencil, Upload, Mail, Link2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useCommissionActivityLog, actionLabels, type CommissionAction } from "@/hooks/useCommissionActivityLog";

const actionIcons: Record<CommissionAction, React.ElementType> = {
  created: Plus,
  status_changed: RefreshCw,
  signed: Pencil,
  document_uploaded: Upload,
  email_sent: Mail,
  link_generated: Link2,
};

const actionColors: Record<CommissionAction, string> = {
  created: "bg-blue-500",
  status_changed: "bg-amber-500",
  signed: "bg-emerald-600",
  document_uploaded: "bg-purple-500",
  email_sent: "bg-indigo-500",
  link_generated: "bg-teal-500",
};

const statusLabels: Record<string, string> = {
  bozza: "Bozza",
  compilata: "Compilata",
  firmata: "Firmata",
  annullata: "Annullata",
};

interface Props {
  commissionId: string;
}

export function CommissionActivityTimeline({ commissionId }: Props) {
  const { data: logs = [], isLoading } = useCommissionActivityLog(commissionId);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (logs.length === 0) {
    return (
      <div className="text-center py-6 text-muted-foreground">
        <History className="h-8 w-8 mx-auto mb-2 opacity-50" />
        <p className="text-sm">Nessuna attività registrata</p>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2 mb-4">
        <History className="h-4 w-4 text-muted-foreground" />
        <span className="text-sm font-medium text-muted-foreground">
          Storico Attività
        </span>
        <Badge variant="secondary" className="ml-auto">{logs.length}</Badge>
      </div>

      <ScrollArea className="max-h-[400px]">
        <div className="relative pl-6 space-y-4 pr-4">
          <div className="absolute left-2 top-2 bottom-2 w-px bg-border" />

          {logs.map((log) => {
            const action = log.action as CommissionAction;
            const Icon = actionIcons[action] || History;
            const colorClass = actionColors[action] || "bg-gray-500";
            const label = actionLabels[action] || log.action;
            const meta = log.metadata || {};

            return (
              <div key={log.id} className="relative flex gap-3">
                <div className={`absolute -left-4 w-4 h-4 rounded-full ${colorClass} flex items-center justify-center`}>
                  <Icon className="h-2.5 w-2.5 text-white" />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium">{label}</span>
                    {action === "status_changed" && meta.to_status && (
                      <Badge variant="outline" className="text-xs">
                        {statusLabels[meta.from_status] || meta.from_status} → {statusLabels[meta.to_status] || meta.to_status}
                      </Badge>
                    )}
                    {action === "document_uploaded" && meta.file_name && (
                      <Badge variant="outline" className="text-xs">
                        {meta.file_name}
                      </Badge>
                    )}
                    {action === "signed" && meta.signer_name && (
                      <Badge variant="outline" className="text-xs">
                        {meta.signer_name}
                      </Badge>
                    )}
                  </div>

                  <p className="text-xs text-muted-foreground mt-0.5">
                    {format(new Date(log.created_at), "dd MMM yyyy 'alle' HH:mm", { locale: it })}
                    {log.actor_email && (
                      <span className="ml-2">— {log.actor_email}</span>
                    )}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </ScrollArea>
    </div>
  );
}
