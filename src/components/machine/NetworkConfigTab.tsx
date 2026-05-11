import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useMachineNetworkConfig } from "@/hooks/useMachineNetworkConfig";
import { Globe, Save, Eye, EyeOff, KeyRound } from "lucide-react";

export function NetworkConfigTab({ machineId }: { machineId: string }) {
  const { config, isLoading, saveConfig, isSaving } = useMachineNetworkConfig(machineId);
  const [showPasswords, setShowPasswords] = useState(false);
  const [form, setForm] = useState({
    wan_ip: '', lan_ip: '', gateway: '', dns_primary: '', dns_secondary: '',
    firmware_version: '', remote_access_type: '', remote_access_details: '',
    device_default_user: '', device_default_password: '',
    device_changed_user: '', device_changed_password: '',
  });

  useEffect(() => {
    if (config) {
      setForm({
        wan_ip: config.wan_ip || '',
        lan_ip: config.lan_ip || '',
        gateway: config.gateway || '',
        dns_primary: config.dns_primary || '',
        dns_secondary: config.dns_secondary || '',
        firmware_version: config.firmware_version || '',
        remote_access_type: config.remote_access_type || '',
        remote_access_details: config.remote_access_details || '',
        device_default_user: config.device_default_user || '',
        device_default_password: config.device_default_password || '',
        device_changed_user: config.device_changed_user || '',
        device_changed_password: config.device_changed_password || '',
      });
    }
  }, [config]);

  if (isLoading) return <Skeleton className="h-64" />;

  const handleSave = () => saveConfig(form);
  const update = (field: string, value: string) => setForm(prev => ({ ...prev, [field]: value }));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold flex items-center gap-2"><Globe className="h-5 w-5" /> Configurazione Rete</h3>
        <Button onClick={handleSave} disabled={isSaving} size="sm"><Save className="h-3 w-3 mr-1" /> Salva</Button>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {/* Credentials Card */}
        <Card className="md:col-span-2">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm flex items-center gap-2"><KeyRound className="h-4 w-4" /> Credenziali Dispositivo</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setShowPasswords(!showPasswords)}>
                {showPasswords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">Credenziali Default</p>
                <div className="grid grid-cols-2 gap-2">
                  <div><Label className="text-xs">Utente</Label><Input value={form.device_default_user} onChange={e => update('device_default_user', e.target.value)} placeholder="admin" className="h-8 text-sm" /></div>
                  <div><Label className="text-xs">Password</Label><Input type={showPasswords ? "text" : "password"} value={form.device_default_password} onChange={e => update('device_default_password', e.target.value)} placeholder="••••" className="h-8 text-sm" /></div>
                </div>
              </div>
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">Credenziali Modificate</p>
                <div className="grid grid-cols-2 gap-2">
                  <div><Label className="text-xs">Utente</Label><Input value={form.device_changed_user} onChange={e => update('device_changed_user', e.target.value)} placeholder="" className="h-8 text-sm" /></div>
                  <div><Label className="text-xs">Password</Label><Input type={showPasswords ? "text" : "password"} value={form.device_changed_password} onChange={e => update('device_changed_password', e.target.value)} placeholder="" className="h-8 text-sm" /></div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-sm">Indirizzamento</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div><Label className="text-xs">IP WAN</Label><Input value={form.wan_ip} onChange={e => update('wan_ip', e.target.value)} placeholder="203.0.113.1" className="h-8 text-sm font-mono" /></div>
            <div><Label className="text-xs">IP LAN</Label><Input value={form.lan_ip} onChange={e => update('lan_ip', e.target.value)} placeholder="192.168.1.1" className="h-8 text-sm font-mono" /></div>
            <div><Label className="text-xs">Gateway</Label><Input value={form.gateway} onChange={e => update('gateway', e.target.value)} placeholder="192.168.1.254" className="h-8 text-sm font-mono" /></div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-sm">DNS & Firmware</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div><Label className="text-xs">DNS Primario</Label><Input value={form.dns_primary} onChange={e => update('dns_primary', e.target.value)} placeholder="8.8.8.8" className="h-8 text-sm font-mono" /></div>
            <div><Label className="text-xs">DNS Secondario</Label><Input value={form.dns_secondary} onChange={e => update('dns_secondary', e.target.value)} placeholder="8.8.4.4" className="h-8 text-sm font-mono" /></div>
            <div><Label className="text-xs">Versione Firmware</Label><Input value={form.firmware_version} onChange={e => update('firmware_version', e.target.value)} placeholder="v7.2.1" className="h-8 text-sm" /></div>
          </CardContent>
        </Card>
        <Card className="md:col-span-2">
          <CardHeader className="pb-3"><CardTitle className="text-sm">Accesso Remoto</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div><Label className="text-xs">Tipo Accesso</Label><Input value={form.remote_access_type} onChange={e => update('remote_access_type', e.target.value)} placeholder="VPN, SSH, HTTPS..." className="h-8 text-sm" /></div>
            <div><Label className="text-xs">Dettagli</Label><Textarea value={form.remote_access_details} onChange={e => update('remote_access_details', e.target.value)} placeholder="URL, porta, configurazione VPN..." className="text-sm" rows={3} /></div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
