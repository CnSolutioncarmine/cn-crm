import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Sparkles, Save, Loader2, Calendar } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Props {
  companyId: string | null;
}

export function AutoBillingCard({ companyId }: Props) {
  const [enabled, setEnabled] = useState(false);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!companyId) return;
    setLoading(true);
    (async () => {
      const { data } = await (supabase.from("companies") as any)
        .select("auto_billing_enabled, auto_billing_notify_email")
        .eq("id", companyId)
        .maybeSingle();
      setEnabled(!!data?.auto_billing_enabled);
      setEmail(data?.auto_billing_notify_email || "");
      setLoading(false);
    })();
  }, [companyId]);

  const save = async () => {
    if (!companyId) return;
    setSaving(true);
    const { error } = await (supabase.from("companies") as any)
      .update({
        auto_billing_enabled: enabled,
        auto_billing_notify_email: email || null,
      })
      .eq("id", companyId);
    setSaving(false);
    if (error) toast.error("Errore salvataggio: " + error.message);
    else toast.success("Impostazioni fatturazione automatica salvate");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-primary" />
          Fatturazione Automatica Mensile
        </CardTitle>
        <CardDescription>
          Genera automaticamente le bozze fattura per i contratti pronti il 1° del mese alle 06:00 UTC,
          coprendo il mese precedente. Le bozze restano da revisionare prima dell'emissione.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {loading ? (
          <div className="flex justify-center py-4">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between rounded-lg border p-4">
              <div className="space-y-0.5">
                <Label className="text-base">Abilita generazione automatica</Label>
                <p className="text-xs text-muted-foreground">
                  Quando attivo, ogni primo del mese il sistema crea le bozze fattura per il mese precedente.
                </p>
              </div>
              <Switch checked={enabled} onCheckedChange={setEnabled} />
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                Email di notifica (opzionale)
              </Label>
              <Input
                type="email"
                placeholder="amministrazione@azienda.it"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Ricevi un riepilogo via email ogni volta che il job genera bozze.
              </p>
            </div>

            {enabled && (
              <Alert>
                <Sparkles className="h-4 w-4" />
                <AlertTitle>Generazione attiva</AlertTitle>
                <AlertDescription className="text-xs">
                  Le bozze con copie stimate vengono marcate come <strong>"Da revisionare"</strong> nella lista fatture.
                  Nessuna fattura viene emessa automaticamente — restano sempre come bozze.
                </AlertDescription>
              </Alert>
            )}

            <div className="flex justify-end">
              <Button onClick={save} disabled={saving}>
                {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                Salva
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
