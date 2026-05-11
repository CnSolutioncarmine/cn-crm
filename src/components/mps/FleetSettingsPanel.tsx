import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { 
  Settings, 
  Bell, 
  Mail, 
  Palette,
  Database,
  Shield,
  Users,
  Printer,
  Clock,
  Save,
  RefreshCw,
  AlertTriangle
} from 'lucide-react';
import { toast } from 'sonner';

interface FleetSettingsPanelProps {
  isLoading?: boolean;
}

export function FleetSettingsPanel({ isLoading }: FleetSettingsPanelProps) {
  const [settings, setSettings] = useState({
    // Alert Settings
    criticalTonerThreshold: 10,
    lowTonerThreshold: 20,
    offlineAlertMinutes: 60,
    alertEmailEnabled: true,
    alertEmailRecipients: 'admin@example.com',
    alertSmsEnabled: false,
    alertSmsRecipients: '',
    
    // Auto-Order Settings
    autoOrderEnabled: true,
    autoOrderThreshold: 15,
    autoOrderLeadDays: 5,
    preferredSupplier: 'default',
    
    // SLA Settings
    slaResponseTimeHours: 4,
    slaResolutionTimeHours: 24,
    slaUptimeTarget: 99,
    slaNotifyOnBreach: true,
    
    // Display Settings
    defaultView: 'map',
    itemsPerPage: 20,
    refreshIntervalMinutes: 5,
    showInactiveDevices: true,
    
    // Data Retention
    logRetentionDays: 90,
    counterHistoryDays: 365,
    alertHistoryDays: 30,
    
    // Integration Settings
    mpsApiEnabled: true,
    mpsApiSyncInterval: 15,
    webhookEnabled: false,
    webhookUrl: '',
  });

  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    setIsSaving(true);
    // Simulate saving
    await new Promise(resolve => setTimeout(resolve, 1000));
    setIsSaving(false);
    toast.success('Impostazioni salvate con successo');
  };

  const handleReset = () => {
    toast.info('Impostazioni ripristinate ai valori predefiniti');
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Impostazioni Fleet
          </h2>
          <p className="text-muted-foreground text-sm">
            Configura soglie, notifiche e comportamenti del sistema MPS
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleReset}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Ripristina
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            <Save className="h-4 w-4 mr-2" />
            {isSaving ? 'Salvataggio...' : 'Salva'}
          </Button>
        </div>
      </div>

      <Tabs defaultValue="alerts" className="space-y-4">
        <TabsList className="grid w-full grid-cols-6">
          <TabsTrigger value="alerts" className="flex items-center gap-2">
            <Bell className="h-4 w-4" />
            <span className="hidden sm:inline">Alert</span>
          </TabsTrigger>
          <TabsTrigger value="orders" className="flex items-center gap-2">
            <Printer className="h-4 w-4" />
            <span className="hidden sm:inline">Ordini</span>
          </TabsTrigger>
          <TabsTrigger value="sla" className="flex items-center gap-2">
            <Shield className="h-4 w-4" />
            <span className="hidden sm:inline">SLA</span>
          </TabsTrigger>
          <TabsTrigger value="display" className="flex items-center gap-2">
            <Palette className="h-4 w-4" />
            <span className="hidden sm:inline">Display</span>
          </TabsTrigger>
          <TabsTrigger value="data" className="flex items-center gap-2">
            <Database className="h-4 w-4" />
            <span className="hidden sm:inline">Dati</span>
          </TabsTrigger>
          <TabsTrigger value="integrations" className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            <span className="hidden sm:inline">Integrazioni</span>
          </TabsTrigger>
        </TabsList>

        {/* Alert Settings */}
        <TabsContent value="alerts">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-500" />
                  Soglie Toner
                </CardTitle>
                <CardDescription>
                  Configura quando generare alert per i livelli toner
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Soglia Critica (%)</Label>
                  <Input
                    type="number"
                    min={1}
                    max={20}
                    value={settings.criticalTonerThreshold}
                    onChange={(e) => setSettings(s => ({ ...s, criticalTonerThreshold: parseInt(e.target.value) || 10 }))}
                  />
                  <p className="text-xs text-muted-foreground">
                    Alert critico quando il toner scende sotto questa soglia
                  </p>
                </div>
                <div className="space-y-2">
                  <Label>Soglia Bassa (%)</Label>
                  <Input
                    type="number"
                    min={10}
                    max={50}
                    value={settings.lowTonerThreshold}
                    onChange={(e) => setSettings(s => ({ ...s, lowTonerThreshold: parseInt(e.target.value) || 20 }))}
                  />
                  <p className="text-xs text-muted-foreground">
                    Warning quando il toner scende sotto questa soglia
                  </p>
                </div>
                <div className="space-y-2">
                  <Label>Timeout Offline (minuti)</Label>
                  <Input
                    type="number"
                    min={15}
                    max={240}
                    value={settings.offlineAlertMinutes}
                    onChange={(e) => setSettings(s => ({ ...s, offlineAlertMinutes: parseInt(e.target.value) || 60 }))}
                  />
                  <p className="text-xs text-muted-foreground">
                    Alert dopo questo tempo senza risposta dal dispositivo
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Mail className="h-4 w-4" />
                  Notifiche
                </CardTitle>
                <CardDescription>
                  Configura come e dove inviare le notifiche
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Notifiche Email</Label>
                    <p className="text-xs text-muted-foreground">Invia alert via email</p>
                  </div>
                  <Switch
                    checked={settings.alertEmailEnabled}
                    onCheckedChange={(v) => setSettings(s => ({ ...s, alertEmailEnabled: v }))}
                  />
                </div>
                {settings.alertEmailEnabled && (
                  <div className="space-y-2">
                    <Label>Destinatari Email</Label>
                    <Input
                      value={settings.alertEmailRecipients}
                      onChange={(e) => setSettings(s => ({ ...s, alertEmailRecipients: e.target.value }))}
                      placeholder="email1@example.com, email2@example.com"
                    />
                  </div>
                )}
                <Separator />
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Notifiche SMS</Label>
                    <p className="text-xs text-muted-foreground">Invia alert via SMS</p>
                  </div>
                  <Switch
                    checked={settings.alertSmsEnabled}
                    onCheckedChange={(v) => setSettings(s => ({ ...s, alertSmsEnabled: v }))}
                  />
                </div>
                {settings.alertSmsEnabled && (
                  <div className="space-y-2">
                    <Label>Numeri SMS</Label>
                    <Input
                      value={settings.alertSmsRecipients}
                      onChange={(e) => setSettings(s => ({ ...s, alertSmsRecipients: e.target.value }))}
                      placeholder="+39123456789, +39987654321"
                    />
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Auto-Order Settings */}
        <TabsContent value="orders">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Printer className="h-4 w-4" />
                Ordini Automatici Toner
              </CardTitle>
              <CardDescription>
                Configura l'ordinazione automatica dei consumabili
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <Label>Ordini Automatici</Label>
                  <p className="text-xs text-muted-foreground">
                    Genera automaticamente ordini quando il toner è basso
                  </p>
                </div>
                <Switch
                  checked={settings.autoOrderEnabled}
                  onCheckedChange={(v) => setSettings(s => ({ ...s, autoOrderEnabled: v }))}
                />
              </div>
              
              {settings.autoOrderEnabled && (
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-2">
                    <Label>Soglia Ordine (%)</Label>
                    <Input
                      type="number"
                      min={5}
                      max={30}
                      value={settings.autoOrderThreshold}
                      onChange={(e) => setSettings(s => ({ ...s, autoOrderThreshold: parseInt(e.target.value) || 15 }))}
                    />
                    <p className="text-xs text-muted-foreground">
                      Ordina quando il toner scende sotto questa soglia
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label>Lead Time (giorni)</Label>
                    <Input
                      type="number"
                      min={1}
                      max={30}
                      value={settings.autoOrderLeadDays}
                      onChange={(e) => setSettings(s => ({ ...s, autoOrderLeadDays: parseInt(e.target.value) || 5 }))}
                    />
                    <p className="text-xs text-muted-foreground">
                      Giorni di anticipo per l'ordine
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label>Fornitore Preferito</Label>
                    <Select
                      value={settings.preferredSupplier}
                      onValueChange={(v) => setSettings(s => ({ ...s, preferredSupplier: v }))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="default">Predefinito</SelectItem>
                        <SelectItem value="kyocera">Kyocera Direct</SelectItem>
                        <SelectItem value="ricoh">Ricoh Italia</SelectItem>
                        <SelectItem value="canon">Canon Business</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* SLA Settings */}
        <TabsContent value="sla">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Shield className="h-4 w-4" />
                Configurazione SLA
              </CardTitle>
              <CardDescription>
                Definisci gli obiettivi di livello di servizio
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-2">
                  <Label>Tempo Risposta (ore)</Label>
                  <Input
                    type="number"
                    min={1}
                    max={48}
                    value={settings.slaResponseTimeHours}
                    onChange={(e) => setSettings(s => ({ ...s, slaResponseTimeHours: parseInt(e.target.value) || 4 }))}
                  />
                  <p className="text-xs text-muted-foreground">
                    Tempo massimo per la prima risposta
                  </p>
                </div>
                <div className="space-y-2">
                  <Label>Tempo Risoluzione (ore)</Label>
                  <Input
                    type="number"
                    min={1}
                    max={168}
                    value={settings.slaResolutionTimeHours}
                    onChange={(e) => setSettings(s => ({ ...s, slaResolutionTimeHours: parseInt(e.target.value) || 24 }))}
                  />
                  <p className="text-xs text-muted-foreground">
                    Tempo massimo per risolvere il problema
                  </p>
                </div>
                <div className="space-y-2">
                  <Label>Target Uptime (%)</Label>
                  <Input
                    type="number"
                    min={90}
                    max={100}
                    step={0.1}
                    value={settings.slaUptimeTarget}
                    onChange={(e) => setSettings(s => ({ ...s, slaUptimeTarget: parseFloat(e.target.value) || 99 }))}
                  />
                  <p className="text-xs text-muted-foreground">
                    Percentuale minima di uptime garantita
                  </p>
                </div>
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <div>
                  <Label>Notifica Violazioni SLA</Label>
                  <p className="text-xs text-muted-foreground">
                    Invia alert quando un SLA viene violato
                  </p>
                </div>
                <Switch
                  checked={settings.slaNotifyOnBreach}
                  onCheckedChange={(v) => setSettings(s => ({ ...s, slaNotifyOnBreach: v }))}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Display Settings */}
        <TabsContent value="display">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Palette className="h-4 w-4" />
                Preferenze Visualizzazione
              </CardTitle>
              <CardDescription>
                Personalizza l'aspetto della dashboard
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-2">
                  <Label>Vista Predefinita</Label>
                  <Select
                    value={settings.defaultView}
                    onValueChange={(v) => setSettings(s => ({ ...s, defaultView: v }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="map">Mappa</SelectItem>
                      <SelectItem value="grid">Griglia</SelectItem>
                      <SelectItem value="list">Lista</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Elementi per Pagina</Label>
                  <Select
                    value={settings.itemsPerPage.toString()}
                    onValueChange={(v) => setSettings(s => ({ ...s, itemsPerPage: parseInt(v) }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">10</SelectItem>
                      <SelectItem value="20">20</SelectItem>
                      <SelectItem value="50">50</SelectItem>
                      <SelectItem value="100">100</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Intervallo Refresh (min)</Label>
                  <Select
                    value={settings.refreshIntervalMinutes.toString()}
                    onValueChange={(v) => setSettings(s => ({ ...s, refreshIntervalMinutes: parseInt(v) }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">1 minuto</SelectItem>
                      <SelectItem value="5">5 minuti</SelectItem>
                      <SelectItem value="15">15 minuti</SelectItem>
                      <SelectItem value="30">30 minuti</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <div>
                  <Label>Mostra Dispositivi Inattivi</Label>
                  <p className="text-xs text-muted-foreground">
                    Visualizza anche i dispositivi non attivi
                  </p>
                </div>
                <Switch
                  checked={settings.showInactiveDevices}
                  onCheckedChange={(v) => setSettings(s => ({ ...s, showInactiveDevices: v }))}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Data Retention Settings */}
        <TabsContent value="data">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Database className="h-4 w-4" />
                Retention Dati
              </CardTitle>
              <CardDescription>
                Configura per quanto tempo mantenere i dati storici
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-2">
                  <Label>Log Sistema (giorni)</Label>
                  <Input
                    type="number"
                    min={7}
                    max={365}
                    value={settings.logRetentionDays}
                    onChange={(e) => setSettings(s => ({ ...s, logRetentionDays: parseInt(e.target.value) || 90 }))}
                  />
                  <p className="text-xs text-muted-foreground">
                    Retention dei log di sistema
                  </p>
                </div>
                <div className="space-y-2">
                  <Label>Storico Contatori (giorni)</Label>
                  <Input
                    type="number"
                    min={30}
                    max={1095}
                    value={settings.counterHistoryDays}
                    onChange={(e) => setSettings(s => ({ ...s, counterHistoryDays: parseInt(e.target.value) || 365 }))}
                  />
                  <p className="text-xs text-muted-foreground">
                    Retention dello storico contatori
                  </p>
                </div>
                <div className="space-y-2">
                  <Label>Storico Alert (giorni)</Label>
                  <Input
                    type="number"
                    min={7}
                    max={180}
                    value={settings.alertHistoryDays}
                    onChange={(e) => setSettings(s => ({ ...s, alertHistoryDays: parseInt(e.target.value) || 30 }))}
                  />
                  <p className="text-xs text-muted-foreground">
                    Retention degli alert storici
                  </p>
                </div>
              </div>
              <div className="p-4 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-2 text-sm">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground">
                    I dati oltre il periodo di retention vengono automaticamente archiviati
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Integration Settings */}
        <TabsContent value="integrations">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Printer className="h-4 w-4" />
                  MPS Monitor API
                </CardTitle>
                <CardDescription>
                  Configurazione sincronizzazione con MPS Monitor
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Sincronizzazione Attiva</Label>
                    <p className="text-xs text-muted-foreground">
                      Abilita la sincronizzazione automatica
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="bg-green-500/10 text-green-600">
                      Connesso
                    </Badge>
                    <Switch
                      checked={settings.mpsApiEnabled}
                      onCheckedChange={(v) => setSettings(s => ({ ...s, mpsApiEnabled: v }))}
                    />
                  </div>
                </div>
                {settings.mpsApiEnabled && (
                  <div className="space-y-2">
                    <Label>Intervallo Sync (minuti)</Label>
                    <Select
                      value={settings.mpsApiSyncInterval.toString()}
                      onValueChange={(v) => setSettings(s => ({ ...s, mpsApiSyncInterval: parseInt(v) }))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="5">Ogni 5 minuti</SelectItem>
                        <SelectItem value="15">Ogni 15 minuti</SelectItem>
                        <SelectItem value="30">Ogni 30 minuti</SelectItem>
                        <SelectItem value="60">Ogni ora</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  Webhook
                </CardTitle>
                <CardDescription>
                  Configura webhook per integrazioni esterne
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Webhook Attivo</Label>
                    <p className="text-xs text-muted-foreground">
                      Invia eventi a sistemi esterni
                    </p>
                  </div>
                  <Switch
                    checked={settings.webhookEnabled}
                    onCheckedChange={(v) => setSettings(s => ({ ...s, webhookEnabled: v }))}
                  />
                </div>
                {settings.webhookEnabled && (
                  <div className="space-y-2">
                    <Label>URL Webhook</Label>
                    <Input
                      value={settings.webhookUrl}
                      onChange={(e) => setSettings(s => ({ ...s, webhookUrl: e.target.value }))}
                      placeholder="https://your-system.com/webhook"
                    />
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
