import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { 
  Settings, 
  Mail, 
  Clock, 
  AlertTriangle, 
  Loader2,
  Save,
  Send,
  Eye
} from "lucide-react";
import { useReminderSettings, useUpsertReminderSettings, useSendReminders, ReminderSettings } from "@/hooks/useReminderSettings";

const DEFAULT_SETTINGS: Partial<ReminderSettings> = {
  is_enabled: false,
  level1_days: 7,
  level2_days: 21,
  level3_days: 45,
  level4_days: 60,
  level1_subject: 'Promemoria di pagamento - Fattura {{invoice_number}}',
  level1_body: `Gentile Cliente,

La informiamo che la fattura n. {{invoice_number}} del {{invoice_date}} di importo € {{amount}} risulta scaduta il {{due_date}}.

La preghiamo di provvedere al pagamento entro i prossimi giorni.

Cordiali saluti`,
  level2_subject: 'Secondo sollecito - Fattura {{invoice_number}}',
  level2_body: `Gentile Cliente,

Nonostante il nostro precedente sollecito, riscontriamo che la fattura n. {{invoice_number}} del {{invoice_date}} di importo € {{amount}} risulta ancora non saldata.

La preghiamo di voler regolarizzare la posizione entro 7 giorni dalla presente.

Cordiali saluti`,
  level3_subject: 'Terzo e ultimo sollecito - Fattura {{invoice_number}}',
  level3_body: `Gentile Cliente,

Ci vediamo costretti a sollecitarLa per la terza volta per il pagamento della fattura n. {{invoice_number}} di importo € {{amount}}.

In mancanza di riscontro entro 7 giorni, saremo costretti ad affidare il recupero del credito ai nostri legali.

Distinti saluti`,
  level4_subject: 'Messa in mora - Fattura {{invoice_number}}',
  level4_body: `Gentile Cliente,

Con la presente La mettiamo formalmente in mora per il mancato pagamento della fattura n. {{invoice_number}} di importo € {{amount}}.

Senza riscontro entro 10 giorni, procederemo con le azioni legali per il recupero del credito.

Distinti saluti`,
  sender_email: '',
  sender_name: '',
  cc_email: '',
  min_amount: 0,
  excluded_clients: [],
  send_time: '09:00',
  send_days: [1, 2, 3, 4, 5],
};

export function ReminderSettingsCard() {
  const { data: settings, isLoading } = useReminderSettings();
  const upsertSettings = useUpsertReminderSettings();
  const sendReminders = useSendReminders();
  
  const [formData, setFormData] = useState<Partial<ReminderSettings>>(DEFAULT_SETTINGS);
  const [activeLevel, setActiveLevel] = useState("1");

  useEffect(() => {
    if (settings) {
      setFormData(settings);
    }
  }, [settings]);

  const handleSave = () => {
    upsertSettings.mutate(formData);
  };

  const handlePreview = () => {
    sendReminders.mutate({ dryRun: true });
  };

  const handleSendNow = () => {
    if (confirm('Sei sicuro di voler inviare i solleciti adesso?')) {
      sendReminders.mutate({ dryRun: false });
    }
  };

  const updateLevel = (level: 1 | 2 | 3 | 4, field: 'days' | 'subject' | 'body', value: string | number) => {
    setFormData(prev => ({
      ...prev,
      [`level${level}_${field}`]: value
    }));
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Configurazione Generale */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5" />
                Configurazione Solleciti Automatici
              </CardTitle>
              <CardDescription>
                Configura le regole per l'invio automatico dei solleciti
              </CardDescription>
            </div>
            <div className="flex items-center gap-3">
              <Label htmlFor="enabled">Solleciti Attivi</Label>
              <Switch
                id="enabled"
                checked={formData.is_enabled}
                onCheckedChange={(v) => setFormData({ ...formData, is_enabled: v })}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Email Settings */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Email Mittente</Label>
              <Input
                value={formData.sender_email || ''}
                onChange={(e) => setFormData({ ...formData, sender_email: e.target.value })}
                placeholder="solleciti@azienda.it"
              />
            </div>
            <div className="space-y-2">
              <Label>Nome Mittente</Label>
              <Input
                value={formData.sender_name || ''}
                onChange={(e) => setFormData({ ...formData, sender_name: e.target.value })}
                placeholder="Ufficio Amministrazione"
              />
            </div>
            <div className="space-y-2">
              <Label>CC (copia conoscenza)</Label>
              <Input
                value={formData.cc_email || ''}
                onChange={(e) => setFormData({ ...formData, cc_email: e.target.value })}
                placeholder="amministrazione@azienda.it"
              />
            </div>
            <div className="space-y-2">
              <Label>Importo Minimo (€)</Label>
              <Input
                type="number"
                value={formData.min_amount || 0}
                onChange={(e) => setFormData({ ...formData, min_amount: parseFloat(e.target.value) || 0 })}
                placeholder="0"
              />
              <p className="text-xs text-muted-foreground">Non inviare solleciti per importi inferiori</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Template per Livelli */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5" />
            Template Email
          </CardTitle>
          <CardDescription>
            Variabili disponibili: {"{{invoice_number}}"}, {"{{invoice_date}}"}, {"{{due_date}}"}, {"{{amount}}"}, {"{{client_name}}"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={activeLevel} onValueChange={setActiveLevel}>
            <TabsList className="grid grid-cols-4">
              <TabsTrigger value="1" className="gap-2">
                <Badge variant="secondary">1°</Badge>
                Promemoria
              </TabsTrigger>
              <TabsTrigger value="2" className="gap-2">
                <Badge variant="secondary">2°</Badge>
                Sollecito
              </TabsTrigger>
              <TabsTrigger value="3" className="gap-2">
                <Badge variant="outline" className="border-amber-500 text-amber-600">3°</Badge>
                Ultimo
              </TabsTrigger>
              <TabsTrigger value="4" className="gap-2">
                <Badge variant="destructive">4°</Badge>
                Legale
              </TabsTrigger>
            </TabsList>

            {[1, 2, 3, 4].map((level) => (
              <TabsContent key={level} value={level.toString()} className="space-y-4 mt-4">
                <div className="flex items-center gap-4 p-4 bg-muted/50 rounded-lg">
                  <Clock className="h-5 w-5 text-muted-foreground" />
                  <div className="flex-1">
                    <Label>Giorni dopo scadenza</Label>
                    <p className="text-xs text-muted-foreground">
                      Invia questo sollecito quando la fattura è scaduta da X giorni
                    </p>
                  </div>
                  <Input
                    type="number"
                    className="w-24"
                    value={formData[`level${level}_days` as keyof ReminderSettings] as number || 0}
                    onChange={(e) => updateLevel(level as 1|2|3|4, 'days', parseInt(e.target.value) || 0)}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Oggetto Email</Label>
                  <Input
                    value={formData[`level${level}_subject` as keyof ReminderSettings] as string || ''}
                    onChange={(e) => updateLevel(level as 1|2|3|4, 'subject', e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Testo Email</Label>
                  <Textarea
                    rows={10}
                    value={formData[`level${level}_body` as keyof ReminderSettings] as string || ''}
                    onChange={(e) => updateLevel(level as 1|2|3|4, 'body', e.target.value)}
                  />
                </div>
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>

      {/* Azioni */}
      <div className="flex justify-between gap-4">
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={handlePreview}
            disabled={sendReminders.isPending}
          >
            {sendReminders.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Eye className="h-4 w-4 mr-2" />
            )}
            Anteprima
          </Button>
          <Button
            variant="outline"
            onClick={handleSendNow}
            disabled={sendReminders.isPending || !formData.is_enabled}
          >
            <Send className="h-4 w-4 mr-2" />
            Invia Ora
          </Button>
        </div>
        <Button
          onClick={handleSave}
          disabled={upsertSettings.isPending}
        >
          {upsertSettings.isPending ? (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <Save className="h-4 w-4 mr-2" />
          )}
          Salva Configurazione
        </Button>
      </div>
    </div>
  );
}
