import { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Loader2, Save, Server, RefreshCw, CheckCircle2, XCircle, Clock, Plug, Image } from "lucide-react";
import { 
  useSupplierFtpConfig, 
  useCreateFtpConfig, 
  useUpdateFtpConfig,
  useFtpSyncLogs 
} from "@/hooks/useSupplierFtpConfig";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { toast } from "sonner";

export function EcommerceFtpSettings() {
  const { data: config, isLoading, refetch } = useSupplierFtpConfig();
  const { data: logs = [], refetch: refetchLogs } = useFtpSyncLogs();
  const createConfig = useCreateFtpConfig();
  const updateConfig = useUpdateFtpConfig();
  const { currentCompany } = useCompanyContext();
  
  const [supplierName, setSupplierName] = useState("PBS Holding / Desktoo");
  const [ftpHost, setFtpHost] = useState("ftp.pbs-holding.com");
  const [ftpPort, setFtpPort] = useState("21");
  const [ftpUser, setFtpUser] = useState("");
  const [stockSyncMinutes, setStockSyncMinutes] = useState("30");
  const [applyDefaultMarkup, setApplyDefaultMarkup] = useState(true);
  const [isActive, setIsActive] = useState(true);
  const [isTesting, setIsTesting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  
  // Asset sync settings
  const [assetsSyncEnabled, setAssetsSyncEnabled] = useState(true);
  const [assetsSyncDays, setAssetsSyncDays] = useState("30");
  const [assetsSyncOnNewProducts, setAssetsSyncOnNewProducts] = useState(true);
  const [isSyncingAssets, setIsSyncingAssets] = useState(false);

  useEffect(() => {
    if (config) {
      setSupplierName(config.supplier_name);
      setFtpHost(config.ftp_host);
      setFtpPort(config.ftp_port.toString());
      setFtpUser(config.ftp_user);
      setStockSyncMinutes(config.stock_sync_minutes.toString());
      setApplyDefaultMarkup(config.apply_default_markup);
      setIsActive(config.is_active);
      // Asset sync settings
      setAssetsSyncEnabled(config.assets_sync_enabled ?? true);
      setAssetsSyncDays((config.assets_sync_days ?? 30).toString());
      setAssetsSyncOnNewProducts(config.assets_sync_on_new_products ?? true);
    }
  }, [config]);

  const handleSave = async () => {
    const configData = {
      supplier_name: supplierName,
      ftp_host: ftpHost,
      ftp_port: parseInt(ftpPort) || 21,
      ftp_user: ftpUser,
      stock_sync_minutes: parseInt(stockSyncMinutes) || 30,
      apply_default_markup: applyDefaultMarkup,
      is_active: isActive,
      // Asset sync settings
      assets_sync_enabled: assetsSyncEnabled,
      assets_sync_days: parseInt(assetsSyncDays) || 30,
      assets_sync_on_new_products: assetsSyncOnNewProducts,
    };

    try {
      if (config) {
        await updateConfig.mutateAsync({ id: config.id, ...configData });
      } else {
        await createConfig.mutateAsync(configData);
      }
      
      // Update cron jobs via edge function
      await supabase.functions.invoke('update-sync-schedule', {
        body: {
          stock_sync_minutes: parseInt(stockSyncMinutes) || 30,
        }
      });
      
      toast.success("Configurazione e schedulazioni aggiornate!");
    } catch (error) {
      console.error('Error updating config:', error);
    }
  };

  const handleTestConnection = async () => {
    if (!config?.id) {
      toast.error("Salva prima la configurazione");
      return;
    }

    setIsTesting(true);
    try {
      const { data, error } = await supabase.functions.invoke('ftp-sync-products', {
        body: { 
          company_id: currentCompany?.id,
          test_connection: true 
        }
      });

      if (error) throw error;

      if (data?.success) {
        toast.success("Connessione FTP riuscita!");
        refetch();
        refetchLogs();
      } else {
        toast.error(data?.results?.[0]?.message || "Test connessione fallito");
      }
    } catch (error) {
      console.error('Test connection error:', error);
      toast.error("Errore durante il test di connessione");
    } finally {
      setIsTesting(false);
    }
  };

  const handleSync = async () => {
    if (!config?.id) {
      toast.error("Salva prima la configurazione");
      return;
    }

    setIsSyncing(true);
    try {
      const { data, error } = await supabase.functions.invoke('ftp-sync-products', {
        body: { company_id: currentCompany?.id }
      });

      if (error) throw error;

      if (data?.success) {
        toast.success("Sincronizzazione avviata!");
        refetch();
        refetchLogs();
      } else {
        toast.error(data?.results?.[0]?.message || "Sincronizzazione fallita");
      }
    } catch (error) {
      console.error('Sync error:', error);
      toast.error("Errore durante la sincronizzazione");
    } finally {
    setIsSyncing(false);
    }
  };

  const handleSyncAssets = async () => {
    if (!config?.id) {
      toast.error("Salva prima la configurazione");
      return;
    }

    setIsSyncingAssets(true);
    try {
      const { data, error } = await supabase.functions.invoke('ftp-sync-assets', {
        body: { company_id: currentCompany?.id }
      });

      if (error) throw error;

      if (data?.success) {
        toast.success(`Sincronizzazione asset completata: ${data.updated} prodotti aggiornati`);
        refetch();
        refetchLogs();
      } else {
        toast.error(data?.error || "Sincronizzazione asset fallita");
      }
    } catch (error) {
      console.error('Asset sync error:', error);
      toast.error("Errore durante la sincronizzazione asset");
    } finally {
      setIsSyncingAssets(false);
    }
  };

  const getStatusBadge = (status: string | null) => {
    switch (status) {
      case "success":
        return <Badge className="bg-green-500 hover:bg-green-600"><CheckCircle2 className="w-3 h-3 mr-1" /> Successo</Badge>;
      case "error":
        return <Badge variant="destructive"><XCircle className="w-3 h-3 mr-1" /> Errore</Badge>;
      case "running":
        return <Badge variant="secondary"><Loader2 className="w-3 h-3 mr-1 animate-spin" /> In corso</Badge>;
      default:
        return <Badge variant="outline">-</Badge>;
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Connection Status */}
      {config && (
        <div className="p-4 border rounded-lg bg-muted/30">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${config.is_active ? "bg-green-100 dark:bg-green-900/30" : "bg-gray-100 dark:bg-gray-800"}`}>
                <Server className={`w-5 h-5 ${config.is_active ? "text-green-600" : "text-gray-500"}`} />
              </div>
              <div>
                <p className="font-medium">{config.supplier_name}</p>
                <p className="text-sm text-muted-foreground">{config.ftp_host}:{config.ftp_port}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm text-muted-foreground">Ultimo sync prodotti</p>
              <p className="font-mono text-sm">
                {config.last_products_sync 
                  ? format(new Date(config.last_products_sync), "dd/MM/yyyy HH:mm", { locale: it })
                  : "Mai"}
              </p>
              {config.last_sync_status && getStatusBadge(config.last_sync_status)}
            </div>
          </div>
        </div>
      )}

      {/* FTP Configuration */}
      <div className="space-y-4">
        <h3 className="text-lg font-medium">Configurazione FTP</h3>
        
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Nome Fornitore</Label>
            <Input
              value={supplierName}
              onChange={(e) => setSupplierName(e.target.value)}
              placeholder="PBS Holding / Desktoo"
            />
          </div>
          <div className="space-y-2">
            <Label>Host FTP</Label>
            <Input
              value={ftpHost}
              onChange={(e) => setFtpHost(e.target.value)}
              placeholder="ftp.pbs-holding.com"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label>Porta</Label>
            <Input
              type="number"
              value={ftpPort}
              onChange={(e) => setFtpPort(e.target.value)}
              placeholder="21"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>Username FTP</Label>
            <Input
              value={ftpUser}
              onChange={(e) => setFtpUser(e.target.value)}
              placeholder="ITAPROD10004667"
            />
          </div>
        </div>

        <div className="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg">
          <p className="text-sm text-amber-800 dark:text-amber-200">
            🔒 La password FTP è salvata in modo sicuro come secret e non può essere visualizzata.
            Per modificarla, contatta l'amministratore.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Sync Catalogo Prodotti</Label>
            <div className="p-3 bg-muted rounded-lg">
              <p className="font-medium">Domenica alle 05:00</p>
              <p className="text-xs text-muted-foreground mt-1">
                Sincronizzazione settimanale per nuovi prodotti, aggiornamenti e prodotti obsoleti
              </p>
            </div>
          </div>
          <div className="space-y-2">
            <Label>Sync Giacenze (ogni N minuti)</Label>
            <Input
              type="number"
              min="5"
              value={stockSyncMinutes}
              onChange={(e) => setStockSyncMinutes(e.target.value)}
            />
          </div>
        </div>

        <div className="flex items-center gap-6 pt-2">
          <div className="flex items-center gap-2">
            <Switch checked={applyDefaultMarkup} onCheckedChange={setApplyDefaultMarkup} />
            <Label className="cursor-pointer">Applica markup default ai prodotti</Label>
          </div>
          <div className="flex items-center gap-2">
            <Switch checked={isActive} onCheckedChange={setIsActive} />
            <Label className="cursor-pointer">Sincronizzazione attiva</Label>
          </div>
        </div>
      </div>

      {/* Asset Sync Section */}
      <div className="space-y-4 pt-4 border-t">
        <h3 className="text-lg font-medium flex items-center gap-2">
          <Image className="w-5 h-5" />
          Sincronizzazione Asset (Immagini, PDF, Video)
        </h3>
        
        <div className="flex items-center gap-2">
          <Switch checked={assetsSyncEnabled} onCheckedChange={setAssetsSyncEnabled} />
          <Label className="cursor-pointer">Sincronizzazione asset attiva</Label>
        </div>
        
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Frequenza sincronizzazione (giorni)</Label>
            <Input
              type="number"
              min="1"
              max="90"
              value={assetsSyncDays}
              onChange={(e) => setAssetsSyncDays(e.target.value)}
              disabled={!assetsSyncEnabled}
            />
            <p className="text-xs text-muted-foreground">
              Gli asset vengono sincronizzati automaticamente ogni {assetsSyncDays} giorni
            </p>
          </div>
          <div className="space-y-2">
            <Label>Ultimo sync asset</Label>
            <p className="font-mono text-sm p-2 bg-muted rounded">
              {config?.last_assets_sync 
                ? format(new Date(config.last_assets_sync), "dd/MM/yyyy HH:mm", { locale: it })
                : "Mai eseguito"}
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <Switch 
            checked={assetsSyncOnNewProducts} 
            onCheckedChange={setAssetsSyncOnNewProducts} 
            disabled={!assetsSyncEnabled}
          />
          <Label className="cursor-pointer">Sincronizza automaticamente asset per nuovi prodotti</Label>
        </div>
        
        <Button 
          variant="outline" 
          onClick={handleSyncAssets}
          disabled={!config?.id || !assetsSyncEnabled || isSyncingAssets}
        >
          {isSyncingAssets ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Image className="w-4 h-4 mr-2" />
          )}
          Sincronizza Asset Ora
        </Button>
      </div>

      {/* Save & Sync Buttons */}
      <div className="flex flex-wrap gap-3 pt-4 border-t">
        <Button onClick={handleSave} disabled={createConfig.isPending || updateConfig.isPending}>
          {(createConfig.isPending || updateConfig.isPending) ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Save className="w-4 h-4 mr-2" />
          )}
          Salva Configurazione
        </Button>
        <Button 
          variant="outline" 
          onClick={handleTestConnection} 
          disabled={!config?.id || isTesting}
        >
          {isTesting ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Plug className="w-4 h-4 mr-2" />
          )}
          Test Connessione
        </Button>
        <Button 
          variant="secondary" 
          onClick={handleSync}
          disabled={!config?.is_active || isSyncing}
        >
          {isSyncing ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <RefreshCw className="w-4 h-4 mr-2" />
          )}
          Sincronizza Prodotti Ora
        </Button>
      </div>

      {/* Sync Logs */}
      {logs.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-lg font-medium flex items-center gap-2">
            <Clock className="w-5 h-5" />
            Log Sincronizzazioni
          </h3>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tipo</TableHead>
                <TableHead>Data</TableHead>
                <TableHead>Stato</TableHead>
                <TableHead>Record</TableHead>
                <TableHead>Inseriti</TableHead>
                <TableHead>Aggiornati</TableHead>
                <TableHead>Errori</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.map((log) => (
                <TableRow key={log.id}>
                  <TableCell>
                    <Badge variant="outline">{log.sync_type}</Badge>
                  </TableCell>
                  <TableCell className="font-mono text-sm">
                    {format(new Date(log.started_at), "dd/MM HH:mm", { locale: it })}
                  </TableCell>
                  <TableCell>{getStatusBadge(log.status)}</TableCell>
                  <TableCell>{log.total_records || "-"}</TableCell>
                  <TableCell className="text-green-600">{log.inserted || 0}</TableCell>
                  <TableCell className="text-blue-600">{log.updated || 0}</TableCell>
                  <TableCell className="text-red-600">{log.errors || 0}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
