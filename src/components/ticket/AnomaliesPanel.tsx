import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertTriangle,
  TrendingUp,
  Activity,
  Wrench,
  Check,
  Ticket,
  Eye,
  ChevronRight,
} from "lucide-react";
import {
  useAnomalies,
  useAcknowledgeAnomaly,
  useCreateTicketFromAnomaly,
  Anomaly,
} from "@/hooks/useAnomalies";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";

const anomalyTypeConfig: Record<string, { label: string; icon: React.ElementType; color: string }> = {
  counter_spike: { label: "Picco Contatore", icon: TrendingUp, color: "text-orange-500" },
  usage_pattern: { label: "Pattern Anomalo", icon: Activity, color: "text-blue-500" },
  consumable_threshold: { label: "Soglia Consumabili", icon: Wrench, color: "text-yellow-500" },
  fault_pattern: { label: "Pattern Guasto", icon: AlertTriangle, color: "text-red-500" },
};

const severityConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" }> = {
  info: { label: "Info", variant: "secondary" },
  warning: { label: "Attenzione", variant: "default" },
  critical: { label: "Critico", variant: "destructive" },
};

interface AnomaliesPanelProps {
  machineId?: string;
  compact?: boolean;
}

export function AnomaliesPanel({ machineId, compact = false }: AnomaliesPanelProps) {
  const [selectedAnomaly, setSelectedAnomaly] = useState<Anomaly | null>(null);
  const { data: anomalies, isLoading } = useAnomalies({ machineId, unacknowledgedOnly: !compact });
  const acknowledgeAnomaly = useAcknowledgeAnomaly();
  const createTicket = useCreateTicketFromAnomaly();

  const handleAcknowledge = (anomaly: Anomaly) => {
    acknowledgeAnomaly.mutate(anomaly.id);
    setSelectedAnomaly(null);
  };

  const handleCreateTicket = (anomaly: Anomaly) => {
    createTicket.mutate(anomaly);
    setSelectedAnomaly(null);
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5" />
            Anomalie Rilevate
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-16" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const displayAnomalies = compact ? (anomalies || []).slice(0, 5) : anomalies || [];

  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-orange-500" />
              Anomalie Rilevate
            </div>
            {!compact && anomalies && anomalies.length > 0 && (
              <Badge variant="outline">{anomalies.length}</Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {displayAnomalies.length === 0 ? (
            <div className="text-center py-6 text-muted-foreground">
              <Activity className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p>Nessuna anomalia rilevata</p>
            </div>
          ) : (
            <ScrollArea className={compact ? "h-auto" : "h-[400px]"}>
              <div className="space-y-2">
                {displayAnomalies.map((anomaly) => {
                  const typeConfig = anomalyTypeConfig[anomaly.anomaly_type] || {
                    label: anomaly.anomaly_type,
                    icon: AlertTriangle,
                    color: "text-gray-500",
                  };
                  const severity = severityConfig[anomaly.severity];
                  const Icon = typeConfig.icon;

                  return (
                    <div
                      key={anomaly.id}
                      className={cn(
                        "flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-colors",
                        anomaly.severity === "critical"
                          ? "bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-800 hover:bg-red-100 dark:hover:bg-red-950/30"
                          : anomaly.severity === "warning"
                          ? "bg-yellow-50 dark:bg-yellow-950/20 border-yellow-200 dark:border-yellow-800 hover:bg-yellow-100 dark:hover:bg-yellow-950/30"
                          : "bg-card hover:bg-accent/50"
                      )}
                      onClick={() => setSelectedAnomaly(anomaly)}
                    >
                      <div className="flex items-center gap-3">
                        <div className={cn("p-2 rounded-lg bg-background", typeConfig.color)}>
                          <Icon className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-sm">{typeConfig.label}</span>
                            <Badge variant={severity.variant} className="text-xs">
                              {severity.label}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {anomaly.machine?.brand} {anomaly.machine?.model} •{" "}
                            {formatDistanceToNow(new Date(anomaly.detected_at), {
                              addSuffix: true,
                              locale: it,
                            })}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {anomaly.ticket_created && (
                          <Badge variant="outline" className="text-xs">
                            <Ticket className="h-3 w-3 mr-1" />
                            Ticket
                          </Badge>
                        )}
                        {anomaly.acknowledged && (
                          <Check className="h-4 w-4 text-green-500" />
                        )}
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      {/* Detail Dialog */}
      <Dialog open={!!selectedAnomaly} onOpenChange={() => setSelectedAnomaly(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {selectedAnomaly && (
                <>
                  {(() => {
                    const config = anomalyTypeConfig[selectedAnomaly.anomaly_type];
                    const Icon = config?.icon || AlertTriangle;
                    return <Icon className={cn("h-5 w-5", config?.color)} />;
                  })()}
                  {anomalyTypeConfig[selectedAnomaly.anomaly_type]?.label || "Anomalia"}
                </>
              )}
            </DialogTitle>
            <DialogDescription>
              {selectedAnomaly?.machine?.brand} {selectedAnomaly?.machine?.model} -{" "}
              {selectedAnomaly?.machine?.serial_number}
            </DialogDescription>
          </DialogHeader>

          {selectedAnomaly && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Badge variant={severityConfig[selectedAnomaly.severity]?.variant}>
                  {severityConfig[selectedAnomaly.severity]?.label}
                </Badge>
                <span className="text-sm text-muted-foreground">
                  {formatDistanceToNow(new Date(selectedAnomaly.detected_at), {
                    addSuffix: true,
                    locale: it,
                  })}
                </span>
              </div>

              {selectedAnomaly.machine?.client && (
                <div>
                  <p className="text-sm text-muted-foreground">Cliente</p>
                  <p className="font-medium">{selectedAnomaly.machine.client.company_name}</p>
                </div>
              )}

              {selectedAnomaly.details && (
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Dettagli</p>
                  <div className="bg-muted rounded-lg p-3 text-sm">
                    {Object.entries(selectedAnomaly.details).map(([key, value]) => (
                      <div key={key} className="flex justify-between">
                        <span className="text-muted-foreground">{key}:</span>
                        <span className="font-medium">{String(value)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedAnomaly.ticket_created && (
                <div className="flex items-center gap-2 text-green-600 dark:text-green-400">
                  <Check className="h-4 w-4" />
                  <span className="text-sm">Ticket già creato</span>
                </div>
              )}
            </div>
          )}

          <DialogFooter className="gap-2">
            {selectedAnomaly && !selectedAnomaly.acknowledged && (
              <Button
                variant="outline"
                onClick={() => handleAcknowledge(selectedAnomaly)}
                disabled={acknowledgeAnomaly.isPending}
              >
                <Check className="h-4 w-4 mr-2" />
                Conferma
              </Button>
            )}
            {selectedAnomaly && !selectedAnomaly.ticket_created && (
              <Button
                onClick={() => handleCreateTicket(selectedAnomaly)}
                disabled={createTicket.isPending}
              >
                <Ticket className="h-4 w-4 mr-2" />
                Crea Ticket
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
