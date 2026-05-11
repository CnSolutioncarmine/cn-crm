import { useState } from "react";
import { ArrowLeft, Lock, MapPin, Save, Loader2, Eye, EyeOff, Sun, Moon, Smartphone, RefreshCw, Car, SunMedium } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useAutoTheme } from "@/hooks/useAutoTheme";
import { useDrivingMode } from "@/hooks/useDrivingMode";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { TecnicoDiagnosticsPanel } from "./TecnicoDiagnosticsPanel";
import { TecnicoAppFeedback } from "./TecnicoAppFeedback";
import { useEffect, useState as useReactState } from "react";

interface TecnicoSettingsProps {
  onBack: () => void;
}

export function TecnicoSettings({ onBack }: TecnicoSettingsProps) {
  const { data: employee } = useCurrentEmployee();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  // Address state - init from employee
  const [address, setAddress] = useState(employee?.address || "");
  const [city, setCity] = useState(employee?.city || "");
  const [postalCode, setPostalCode] = useState(employee?.postal_code || "");
  const [province, setProvince] = useState(employee?.province || "");
  const [savingAddress, setSavingAddress] = useState(false);

  // Sync fields when employee loads
  const [initialized, setInitialized] = useState(false);
  if (employee && !initialized) {
    setAddress(employee.address || "");
    setCity(employee.city || "");
    setPostalCode(employee.postal_code || "");
    setProvince(employee.province || "");
    setInitialized(true);
  }

  const handleChangePassword = async () => {
    if (!newPassword || newPassword.length < 6) {
      toast({ title: "Errore", description: "La password deve avere almeno 6 caratteri.", variant: "destructive" });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ title: "Errore", description: "Le password non coincidono.", variant: "destructive" });
      return;
    }

    setSavingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      toast({ title: "Password aggiornata", description: "La tua password è stata cambiata con successo." });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      toast({ title: "Errore", description: err.message || "Impossibile aggiornare la password.", variant: "destructive" });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSaveAddress = async () => {
    if (!employee?.id) return;

    setSavingAddress(true);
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
      setSavingAddress(false);
    }
  };

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={onBack} className="shrink-0">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h2 className="text-lg font-semibold">Impostazioni</h2>
      </div>

      {/* Password Section */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Lock className="h-4 w-4 text-primary" />
            Cambia Password
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs">Nuova password</Label>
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
          <div className="space-y-1.5">
            <Label className="text-xs">Conferma password</Label>
            <Input
              type={showPasswords ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ripeti la nuova password"
            />
          </div>
          <Button
            onClick={handleChangePassword}
            disabled={savingPassword || !newPassword || !confirmPassword}
            className="w-full"
            size="sm"
          >
            {savingPassword ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Lock className="h-4 w-4 mr-2" />}
            Aggiorna Password
          </Button>
        </CardContent>
      </Card>

      {/* Address Section */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <MapPin className="h-4 w-4 text-primary" />
            Indirizzo di Residenza
          </CardTitle>
          <p className="text-xs text-muted-foreground">Sincronizzato con la tua scheda dipendente</p>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs">Indirizzo</Label>
            <Input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Via/Piazza..."
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Città</Label>
              <Input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Città"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">CAP</Label>
              <Input
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                placeholder="CAP"
                maxLength={5}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Provincia</Label>
            <Input
              value={province}
              onChange={(e) => setProvince(e.target.value.toUpperCase())}
              placeholder="Es. MI"
              maxLength={2}
            />
          </div>
          <Button
            onClick={handleSaveAddress}
            disabled={savingAddress}
            className="w-full"
            size="sm"
          >
            {savingAddress ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
            Salva Indirizzo
          </Button>
        </CardContent>
      </Card>

      {/* Auto Theme Section */}
      <AutoThemeCard />

      {/* Driving Mode + Sun Mode */}
      <DrivingAndSunModeCard />

      {/* App Update / Cache Refresh */}
      <AppUpdateCard />

      {/* Diagnostics */}
      <TecnicoDiagnosticsPanel />

      {/* In-app feedback */}
      <TecnicoAppFeedback />

      {/* Info */}
      <p className="text-xs text-muted-foreground text-center px-4">
        Le modifiche all'indirizzo sono visibili anche nella sezione HR del gestionale.
      </p>
    </div>
  );
}

function DrivingAndSunModeCard() {
  const driving = useDrivingMode();
  const [sunMode, setSunMode] = useReactState<boolean>(() =>
    typeof document !== "undefined" && document.documentElement.classList.contains("sun-mode")
  );

  useEffect(() => {
    const root = document.documentElement;
    const stored = localStorage.getItem("tecnico-sun-mode") === "1";
    if (stored) {
      root.classList.add("sun-mode");
      setSunMode(true);
    }
  }, []);

  const toggleSun = (v: boolean) => {
    setSunMode(v);
    const root = document.documentElement;
    if (v) root.classList.add("sun-mode");
    else root.classList.remove("sun-mode");
    try {
      localStorage.setItem("tecnico-sun-mode", v ? "1" : "0");
    } catch {}
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Car className="h-4 w-4 text-primary" />
          Modalità Mobilità
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Funzionalità per uso in viaggio e all'esterno.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Car className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-sm font-medium">Modalità Guida</p>
              <p className="text-[10px] text-muted-foreground">
                UI semplificata sopra i 25 km/h
              </p>
            </div>
          </div>
          <Switch checked={driving.enabled} onCheckedChange={driving.setEnabled} />
        </div>
        <Separator />
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <SunMedium className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-sm font-medium">Modalità Sole</p>
              <p className="text-[10px] text-muted-foreground">
                Alto contrasto per uso esterno
              </p>
            </div>
          </div>
          <Switch checked={sunMode} onCheckedChange={toggleSun} />
        </div>
        <Separator />
        <GpsTrackingToggle />
      </CardContent>
    </Card>
  );
}

import { useTechnicianGPS } from "@/contexts/TechnicianGPSContext";

function GpsTrackingToggle() {
  const gps = useTechnicianGPS();
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2">
        <MapPin className="h-4 w-4 text-muted-foreground" />
        <div>
          <p className="text-sm font-medium">Tracking posizione di servizio</p>
          <p className="text-[10px] text-muted-foreground">
            Condivisa col team durante il turno · cancellata dopo 90 giorni
          </p>
        </div>
      </div>
      <Switch checked={gps.enabled} onCheckedChange={gps.setEnabled} />
    </div>
  );
}

function AutoThemeCard() {
  const { mode, setMode, currentTheme, sensorSupported } = useAutoTheme();

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          {currentTheme === 'dark' ? <Moon className="h-4 w-4 text-primary" /> : <Sun className="h-4 w-4 text-primary" />}
          Tema Automatico
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Passa automaticamente al tema scuro in base all'orario o al sensore di luce
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Moon className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-sm font-medium">Per orario</p>
              <p className="text-[10px] text-muted-foreground">Scuro dalle 20:00 alle 06:00</p>
            </div>
          </div>
          <Switch
            checked={mode === 'time'}
            onCheckedChange={(checked) => setMode(checked ? 'time' : 'manual')}
          />
        </div>
        <Separator />
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-sm font-medium">Per sensore luce</p>
              <p className="text-[10px] text-muted-foreground">
                {sensorSupported ? 'Usa il sensore di luminosità ambientale' : 'Segue le preferenze di sistema'}
              </p>
            </div>
          </div>
          <Switch
            checked={mode === 'sensor'}
            onCheckedChange={(checked) => setMode(checked ? 'sensor' : 'manual')}
          />
        </div>
      </CardContent>
    </Card>
  );
}

function AppUpdateCard() {
  const { toast } = useToast();
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      // 1) Svuota tutte le Cache API (assets pre-cachati, immagini, ecc.)
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }

      // 2) Disinstalla service worker (forza il prossimo caricamento dalla rete)
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }

      // 3) Pulisci storage locale dell'app (mantieni la sessione auth)
      try {
        const authKeys: { k: string; v: string }[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (!k) continue;
          if (k.startsWith("sb-") || k.includes("supabase.auth")) {
            authKeys.push({ k, v: localStorage.getItem(k) ?? "" });
          }
        }
        localStorage.clear();
        sessionStorage.clear();
        // Ripristina la sessione auth
        authKeys.forEach(({ k, v }) => localStorage.setItem(k, v));
      } catch {
        // ignore
      }

      toast({
        title: "Cache pulita",
        description: "L'app verrà ricaricata con l'ultima versione.",
      });

      // 4) Reload forzato dopo breve attesa per mostrare il toast
      setTimeout(() => {
        // location.reload() è sufficiente: il browser scaricherà i nuovi asset
        window.location.reload();
      }, 800);
    } catch (err: any) {
      toast({
        title: "Errore",
        description: err?.message || "Impossibile pulire la cache.",
        variant: "destructive",
      });
      setRefreshing(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <RefreshCw className="h-4 w-4 text-primary" />
          Aggiornamento App
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Se non vedi le ultime modifiche o l'app si comporta in modo strano,
          pulisci la cache e ricarica. La sessione di accesso resta attiva.
        </p>
      </CardHeader>
      <CardContent>
        <Button
          onClick={handleRefresh}
          disabled={refreshing}
          className="w-full"
          variant="outline"
          size="sm"
        >
          {refreshing ? (
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
          ) : (
            <RefreshCw className="h-4 w-4 mr-2" />
          )}
          Pulisci cache e ricarica
        </Button>
      </CardContent>
    </Card>
  );
}
