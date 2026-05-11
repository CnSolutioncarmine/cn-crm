import { useEffect, useState } from "react";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Loader2, User, Mail, Lock, Phone, Save, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuthContext } from "@/contexts/AuthContext";

const profileSchema = z.object({
  first_name: z
    .string()
    .trim()
    .min(1, { message: "Nome obbligatorio" })
    .max(80, { message: "Nome troppo lungo" }),
  last_name: z
    .string()
    .trim()
    .min(1, { message: "Cognome obbligatorio" })
    .max(80, { message: "Cognome troppo lungo" }),
  phone: z
    .string()
    .trim()
    .max(40, { message: "Telefono troppo lungo" })
    .regex(/^[\d +().\-\/]*$/, { message: "Telefono non valido" })
    .optional()
    .or(z.literal("")),
});

const emailSchema = z
  .string()
  .trim()
  .email({ message: "Email non valida" })
  .max(255, { message: "Email troppo lunga" });

const passwordSchema = z
  .string()
  .min(8, { message: "Almeno 8 caratteri" })
  .max(128, { message: "Massimo 128 caratteri" })
  .regex(/[A-Za-z]/, { message: "Deve contenere almeno una lettera" })
  .regex(/\d/, { message: "Deve contenere almeno una cifra" });

interface VendorRecord {
  id: string;
  user_id: string;
  display_name: string;
  first_name: string | null;
  last_name: string | null;
  email: string;
  phone: string | null;
  active: boolean;
  default_listino: string;
  zone: string | null;
  partner_di: string | null;
}

export default function DottoreImpostazioni() {
  const { user } = useAuthContext();
  const [loading, setLoading] = useState(true);
  const [vendor, setVendor] = useState<VendorRecord | null>(null);

  // Profilo
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  // Email
  const [newEmail, setNewEmail] = useState("");
  const [savingEmail, setSavingEmail] = useState(false);

  // Password
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!user?.id) return;
      setLoading(true);
      const { data, error } = await supabase
        .from("dottore_vendors" as any)
        .select(
          "id, user_id, display_name, first_name, last_name, email, phone, active, default_listino, zone, partner_di"
        )
        .eq("user_id", user.id)
        .maybeSingle();
      if (!cancelled) {
        if (error) {
          toast.error("Impossibile caricare il profilo: " + error.message);
        } else if (data) {
          const v = data as unknown as VendorRecord;
          setVendor(v);
          setFirstName(v.first_name ?? "");
          setLastName(v.last_name ?? "");
          setPhone(v.phone ?? "");
          setNewEmail(v.email ?? user.email ?? "");
        } else {
          // Nessun record vendor → fallback su email auth
          setNewEmail(user.email ?? "");
        }
        setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [user?.id, user?.email]);

  const handleSaveProfile = async () => {
    if (!vendor) {
      toast.error("Profilo vendor non disponibile");
      return;
    }
    const parsed = profileSchema.safeParse({
      first_name: firstName,
      last_name: lastName,
      phone,
    });
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      toast.error(first?.message ?? "Dati non validi");
      return;
    }
    setSavingProfile(true);
    try {
      const { error } = await supabase
        .from("dottore_vendors" as any)
        .update({
          first_name: parsed.data.first_name,
          last_name: parsed.data.last_name,
          phone: parsed.data.phone || null,
        } as any)
        .eq("id", vendor.id);
      if (error) throw error;
      toast.success("Dati anagrafici aggiornati");
      setVendor({
        ...vendor,
        first_name: parsed.data.first_name,
        last_name: parsed.data.last_name,
        phone: parsed.data.phone || null,
        display_name: `${parsed.data.first_name} ${parsed.data.last_name}`.trim(),
      });
    } catch (e: any) {
      toast.error(e?.message ?? "Errore aggiornamento profilo");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveEmail = async () => {
    const parsed = emailSchema.safeParse(newEmail);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Email non valida");
      return;
    }
    if (parsed.data === user?.email) {
      toast.info("L'email è già quella attuale");
      return;
    }
    setSavingEmail(true);
    try {
      // 1) Aggiorno auth.users (richiede conferma sulla nuova email)
      const { error: authErr } = await supabase.auth.updateUser({
        email: parsed.data,
      });
      if (authErr) throw authErr;

      // 2) Allineo subito dottore_vendors.email per non perdere coerenza nel CRM
      if (vendor) {
        const { error: vErr } = await supabase
          .from("dottore_vendors" as any)
          .update({ email: parsed.data } as any)
          .eq("id", vendor.id);
        if (vErr) {
          // Non blocco: l'email auth è stata aggiornata; segnalo soltanto.
          console.warn("Sync vendor.email fallito:", vErr.message);
        } else {
          setVendor({ ...vendor, email: parsed.data });
        }
      }

      toast.success(
        "Richiesta inviata. Controlla la nuova casella di posta per confermare il cambio email."
      );
    } catch (e: any) {
      toast.error(e?.message ?? "Errore aggiornamento email");
    } finally {
      setSavingEmail(false);
    }
  };

  const handleSavePassword = async () => {
    const parsed = passwordSchema.safeParse(newPassword);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Password non valida");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Le due password non coincidono");
      return;
    }
    setSavingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: parsed.data,
      });
      if (error) throw error;
      toast.success("Password aggiornata");
      setNewPassword("");
      setConfirmPassword("");
    } catch (e: any) {
      toast.error(e?.message ?? "Errore aggiornamento password");
    } finally {
      setSavingPassword(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <ShieldCheck className="w-6 h-6 text-primary" />
          Impostazioni account
        </h1>
        <p className="text-sm text-muted-foreground">
          Aggiorna i tuoi dati anagrafici, l'email di accesso e la password.
        </p>
      </div>

      {/* Profilo anagrafico */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <User className="w-4 h-4 text-primary" /> Dati anagrafici
          </CardTitle>
          <CardDescription>
            Visualizzati nei preventivi come "Commerciale di riferimento".
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {!vendor && (
            <div className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-md p-2">
              Profilo vendor non collegato. Contatta il backoffice per
              completare la configurazione.
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="first_name">Nome</Label>
              <Input
                id="first_name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                maxLength={80}
                disabled={!vendor}
              />
            </div>
            <div>
              <Label htmlFor="last_name">Cognome</Label>
              <Input
                id="last_name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                maxLength={80}
                disabled={!vendor}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="phone" className="flex items-center gap-1">
              <Phone className="w-3.5 h-3.5" /> Cellulare
            </Label>
            <Input
              id="phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="es. +39 333 1234567"
              maxLength={40}
              disabled={!vendor}
            />
          </div>
          <div className="flex justify-end pt-1">
            <Button
              onClick={handleSaveProfile}
              disabled={savingProfile || !vendor}
              size="sm"
            >
              {savingProfile ? (
                <Loader2 className="w-4 h-4 mr-1 animate-spin" />
              ) : (
                <Save className="w-4 h-4 mr-1" />
              )}
              Salva dati
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Email di accesso */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Mail className="w-4 h-4 text-primary" /> Email di accesso
          </CardTitle>
          <CardDescription>
            Il cambio email richiede una conferma sulla nuova casella prima di
            diventare definitivo per l'accesso.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div>
            <Label className="text-xs text-muted-foreground">Email attuale</Label>
            <div className="text-sm font-medium">{user?.email ?? "—"}</div>
          </div>
          <Separator />
          <div>
            <Label htmlFor="new_email">Nuova email</Label>
            <Input
              id="new_email"
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              maxLength={255}
              autoComplete="email"
            />
          </div>
          <div className="flex justify-end">
            <Button
              onClick={handleSaveEmail}
              disabled={savingEmail || !newEmail.trim()}
              size="sm"
            >
              {savingEmail ? (
                <Loader2 className="w-4 h-4 mr-1 animate-spin" />
              ) : (
                <Save className="w-4 h-4 mr-1" />
              )}
              Aggiorna email
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Password */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Lock className="w-4 h-4 text-primary" /> Password
          </CardTitle>
          <CardDescription>
            Almeno 8 caratteri, con lettere e numeri.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div>
            <Label htmlFor="new_password">Nuova password</Label>
            <Input
              id="new_password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              maxLength={128}
              autoComplete="new-password"
            />
          </div>
          <div>
            <Label htmlFor="confirm_password">Conferma password</Label>
            <Input
              id="confirm_password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              maxLength={128}
              autoComplete="new-password"
            />
          </div>
          <div className="flex justify-end">
            <Button
              onClick={handleSavePassword}
              disabled={
                savingPassword || !newPassword || !confirmPassword
              }
              size="sm"
            >
              {savingPassword ? (
                <Loader2 className="w-4 h-4 mr-1 animate-spin" />
              ) : (
                <Save className="w-4 h-4 mr-1" />
              )}
              Aggiorna password
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
