import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { 
  Settings, 
  Bell, 
  Mail, 
  Ticket, 
  ShoppingCart,
  AlertTriangle,
  AlertCircle,
  Info,
  WifiOff,
  XCircle,
  Wrench,
  TrendingUp,
  Save,
  Loader2
} from "lucide-react";
import {
  useMPSAlertConfigs,
  useUpdateMPSAlertConfig,
  ALERT_TYPES,
  type MPSAlertConfig,
} from "@/hooks/useMPSAlerts";

interface AlertConfigPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const alertTypeIcons: Record<string, React.ReactNode> = {
  device_offline: <WifiOff className="h-4 w-4" />,
  toner_critical: <AlertTriangle className="h-4 w-4" />,
  toner_low: <AlertCircle className="h-4 w-4" />,
  error: <XCircle className="h-4 w-4" />,
  counter_anomaly: <TrendingUp className="h-4 w-4" />,
  maintenance_due: <Wrench className="h-4 w-4" />,
};

const severityColors: Record<string, string> = {
  critical: "bg-destructive text-destructive-foreground",
  warning: "bg-amber-500 text-white",
  info: "bg-blue-500 text-white",
};

function ConfigCard({ config }: { config: MPSAlertConfig }) {
  const updateConfig = useUpdateMPSAlertConfig();
  const [localConfig, setLocalConfig] = useState(config);
  const [hasChanges, setHasChanges] = useState(false);

  const handleChange = (field: keyof MPSAlertConfig, value: unknown) => {
    setLocalConfig((prev) => ({ ...prev, [field]: value }));
    setHasChanges(true);
  };

  const handleSave = () => {
    updateConfig.mutate(
      { configId: config.id, updates: localConfig },
      { onSuccess: () => setHasChanges(false) }
    );
  };

  const alertType = ALERT_TYPES.find((t) => t.value === config.alert_type);

  return (
    <Card className={!localConfig.enabled ? "opacity-60" : ""}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-muted">
              {alertTypeIcons[config.alert_type]}
            </div>
            <div>
              <CardTitle className="text-sm font-medium">
                {alertType?.label || config.alert_type}
              </CardTitle>
              <CardDescription className="text-xs">
                Configura le soglie e le notifiche
              </CardDescription>
            </div>
          </div>
          <Switch
            checked={localConfig.enabled ?? true}
            onCheckedChange={(checked) => handleChange("enabled", checked)}
          />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          {/* Threshold */}
          {config.alert_type !== "error" && (
            <div className="space-y-2">
              <Label className="text-xs">
                {config.alert_type === "device_offline" ? "Ore offline" : "Soglia %"}
              </Label>
              <Input
                type="number"
                value={localConfig.threshold ?? ""}
                onChange={(e) => handleChange("threshold", parseInt(e.target.value) || null)}
                className="h-8"
              />
            </div>
          )}
          
          {/* Severity */}
          <div className="space-y-2">
            <Label className="text-xs">Severità</Label>
            <Select
              value={localConfig.severity}
              onValueChange={(value) => handleChange("severity", value)}
            >
              <SelectTrigger className="h-8">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="critical">Critico</SelectItem>
                <SelectItem value="warning">Avviso</SelectItem>
                <SelectItem value="info">Info</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Notification Options */}
        <div className="space-y-3">
          <Label className="text-xs text-muted-foreground">Azioni automatiche</Label>
          
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm">Notifica in-app</span>
            </div>
            <Switch
              checked={localConfig.notify_app ?? true}
              onCheckedChange={(checked) => handleChange("notify_app", checked)}
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm">Notifica email</span>
            </div>
            <Switch
              checked={localConfig.notify_email ?? false}
              onCheckedChange={(checked) => handleChange("notify_email", checked)}
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Ticket className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm">Crea ticket</span>
            </div>
            <Switch
              checked={localConfig.auto_create_ticket ?? false}
              onCheckedChange={(checked) => handleChange("auto_create_ticket", checked)}
            />
          </div>

          {(config.alert_type === "toner_critical" || config.alert_type === "toner_low") && (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingCart className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">Crea ordine toner</span>
              </div>
              <Switch
                checked={localConfig.auto_create_order ?? false}
                onCheckedChange={(checked) => handleChange("auto_create_order", checked)}
              />
            </div>
          )}
        </div>

        {/* Save Button */}
        {hasChanges && (
          <Button
            size="sm"
            onClick={handleSave}
            disabled={updateConfig.isPending}
            className="w-full"
          >
            {updateConfig.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Save className="h-4 w-4 mr-2" />
            )}
            Salva modifiche
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

export function AlertConfigPanel({ open, onOpenChange }: AlertConfigPanelProps) {
  const { data: configs, isLoading } = useMPSAlertConfigs();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Configurazione Alert
          </DialogTitle>
          <DialogDescription>
            Configura le soglie, le notifiche e le azioni automatiche per gli alert del sistema MPS
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
            {configs?.map((config) => (
              <ConfigCard key={config.id} config={config} />
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
