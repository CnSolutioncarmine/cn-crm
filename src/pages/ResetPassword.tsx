import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Pagina pubblica per completare il reset password (link inviato via email da
 * Supabase). Il token di recovery viene gestito automaticamente dal client
 * Supabase quando arriva il fragment `#type=recovery&access_token=...`.
 * Dopo l'aggiornamento password, reindirizziamo al login appropriato (dottore
 * o CRM) in base alla rotta `from` salvata.
 */
export default function ResetPassword() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [recoveryDetected, setRecoveryDetected] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    // Supabase invia link con #type=recovery&access_token=...
    const hash = window.location.hash || "";
    const isRecovery = hash.includes("type=recovery") || hash.includes("access_token");
    setRecoveryDetected(isRecovery);

    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setRecoveryDetected(true);
    });

    supabase.auth.getSession().then(() => setReady(true));

    return () => sub.subscription.unsubscribe();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("La password deve avere almeno 8 caratteri.");
      return;
    }
    if (password !== confirm) {
      setError("Le password non coincidono.");
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) {
      setError(error.message);
      return;
    }
    setSuccess(true);
  };

  const goToLogin = () => {
    // Se siamo nel sotto-dominio dottore o l'utente arriva da lì, manda al
    // login Dottore; altrimenti al login principale.
    const host = window.location.hostname.toLowerCase();
    const target =
      host === "preventivatore.cnsolution.it" || window.location.pathname.includes("/dottore")
        ? "/dottore/auth"
        : "/auth";
    navigate(target, { replace: true });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-blue-50 p-4">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="text-center space-y-2">
          <img
            src="/logo-cn-solution.png"
            alt="CN Solution"
            className="mx-auto h-14 w-auto object-contain"
          />
          <CardDescription>Reimposta la password</CardDescription>
        </CardHeader>
        <CardContent>
          {!ready ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : success ? (
            <div className="text-center space-y-4">
              <p className="text-sm text-muted-foreground">
                Password aggiornata con successo. Ora puoi accedere con le nuove credenziali.
              </p>
              <Button className="w-full" onClick={goToLogin}>
                Vai al login
              </Button>
            </div>
          ) : !recoveryDetected ? (
            <div className="space-y-4">
              <Alert>
                <AlertDescription>
                  Il link di reimpostazione non è valido o è scaduto. Richiedine uno nuovo dalla
                  pagina di login.
                </AlertDescription>
              </Alert>
              <Button variant="outline" className="w-full" onClick={goToLogin}>
                Torna al login
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              <div className="space-y-2">
                <Label htmlFor="password">Nuova password</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="new-password"
                  minLength={8}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm">Conferma password</Label>
                <Input
                  id="confirm"
                  type="password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  required
                  autoComplete="new-password"
                  minLength={8}
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Aggiorna password
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}