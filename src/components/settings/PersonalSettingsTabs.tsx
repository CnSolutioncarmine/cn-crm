import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Lock, MapPin, Save, Loader2, Eye, EyeOff, Phone, LogOut, RefreshCw } from "lucide-react";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { TabsContent } from "@/components/ui/tabs";
import { useAuthContext } from "@/contexts/AuthContext";

export function SecurityTab() {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const handleChangePassword = async () => {
    if (!newPassword || newPassword.length < 6) {
      toast({ title: "Errore", description: "La password deve avere almeno 6 caratteri.", variant: "destructive" });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ title: "Errore", description: "Le password non coincidono.", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      toast({ title: "Password aggiornata", description: "La tua password è stata cambiata con successo." });
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      toast({ title: "Errore", description: err.message || "Impossibile aggiornare la password.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <TabsContent value="sicurezza" className="mt-6">
      <Card className="max-w-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lock className="w-5 h-5" />
            Cambia Password
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Nuova password</Label>
            <div className="relative">
              <Input
                type={showPasswords ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimo 6 caratteri"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
                onClick={() => setShowPasswords(!showPasswords)}
              >
                {showPasswords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </Button>
            </div>
          </div>
          <div className="space-y-2">
            <Label>Conferma password</Label>
            <Input
              type={showPasswords ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ripeti la nuova password"
            />
          </div>
          <Button
            onClick={handleChangePassword}
            disabled={saving || !newPassword || !confirmPassword}
            className="w-full"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Lock className="h-4 w-4 mr-2" />}
            Aggiorna Password
          </Button>
        </CardContent>
      </Card>
    </TabsContent>
  );
}

export function ResidenceTab() {
  const { data: employee } = useCurrentEmployee();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [address, setAddress] = useState(employee?.address || "");
  const [city, setCity] = useState(employee?.city || "");
  const [postalCode, setPostalCode] = useState(employee?.postal_code || "");
  const [province, setProvince] = useState(employee?.province || "");
  const [saving, setSaving] = useState(false);
  const [initialized, setInitialized] = useState(false);

  if (employee && !initialized) {
    setAddress(employee.address || "");
    setCity(employee.city || "");
    setPostalCode(employee.postal_code || "");
    setProvince(employee.province || "");
    setInitialized(true);
  }

  const handleSave = async () => {
    if (!employee?.id) return;

    setSaving(true);
    try {
      const { error } = await supabase
        .from("employees")
        .update({
          address: address.trim() || null,
          city: city.trim() || null,
          postal_code: postalCode.trim() || null,
          province: province.trim() || null,
        })
        .eq("id", employee.id);

      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: ["current_employee"] });
      toast({ title: "Indirizzo aggiornato", description: "Il tuo indirizzo di residenza è stato salvato." });
    } catch (err: any) {
      toast({ title: "Errore", description: err.message || "Impossibile salvare l'indirizzo.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <TabsContent value="residenza" className="mt-6">
      <Card className="max-w-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="w-5 h-5" />
            Indirizzo di Residenza
          </CardTitle>
          <p className="text-sm text-muted-foreground">Sincronizzato con la tua scheda dipendente</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Indirizzo</Label>
            <Input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Via/Piazza..."
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Città</Label>
              <Input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Città"
              />
            </div>
            <div className="space-y-2">
              <Label>CAP</Label>
              <Input
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                placeholder="CAP"
                maxLength={5}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Provincia</Label>
            <Input
              value={province}
              onChange={(e) => setProvince(e.target.value.toUpperCase())}
              placeholder="Es. MI"
              maxLength={2}
            />
          </div>
          <Button
            onClick={handleSave}
            disabled={saving}
            className="w-full"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
            Salva Indirizzo
          </Button>
        </CardContent>
      </Card>
    </TabsContent>
  );
}

export function ContactsTab() {
  const { data: employee } = useCurrentEmployee();
  const { signOut } = useAuthContext();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [mobile, setMobile] = useState("");
  const [phone, setPhone] = useState("");
  const [personalEmail, setPersonalEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [initialized, setInitialized] = useState(false);

  if (employee && !initialized) {
    setMobile(employee.mobile || "");
    setPhone(employee.phone || "");
    setPersonalEmail(employee.personal_email || "");
    setInitialized(true);
  }

  const handleSave = async () => {
    if (!employee?.id) return;

    setSaving(true);
    try {
      const { error } = await supabase
        .from("employees")
        .update({
          mobile: mobile.trim() || null,
          phone: phone.trim() || null,
          personal_email: personalEmail.trim() || null,
        })
        .eq("id", employee.id);

      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: ["current_employee"] });
      toast({ title: "Contatti aggiornati", description: "I tuoi dati di contatto sono stati salvati." });
    } catch (err: any) {
      toast({ title: "Errore", description: err.message || "Impossibile salvare i contatti.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await signOut();
  };

  return (
    <TabsContent value="contatti" className="mt-6 space-y-4">
      <Card className="max-w-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Phone className="w-5 h-5" />
            Dati di Contatto
          </CardTitle>
          <p className="text-sm text-muted-foreground">Sincronizzato con la tua scheda dipendente</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Cellulare</Label>
            <Input
              type="tel"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="+39 333 1234567"
            />
          </div>
          <div className="space-y-2">
            <Label>Telefono fisso</Label>
            <Input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+39 02 1234567"
            />
          </div>
          <div className="space-y-2">
            <Label>Email personale</Label>
            <Input
              type="email"
              value={personalEmail}
              onChange={(e) => setPersonalEmail(e.target.value)}
              placeholder="email@personale.it"
            />
          </div>
          <Button
            onClick={handleSave}
            disabled={saving}
            className="w-full"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
            Salva Contatti
          </Button>
        </CardContent>
      </Card>


      <Card className="max-w-md border-destructive/30">
        <CardContent className="pt-6">
          <Button
            variant="destructive"
            onClick={handleLogout}
            className="w-full"
          >
            <LogOut className="h-4 w-4 mr-2" />
            Esci dal CRM
          </Button>
        </CardContent>
      </Card>
    </TabsContent>
  );
}
