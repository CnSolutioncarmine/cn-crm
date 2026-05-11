import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  RefreshCw,
  Power,
  Settings,
  FileText,
  AlertTriangle,
  CheckCircle,
  ShoppingCart,
  Wrench,
  Send,
  History,
  Info,
} from "lucide-react";
import { FleetDevice } from "@/hooks/useMPSFleetStats";
import { toast } from "sonner";
import { format } from "date-fns";
import { it } from "date-fns/locale";

interface DeviceRemoteActionsProps {
  device: FleetDevice;
  onCreateTicket?: () => void;
  onCreateOrder?: () => void;
}

interface ActionLog {
  id: string;
  action: string;
  status: "success" | "pending" | "failed";
  timestamp: Date;
  message: string;
}

export function DeviceRemoteActions({ 
  device, 
  onCreateTicket,
  onCreateOrder 
}: DeviceRemoteActionsProps) {
  const [confirmDialog, setConfirmDialog] = useState<string | null>(null);
  const [isExecuting, setIsExecuting] = useState(false);
  const [notes, setNotes] = useState("");
  const [actionLogs, setActionLogs] = useState<ActionLog[]>([
    {
      id: "1",
      action: "Aggiornamento contatori",
      status: "success",
      timestamp: new Date(Date.now() - 3600000),
      message: "Contatori aggiornati correttamente",
    },
    {
      id: "2",
      action: "Richiesta stato toner",
      status: "success",
      timestamp: new Date(Date.now() - 7200000),
      message: "Livelli toner recuperati",
    },
  ]);

  const actions = [
    {
      id: "refresh",
      label: "Aggiorna Dati",
      description: "Richiedi aggiornamento contatori e stato dispositivo",
      icon: RefreshCw,
      variant: "outline" as const,
      requireConfirm: false,
    },
    {
      id: "reset",
      label: "Reset Connessione",
      description: "Riavvia la connessione al dispositivo",
      icon: Power,
      variant: "outline" as const,
      requireConfirm: true,
    },
    {
      id: "config",
      label: "Configura Device",
      description: "Apri configurazione remota dispositivo",
      icon: Settings,
      variant: "outline" as const,
      requireConfirm: false,
      disabled: true,
    },
    {
      id: "report",
      label: "Genera Report",
      description: "Genera report stato dispositivo",
      icon: FileText,
      variant: "outline" as const,
      requireConfirm: false,
    },
    {
      id: "ticket",
      label: "Crea Ticket",
      description: "Apri ticket di assistenza per questo dispositivo",
      icon: Wrench,
      variant: "default" as const,
      requireConfirm: false,
    },
    {
      id: "order",
      label: "Ordina Toner",
      description: "Crea ordine materiali di consumo",
      icon: ShoppingCart,
      variant: "default" as const,
      requireConfirm: false,
    },
  ];

  const executeAction = async (actionId: string) => {
    setIsExecuting(true);
    setConfirmDialog(null);
    
    const action = actions.find(a => a.id === actionId);
    if (!action) return;
    
    // Simulate action execution
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    const newLog: ActionLog = {
      id: Date.now().toString(),
      action: action.label,
      status: "success",
      timestamp: new Date(),
      message: `${action.label} eseguito con successo`,
    };
    
    setActionLogs(prev => [newLog, ...prev.slice(0, 9)]);
    toast.success(`${action.label} completato`);
    setIsExecuting(false);
    setNotes("");
  };

  const handleAction = (actionId: string) => {
    const action = actions.find(a => a.id === actionId);
    if (!action) return;
    
    if (actionId === "ticket" && onCreateTicket) {
      onCreateTicket();
      return;
    }
    
    if (actionId === "order" && onCreateOrder) {
      onCreateOrder();
      return;
    }
    
    if (action.requireConfirm) {
      setConfirmDialog(actionId);
    } else {
      executeAction(actionId);
    }
  };

  const getStatusIcon = (status: ActionLog["status"]) => {
    switch (status) {
      case "success":
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case "pending":
        return <RefreshCw className="h-4 w-4 text-amber-500 animate-spin" />;
      case "failed":
        return <AlertTriangle className="h-4 w-4 text-destructive" />;
    }
  };

  return (
    <div className="space-y-4">
      {/* Info Banner */}
      <Alert>
        <Info className="h-4 w-4" />
        <AlertDescription>
          Le azioni remote vengono eseguite tramite l'agent MPS Monitor installato sulla rete del cliente.
          {device.is_offline && (
            <span className="block mt-1 text-destructive font-medium">
              ⚠️ Dispositivo offline - alcune azioni potrebbero non essere disponibili
            </span>
          )}
        </AlertDescription>
      </Alert>

      {/* Actions Grid */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Azioni Disponibili</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-2">
            {actions.map((action) => (
              <Button
                key={action.id}
                variant={action.variant}
                className="h-auto flex-col items-start p-3 text-left"
                disabled={action.disabled || isExecuting || (device.is_offline && action.id !== "ticket" && action.id !== "order")}
                onClick={() => handleAction(action.id)}
              >
                <div className="flex items-center gap-2 mb-1">
                  <action.icon className="h-4 w-4" />
                  <span className="font-medium text-sm">{action.label}</span>
                </div>
                <span className="text-xs text-muted-foreground font-normal line-clamp-1">
                  {action.description}
                </span>
                {action.disabled && (
                  <Badge variant="secondary" className="mt-1 text-xs">
                    Coming soon
                  </Badge>
                )}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Action History */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <History className="h-4 w-4" />
            Cronologia Azioni
          </CardTitle>
        </CardHeader>
        <CardContent>
          {actionLogs.length > 0 ? (
            <div className="space-y-2 max-h-[150px] overflow-y-auto">
              {actionLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-start gap-2 p-2 rounded-lg bg-muted/50 text-sm"
                >
                  {getStatusIcon(log.status)}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <p className="font-medium">{log.action}</p>
                      <span className="text-xs text-muted-foreground">
                        {format(log.timestamp, "HH:mm", { locale: it })}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground truncate">
                      {log.message}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">
              Nessuna azione recente
            </p>
          )}
        </CardContent>
      </Card>

      {/* Confirm Dialog */}
      <Dialog open={confirmDialog !== null} onOpenChange={() => setConfirmDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Conferma Azione</DialogTitle>
            <DialogDescription>
              Sei sicuro di voler eseguire questa azione sul dispositivo{" "}
              <strong>{device.serial_number}</strong>?
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="notes">Note (opzionale)</Label>
              <Textarea
                id="notes"
                placeholder="Aggiungi note sull'azione..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDialog(null)}>
              Annulla
            </Button>
            <Button 
              onClick={() => confirmDialog && executeAction(confirmDialog)}
              disabled={isExecuting}
            >
              {isExecuting ? (
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Send className="h-4 w-4 mr-2" />
              )}
              Conferma
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
