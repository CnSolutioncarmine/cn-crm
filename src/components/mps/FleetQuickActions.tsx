import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Zap, 
  ShoppingCart, 
  Bell, 
  FileText, 
  RefreshCw, 
  Settings,
  Printer,
  AlertTriangle,
  Download,
  Mail,
  Calendar,
  Wrench,
  ArrowRight
} from "lucide-react";
import { FleetDevice, FleetStats } from "@/hooks/useMPSFleetStats";
import { toast } from "sonner";

interface FleetQuickActionsProps {
  devices: FleetDevice[];
  stats: FleetStats;
  onCreateOrder?: () => void;
  onConfigureAlerts?: () => void;
  onExport?: () => void;
  onRefresh?: () => void;
}

interface QuickAction {
  id: string;
  title: string;
  description: string;
  icon: React.ElementType;
  color: string;
  badge?: string;
  badgeVariant?: "default" | "destructive" | "secondary" | "outline";
  onClick?: () => void;
}

export function FleetQuickActions({ 
  devices, 
  stats, 
  onCreateOrder,
  onConfigureAlerts,
  onExport,
  onRefresh
}: FleetQuickActionsProps) {
  const [isProcessing, setIsProcessing] = useState<string | null>(null);

  const criticalDevices = devices.filter(d => {
    const minToner = Math.min(
      d.toner_black ?? 100,
      d.toner_cyan ?? 100,
      d.toner_magenta ?? 100,
      d.toner_yellow ?? 100
    );
    return minToner < 10;
  });

  const offlineDevices = devices.filter(d => d.is_offline);

  const handleAction = async (actionId: string, action?: () => void) => {
    setIsProcessing(actionId);
    try {
      await new Promise(resolve => setTimeout(resolve, 500));
      if (action) {
        action();
      } else {
        toast.success("Azione completata");
      }
    } finally {
      setIsProcessing(null);
    }
  };

  const quickActions: QuickAction[] = [
    {
      id: "order-critical",
      title: "Ordina Toner Critici",
      description: `${criticalDevices.length} dispositivi necessitano toner`,
      icon: ShoppingCart,
      color: "text-red-500",
      badge: criticalDevices.length > 0 ? `${criticalDevices.length}` : undefined,
      badgeVariant: "destructive",
      onClick: onCreateOrder,
    },
    {
      id: "check-offline",
      title: "Verifica Offline",
      description: `${offlineDevices.length} dispositivi non raggiungibili`,
      icon: AlertTriangle,
      color: "text-yellow-500",
      badge: offlineDevices.length > 0 ? `${offlineDevices.length}` : undefined,
      badgeVariant: offlineDevices.length > 0 ? "destructive" : "secondary",
    },
    {
      id: "export-report",
      title: "Esporta Report",
      description: "Genera report stato flotta",
      icon: FileText,
      color: "text-blue-500",
      onClick: onExport,
    },
    {
      id: "schedule-maintenance",
      title: "Pianifica Manutenzione",
      description: "Programma interventi preventivi",
      icon: Calendar,
      color: "text-purple-500",
    },
    {
      id: "send-alerts",
      title: "Invia Notifiche",
      description: "Notifica clienti stato dispositivi",
      icon: Mail,
      color: "text-green-500",
    },
    {
      id: "refresh-all",
      title: "Aggiorna Tutto",
      description: "Sincronizza dati da tutti i dispositivi",
      icon: RefreshCw,
      color: "text-cyan-500",
      onClick: onRefresh,
    },
  ];

  const suggestedActions = [
    {
      id: "sug-1",
      title: "Ordina automaticamente toner per dispositivi critici",
      devices: criticalDevices.length,
      priority: "alta",
      icon: ShoppingCart,
    },
    {
      id: "sug-2",
      title: "Verifica connettività dispositivi offline",
      devices: offlineDevices.length,
      priority: "media",
      icon: Wrench,
    },
    {
      id: "sug-3",
      title: "Pianifica manutenzione preventiva Q2",
      devices: Math.floor(devices.length * 0.1),
      priority: "bassa",
      icon: Calendar,
    },
  ].filter(a => a.devices > 0);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Quick Actions Grid */}
      <Card className="border-border/50 bg-card/50 backdrop-blur">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-primary" />
            Azioni Rapide
          </CardTitle>
          <CardDescription>
            Operazioni frequenti per la gestione fleet
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2">
            {quickActions.map((action) => {
              const Icon = action.icon;
              const isLoading = isProcessing === action.id;
              
              return (
                <Button
                  key={action.id}
                  variant="outline"
                  className="h-auto p-4 flex flex-col items-start gap-2 hover:border-primary/50 transition-all"
                  onClick={() => handleAction(action.id, action.onClick)}
                  disabled={isLoading}
                >
                  <div className="flex items-center justify-between w-full">
                    <div className="flex items-center gap-2">
                      {isLoading ? (
                        <RefreshCw className={`h-5 w-5 ${action.color} animate-spin`} />
                      ) : (
                        <Icon className={`h-5 w-5 ${action.color}`} />
                      )}
                      <span className="font-medium text-sm">{action.title}</span>
                    </div>
                    {action.badge && (
                      <Badge variant={action.badgeVariant} className="text-xs">
                        {action.badge}
                      </Badge>
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground text-left">
                    {action.description}
                  </span>
                </Button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Suggested Actions */}
      <Card className="border-border/50 bg-card/50 backdrop-blur">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-primary" />
            Azioni Suggerite
          </CardTitle>
          <CardDescription>
            Raccomandazioni basate sullo stato attuale
          </CardDescription>
        </CardHeader>
        <CardContent>
          {suggestedActions.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Printer className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p className="text-sm">Nessuna azione suggerita</p>
              <p className="text-xs mt-1">La flotta è in ottimo stato!</p>
            </div>
          ) : (
            <div className="space-y-3">
              {suggestedActions.map((action) => {
                const Icon = action.icon;
                return (
                  <div
                    key={action.id}
                    className="flex items-center justify-between p-4 rounded-lg border border-border/50 bg-muted/20 hover:bg-muted/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${
                        action.priority === "alta" ? "bg-red-500/20" :
                        action.priority === "media" ? "bg-yellow-500/20" :
                        "bg-blue-500/20"
                      }`}>
                        <Icon className={`h-4 w-4 ${
                          action.priority === "alta" ? "text-red-500" :
                          action.priority === "media" ? "text-yellow-500" :
                          "text-blue-500"
                        }`} />
                      </div>
                      <div>
                        <p className="text-sm font-medium">{action.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {action.devices} dispositivi interessati
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className={`text-xs ${
                        action.priority === "alta" ? "border-red-500/50 text-red-400" :
                        action.priority === "media" ? "border-yellow-500/50 text-yellow-400" :
                        "border-blue-500/50 text-blue-400"
                      }`}>
                        {action.priority}
                      </Badge>
                      <ArrowRight className="h-4 w-4 text-muted-foreground" />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
