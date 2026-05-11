import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { 
  Loader2, 
  Save, 
  RefreshCw, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  Wifi,
  Eye,
  EyeOff,
  AlertTriangle,
  Printer,
} from "lucide-react";
import { useMPSSettings, useUpdateMPSSettings, useTestMPSConnection, useMPSSyncSchedule } from "@/hooks/useMPSSettings";
import { useTriggerMPSSync, useLastMPSSyncLog } from "@/hooks/useMPSCache";
import { format } from "date-fns";
import { it } from "date-fns/locale";

const SYNC_INTERVALS = [
  { value: "5", label: "5 minuti", warning: true },
  { value: "10", label: "10 minuti", warning: false },
  { value: "15", label: "15 minuti", warning: false },
  { value: "30", label: "30 minuti (consigliato)", warning: false },
  { value: "60", label: "60 minuti", warning: false },
];

export function MPSSettingsTab() {
  const { data: settings, isLoading: isLoadingSettings } = useMPSSettings();
  const { data: schedule } = useMPSSyncSchedule();
  const { data: lastSyncLog, isLoading: isLoadingLog } = useLastMPSSyncLog();
  const updateSettings = useUpdateMPSSettings();
  const testConnection = useTestMPSConnection();
  const triggerSync = useTriggerMPSSync();

  const [formData, setFormData] = useState({
    mps_sync_interval_minutes: "30",
    mps_client_id: "",
    mps_client_secret: "",
    mps_username: "",
    mps_password: "",
    mps_dealer_id: "",
    mps_dealer_code: "",
    mps_enabled: "true",
  });

  const [showSecrets, setShowSecrets] = useState({
    client_secret: false,
    password: false,
  });

  const [connectionStatus, setConnectionStatus] = useState<"idle" | "testing" | "success" | "error">("idle");
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (settings && !initialized) {
      setFormData({
        mps_sync_interval_minutes: settings.mps_sync_interval_minutes || "30",
        mps_client_id: settings.mps_client_id || "",
        mps_client_secret: settings.mps_client_secret || "",
        mps_username: settings.mps_username || "",
        mps_password: settings.mps_password || "",
        mps_dealer_id: settings.mps_dealer_id || "",
        mps_dealer_code: settings.mps_dealer_code || "",
        mps_enabled: settings.mps_enabled || "true",
      });
      setInitialized(true);
    }
  }, [settings, initialized]);

  const handleSaveSettings = async () => {
    await updateSettings.mutateAsync(formData);
  };

  const handleTestConnection = async () => {
    setConnectionStatus("testing");
    setConnectionError(null);

    try {
      await testConnection.mutateAsync({
        client_id: formData.mps_client_id,
        client_secret: formData.mps_client_secret,
        username: formData.mps_username,
        password: formData.mps_password,
        dealer_id: formData.mps_dealer_id,
        dealer_code: formData.mps_dealer_code,
      });
      setConnectionStatus("success");
    } catch (error) {
      setConnectionStatus("error");
      setConnectionError(error instanceof Error ? error.message : "Errore sconosciuto");
    }
  };

  const handleTriggerSync = () => {
    triggerSync.mutate();
  };

  const handleToggleEnabled = (enabled: boolean) => {
    setFormData(prev => ({ ...prev, mps_enabled: enabled ? "true" : "false" }));
  };

  const handleIntervalChange = (value: string) => {
    setFormData(prev => ({ ...prev, mps_sync_interval_minutes: value }));
  };

  if (isLoadingSettings) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const isEnabled = formData.mps_enabled === "true";
  const selectedInterval = SYNC_INTERVALS.find(i => i.value === formData.mps_sync_interval_minutes);

  return (
    <div className="space-y-6">
      {/* Stato Sincronizzazione */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <RefreshCw className="w-5 h-5" />
            Stato Sincronizzazione
          </CardTitle>
          <CardDescription>
            Visualizza lo stato della sincronizzazione con MPS Monitor
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoadingLog ? (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" />
              Caricamento...
            </div>
          ) : lastSyncLog ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm">Ultima sincronizzazione:</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">
                    {format(new Date(lastSyncLog.started_at), "dd/MM/yyyy HH:mm", { locale: it })}
                  </span>
                  <Badge variant={lastSyncLog.status === "completed" ? "default" : lastSyncLog.status === "completed_with_errors" ? "secondary" : "destructive"}>
                    {lastSyncLog.status === "completed" ? "Completato" : lastSyncLog.status === "completed_with_errors" ? "Con errori" : lastSyncLog.status}
                  </Badge>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 p-3 bg-muted/50 rounded-lg">
                <div className="text-center">
                  <div className="text-2xl font-bold">{lastSyncLog.devices_synced || 0}</div>
                  <div className="text-xs text-muted-foreground">Dispositivi</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold">{lastSyncLog.readings_created || 0}</div>
                  <div className="text-xs text-muted-foreground">Letture</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-destructive">{lastSyncLog.errors_count || 0}</div>
                  <div className="text-xs text-muted-foreground">Errori</div>
                </div>
              </div>

              {schedule?.next_sync_at && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Prossima sincronizzazione:</span>
                  <span className="font-medium">
                    {format(new Date(schedule.next_sync_at), "dd/MM/yyyy HH:mm", { locale: it })}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Nessuna sincronizzazione effettuata</p>
          )}

          <Button 
            onClick={handleTriggerSync} 
            disabled={triggerSync.isPending}
            className="w-full"
          >
            {triggerSync.isPending ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Sincronizzazione in corso...
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4 mr-2" />
                Sincronizza Ora
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Intervallo di Sync */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="w-5 h-5" />
            Intervallo Sincronizzazione
          </CardTitle>
          <CardDescription>
            Configura ogni quanto sincronizzare i dati con MPS Monitor
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <Label htmlFor="sync-enabled">Sincronizzazione automatica</Label>
            <Switch
              id="sync-enabled"
              checked={isEnabled}
              onCheckedChange={handleToggleEnabled}
            />
          </div>

          <div>
            <Label>Intervallo</Label>
            <Select 
              value={formData.mps_sync_interval_minutes} 
              onValueChange={handleIntervalChange}
              disabled={!isEnabled}
            >
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SYNC_INTERVALS.map((interval) => (
                  <SelectItem key={interval.value} value={interval.value}>
                    {interval.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedInterval?.warning && (
            <div className="flex items-start gap-2 p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-lg">
              <AlertTriangle className="w-4 h-4 text-yellow-600 mt-0.5 shrink-0" />
              <p className="text-sm text-yellow-700 dark:text-yellow-400">
                Intervalli inferiori a 10 minuti aumentano significativamente il carico sulle API MPS Monitor e potrebbero essere limitati.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Credenziali API */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wifi className="w-5 h-5" />
            Credenziali API MPS Monitor
          </CardTitle>
          <CardDescription>
            Inserisci le credenziali fornite da MPS Monitor per l'accesso alle API
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label>Client ID</Label>
              <Input
                value={formData.mps_client_id}
                onChange={(e) => setFormData(prev => ({ ...prev, mps_client_id: e.target.value }))}
                placeholder="Inserisci Client ID"
                className="mt-1"
              />
            </div>
            <div>
              <Label>Client Secret</Label>
              <div className="relative mt-1">
                <Input
                  type={showSecrets.client_secret ? "text" : "password"}
                  value={formData.mps_client_secret}
                  onChange={(e) => setFormData(prev => ({ ...prev, mps_client_secret: e.target.value }))}
                  placeholder="Inserisci Client Secret"
                  className="pr-10"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3"
                  onClick={() => setShowSecrets(prev => ({ ...prev, client_secret: !prev.client_secret }))}
                >
                  {showSecrets.client_secret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </Button>
              </div>
            </div>
          </div>

          <Separator />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label>Username</Label>
              <Input
                value={formData.mps_username}
                onChange={(e) => setFormData(prev => ({ ...prev, mps_username: e.target.value }))}
                placeholder="Inserisci Username"
                className="mt-1"
              />
            </div>
            <div>
              <Label>Password</Label>
              <div className="relative mt-1">
                <Input
                  type={showSecrets.password ? "text" : "password"}
                  value={formData.mps_password}
                  onChange={(e) => setFormData(prev => ({ ...prev, mps_password: e.target.value }))}
                  placeholder="Inserisci Password"
                  className="pr-10"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3"
                  onClick={() => setShowSecrets(prev => ({ ...prev, password: !prev.password }))}
                >
                  {showSecrets.password ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </Button>
              </div>
            </div>
          </div>

          <Separator />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label>Dealer ID</Label>
              <Input
                value={formData.mps_dealer_id}
                onChange={(e) => setFormData(prev => ({ ...prev, mps_dealer_id: e.target.value }))}
                placeholder="Inserisci Dealer ID"
                className="mt-1"
              />
            </div>
            <div>
              <Label>Dealer Code</Label>
              <Input
                value={formData.mps_dealer_code}
                onChange={(e) => setFormData(prev => ({ ...prev, mps_dealer_code: e.target.value }))}
                placeholder="Inserisci Dealer Code"
                className="mt-1"
              />
            </div>
          </div>

          {/* Connection Status */}
          {connectionStatus !== "idle" && (
            <div className={`flex items-center gap-2 p-3 rounded-lg ${
              connectionStatus === "success" ? "bg-green-500/10 border border-green-500/20" :
              connectionStatus === "error" ? "bg-red-500/10 border border-red-500/20" :
              "bg-muted"
            }`}>
              {connectionStatus === "testing" && (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="text-sm">Test connessione in corso...</span>
                </>
              )}
              {connectionStatus === "success" && (
                <>
                  <CheckCircle2 className="w-4 h-4 text-green-600" />
                  <span className="text-sm text-green-700 dark:text-green-400">Connessione riuscita!</span>
                </>
              )}
              {connectionStatus === "error" && (
                <>
                  <XCircle className="w-4 h-4 text-red-600" />
                  <span className="text-sm text-red-700 dark:text-red-400">
                    {connectionError || "Connessione fallita"}
                  </span>
                </>
              )}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <Button
              variant="outline"
              onClick={handleTestConnection}
              disabled={testConnection.isPending || !formData.mps_client_id}
            >
              {testConnection.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Test in corso...
                </>
              ) : (
                <>
                  <Wifi className="w-4 h-4 mr-2" />
                  Test Connessione
                </>
              )}
            </Button>
            <Button
              onClick={handleSaveSettings}
              disabled={updateSettings.isPending}
            >
              {updateSettings.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Salvataggio...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 mr-2" />
                  Salva Impostazioni
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Info Card */}
      <Card className="bg-muted/50">
        <CardContent className="pt-6">
          <div className="flex items-start gap-3">
            <Printer className="w-5 h-5 text-primary mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-medium">Informazioni MPS Monitor</p>
              <p className="text-sm text-muted-foreground">
                MPS Monitor sincronizza automaticamente i contatori, i livelli consumabili e gli alert 
                delle stampanti collegate. Le credenziali possono essere ottenute dal portale MPS Monitor 
                o contattando il supporto tecnico.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
