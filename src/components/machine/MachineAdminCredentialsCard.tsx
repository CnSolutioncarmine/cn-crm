import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ShieldCheck, Save, Loader2, Trash2, AlertTriangle, Lock, KeyRound } from "lucide-react";
import {
  usePrinterAdminCredentials,
  usePrinterCredentialRequests,
} from "@/hooks/usePrinterAdminCredentials";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";

interface Props {
  machineId: string;
  serialNumber: string | null;
  ipAddress?: string | null;
  brand?: string | null;
  model?: string | null;
}

/**
 * Card per gestire le credenziali admin del dispositivo (vault cifrato AES-256-GCM).
 * - Mostra se esistono credenziali salvate per quel serial/IP.
 * - Permette di inserirle/aggiornarle (la password viene cifrata server-side).
 * - Mostra le richieste pending generate dall'agent quando le default falliscono.
 * Le password salvate non sono mai esposte al client.
 */
export function MachineAdminCredentialsCard({
  machineId,
  serialNumber,
  ipAddress,
  brand,
  model,
}: Props) {
  const { credential, isLoading, saveCredential, isSaving, removeCredential, isRemoving } =
    usePrinterAdminCredentials(machineId, {
      serial_number: serialNumber,
      ip_address: ipAddress,
      brand,
      model,
    });

  const { requests, ignoreRequest, isIgnoring } = usePrinterCredentialRequests({
    serial_number: serialNumber,
    ip_address: ipAddress,
  });

  const [form, setForm] = useState({ username: "", password: "", notes: "" });
  const [editing, setEditing] = useState(false);

  const pendingRequest = requests[0] ?? null;

  const handleSave = (request_id?: string | null) => {
    if (!form.username || !form.password) return;
    saveCredential({ ...form, request_id }, {
      onSuccess: () => {
        setForm({ username: "", password: "", notes: "" });
        setEditing(false);
      },
    });
  };

  return (
    <Card>
      <CardHeader className="pb-3 px-3 sm:px-6">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-sm flex items-center gap-2 min-w-0">
            <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
            <span className="truncate">Credenziali Admin Stampante (Vault)</span>
          </CardTitle>
          {credential && (
            <Badge variant="outline" className="shrink-0 text-xs">
              <Lock className="h-3 w-3 mr-1" /> Cifrate
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="px-3 sm:px-6 space-y-4">
        <Alert className="border-muted">
          <KeyRound className="h-4 w-4" />
          <AlertDescription className="text-xs">
            Queste credenziali vengono usate dall'<strong>agent CN</strong> per accedere alle
            pagine admin (TopAccess, WebConfig, ecc.) e leggere contatori dettagliati e coperture.
            La password viene cifrata server-side (AES-256-GCM) e non è mai esposta al browser.
          </AlertDescription>
        </Alert>

        {pendingRequest && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription className="space-y-2">
              <div className="text-xs">
                <strong>L'agent ha rilevato credenziali default non funzionanti</strong> su questo dispositivo.
                {pendingRequest.attempted_default_users && pendingRequest.attempted_default_users.length > 0 && (
                  <> Provati: {pendingRequest.attempted_default_users.join(", ")}.</>
                )}{" "}
                Inserisci le credenziali corrette qui sotto per abilitare lo scraping.
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => ignoreRequest(pendingRequest.id)}
                  disabled={isIgnoring}
                >
                  Ignora
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        )}

        {isLoading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-3 w-3 animate-spin" /> Caricamento...
          </div>
        ) : credential && !editing ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <Label className="text-xs text-muted-foreground">Utente</Label>
                <p className="font-mono">{credential.username}</p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Password</Label>
                <p className="font-mono">••••••••</p>
              </div>
            </div>
            {credential.notes && (
              <div>
                <Label className="text-xs text-muted-foreground">Note</Label>
                <p className="text-sm">{credential.notes}</p>
              </div>
            )}
            <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
              {credential.last_used_at && (
                <span>
                  Ultimo uso: {formatDistanceToNow(new Date(credential.last_used_at), { addSuffix: true, locale: it })}
                </span>
              )}
              {credential.last_login_success !== null && (
                <Badge variant={credential.last_login_success ? "default" : "destructive"} className="text-xs">
                  {credential.last_login_success ? "Login OK" : "Login fallito"}
                </Badge>
              )}
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
                Aggiorna
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => removeCredential()}
                disabled={isRemoving}
              >
                {isRemoving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs">Utente Admin</Label>
                <Input
                  value={form.username}
                  onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))}
                  placeholder="admin"
                  className="h-8 text-sm"
                  autoComplete="off"
                />
              </div>
              <div>
                <Label className="text-xs">Password</Label>
                <Input
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                  placeholder="••••••"
                  className="h-8 text-sm"
                  autoComplete="new-password"
                />
              </div>
            </div>
            <div>
              <Label className="text-xs">Note (opzionale)</Label>
              <Textarea
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                placeholder="Es. Credenziali fornite dal cliente il 22/04/2026"
                rows={2}
                className="text-sm"
              />
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={() => handleSave(pendingRequest?.id)}
                disabled={isSaving || !form.username || !form.password}
              >
                {isSaving ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Save className="h-3 w-3 mr-1" />}
                Salva (cifrate)
              </Button>
              {credential && (
                <Button size="sm" variant="ghost" onClick={() => { setEditing(false); setForm({ username: "", password: "", notes: "" }); }}>
                  Annulla
                </Button>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}