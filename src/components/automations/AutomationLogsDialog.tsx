import { useAutomationLogs } from "@/hooks/usePipelineAutomations";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { CheckCircle2, XCircle, Clock, Mail, CheckSquare, Bell, RefreshCw, Webhook } from "lucide-react";

interface AutomationLogsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  automationId: string | null;
}

const actionTypeIcons: Record<string, React.ReactNode> = {
  send_email: <Mail className="h-4 w-4" />,
  create_task: <CheckSquare className="h-4 w-4" />,
  notify_user: <Bell className="h-4 w-4" />,
  update_field: <RefreshCw className="h-4 w-4" />,
  webhook: <Webhook className="h-4 w-4" />,
};

const statusConfig: Record<string, { icon: React.ReactNode; variant: "default" | "destructive" | "secondary" }> = {
  success: { icon: <CheckCircle2 className="h-4 w-4" />, variant: "default" },
  failed: { icon: <XCircle className="h-4 w-4" />, variant: "destructive" },
  pending: { icon: <Clock className="h-4 w-4" />, variant: "secondary" },
};

export function AutomationLogsDialog({
  open,
  onOpenChange,
  automationId,
}: AutomationLogsDialogProps) {
  const { data: logs, isLoading } = useAutomationLogs(automationId || undefined);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle>Storico Esecuzioni</DialogTitle>
          <DialogDescription>
            Log delle automazioni eseguite
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[60vh]">
          {isLoading ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-16" />
              ))}
            </div>
          ) : logs?.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <Clock className="h-12 w-12 mb-4" />
              <p>Nessuna esecuzione registrata</p>
            </div>
          ) : (
            <div className="space-y-2">
              {logs?.map((log) => {
                const status = statusConfig[log.status] || statusConfig.pending;
                
                return (
                  <div
                    key={log.id}
                    className="flex items-start gap-3 p-3 border rounded-lg"
                  >
                    <div className="flex-shrink-0 mt-0.5">
                      {actionTypeIcons[log.action_type] || <RefreshCw className="h-4 w-4" />}
                    </div>
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-sm">
                          {log.pipeline_automations?.name || "Automazione"}
                        </span>
                        <Badge variant={status.variant} className="gap-1">
                          {status.icon}
                          {log.status}
                        </Badge>
                      </div>
                      
                      <p className="text-sm text-muted-foreground mt-1">
                        Opportunità: {log.sales_opportunities?.name || "N/D"}
                      </p>
                      
                      {log.result && (
                        <div className="mt-2 text-xs bg-muted p-2 rounded font-mono overflow-x-auto">
                          {JSON.stringify(log.result, null, 2)}
                        </div>
                      )}
                    </div>
                    
                    <div className="flex-shrink-0 text-xs text-muted-foreground">
                      {format(new Date(log.executed_at), "dd MMM HH:mm", { locale: it })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
