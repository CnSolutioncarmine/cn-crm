import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useFirewallCredentials, ACCESS_TYPE_LABELS, generateSecurePassword, FirewallAccessType } from "@/hooks/useFirewallCredentials";
import { Plus, Eye, EyeOff, RefreshCw, Trash2, Save, ShieldCheck, KeyRound, User, UserCheck } from "lucide-react";
import { cn } from "@/lib/utils";

const accessIcons: Record<FirewallAccessType, React.ElementType> = {
  a1_admin_cn: ShieldCheck,
  a2_admin_tech: KeyRound,
  a3_admin_client: User,
  a4_readonly_client: UserCheck,
};

const accessColors: Record<FirewallAccessType, string> = {
  a1_admin_cn: 'border-blue-500/30 bg-blue-500/5',
  a2_admin_tech: 'border-orange-500/30 bg-orange-500/5',
  a3_admin_client: 'border-green-500/30 bg-green-500/5',
  a4_readonly_client: 'border-purple-500/30 bg-purple-500/5',
};

interface CredentialFormState {
  id?: string;
  access_type: FirewallAccessType;
  username: string;
  password: string;
  ip_restriction: string;
  mfa_enabled: boolean;
  custody_method: string;
  technician_name: string;
  notes: string;
}

export function FirewallAccessTab({ machineId }: { machineId: string }) {
  const { credentials, isLoading, upsertCredential, deleteCredential, isSaving } = useFirewallCredentials(machineId);
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<CredentialFormState | null>(null);

  if (isLoading) return <Skeleton className="h-64" />;

  const accessTypes: FirewallAccessType[] = ['a1_admin_cn', 'a2_admin_tech', 'a3_admin_client', 'a4_readonly_client'];

  const handleAdd = (type: FirewallAccessType) => {
    const config = ACCESS_TYPE_LABELS[type];
    setFormData({
      access_type: type,
      username: '',
      password: config.autoPassword ? generateSecurePassword() : '',
      ip_restriction: '',
      mfa_enabled: false,
      custody_method: type === 'a3_admin_client' ? 'busta_chiusa' : '',
      technician_name: '',
      notes: '',
    });
    setEditingId('new');
  };

  const handleEdit = (cred: any) => {
    setFormData({
      id: cred.id,
      access_type: cred.access_type,
      username: cred.username,
      password: cred.password,
      ip_restriction: cred.ip_restriction || '',
      mfa_enabled: cred.mfa_enabled,
      custody_method: cred.custody_method || '',
      technician_name: cred.technician_name || '',
      notes: cred.notes || '',
    });
    setEditingId(cred.id);
  };

  const handleSave = () => {
    if (!formData) return;
    upsertCredential({ ...formData, machine_id: machineId });
    setEditingId(null);
    setFormData(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Accessi Firewall</h3>
      </div>

      {accessTypes.map(type => {
        const config = ACCESS_TYPE_LABELS[type];
        const Icon = accessIcons[type];
        const typeCreds = credentials.filter(c => c.access_type === type);

        return (
          <Card key={type} className={cn("border", accessColors[type])}>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Icon className="h-5 w-5" />
                  <div>
                    <CardTitle className="text-sm">{config.label}</CardTitle>
                    <CardDescription className="text-xs">{config.description}</CardDescription>
                  </div>
                </div>
                <Button size="sm" variant="outline" onClick={() => handleAdd(type)}>
                  <Plus className="h-3 w-3 mr-1" /> Aggiungi
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {typeCreds.length === 0 && editingId !== 'new' && (
                <p className="text-xs text-muted-foreground italic">Nessun accesso configurato</p>
              )}
              {typeCreds.map(cred => (
                editingId === cred.id ? (
                  <CredentialForm key={cred.id} data={formData!} onChange={setFormData} onSave={handleSave} onCancel={() => { setEditingId(null); setFormData(null); }} isSaving={isSaving} accessType={type} />
                ) : (
                  <div key={cred.id} className="flex items-center gap-3 p-3 rounded-lg border bg-background">
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-medium">{cred.username}</span>
                        {cred.technician_name && <Badge variant="outline" className="text-xs">{cred.technician_name}</Badge>}
                        {cred.mfa_enabled && <Badge className="text-xs bg-green-600">MFA</Badge>}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-muted-foreground">
                          {showPasswords[cred.id] ? cred.password : '••••••••••••'}
                        </span>
                        <Button size="icon" variant="ghost" className="h-5 w-5" onClick={() => setShowPasswords(p => ({ ...p, [cred.id]: !p[cred.id] }))}>
                          {showPasswords[cred.id] ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                        </Button>
                      </div>
                      {cred.ip_restriction && <p className="text-xs text-muted-foreground">IP: {cred.ip_restriction}</p>}
                    </div>
                    <div className="flex gap-1">
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => handleEdit(cred)}><Save className="h-3 w-3" /></Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => deleteCredential(cred.id)}><Trash2 className="h-3 w-3" /></Button>
                    </div>
                  </div>
                )
              ))}
              {editingId === 'new' && formData?.access_type === type && (
                <CredentialForm data={formData} onChange={setFormData} onSave={handleSave} onCancel={() => { setEditingId(null); setFormData(null); }} isSaving={isSaving} accessType={type} />
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

function CredentialForm({ data, onChange, onSave, onCancel, isSaving, accessType }: {
  data: CredentialFormState;
  onChange: (d: CredentialFormState) => void;
  onSave: () => void;
  onCancel: () => void;
  isSaving: boolean;
  accessType: FirewallAccessType;
}) {
  const config = ACCESS_TYPE_LABELS[accessType];

  return (
    <div className="p-3 rounded-lg border-2 border-dashed space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {(accessType === 'a1_admin_cn' || accessType === 'a2_admin_tech') && (
          <div>
            <Label className="text-xs">Nome Tecnico</Label>
            <Input value={data.technician_name} onChange={e => onChange({ ...data, technician_name: e.target.value })} placeholder="Nome e cognome" className="h-8 text-sm" />
          </div>
        )}
        <div>
          <Label className="text-xs">Username</Label>
          <Input value={data.username} onChange={e => onChange({ ...data, username: e.target.value })} placeholder="admin@firewall" className="h-8 text-sm font-mono" />
        </div>
        <div>
          <Label className="text-xs">Password</Label>
          <div className="flex gap-1">
            <Input value={data.password} onChange={e => onChange({ ...data, password: e.target.value })} className="h-8 text-sm font-mono" readOnly={config.autoPassword} />
            {config.autoPassword && (
              <Button size="icon" variant="outline" className="h-8 w-8 shrink-0" onClick={() => onChange({ ...data, password: generateSecurePassword() })}>
                <RefreshCw className="h-3 w-3" />
              </Button>
            )}
          </div>
        </div>
        <div>
          <Label className="text-xs">Restrizione IP</Label>
          <Input value={data.ip_restriction} onChange={e => onChange({ ...data, ip_restriction: e.target.value })} placeholder="192.168.1.0/24" className="h-8 text-sm font-mono" />
        </div>
        {accessType === 'a3_admin_client' && (
          <div>
            <Label className="text-xs">Metodo Custodia</Label>
            <Select value={data.custody_method} onValueChange={v => onChange({ ...data, custody_method: v })}>
              <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="busta_chiusa">Busta chiusa</SelectItem>
                <SelectItem value="escrow_digitale">Escrow digitale</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
      </div>
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <Switch checked={data.mfa_enabled} onCheckedChange={v => onChange({ ...data, mfa_enabled: v })} />
          <Label className="text-xs">MFA Abilitato</Label>
        </div>
      </div>
      <div>
        <Label className="text-xs">Note</Label>
        <Input value={data.notes} onChange={e => onChange({ ...data, notes: e.target.value })} placeholder="Note aggiuntive..." className="h-8 text-sm" />
      </div>
      <div className="flex gap-2 justify-end">
        <Button size="sm" variant="outline" onClick={onCancel}>Annulla</Button>
        <Button size="sm" onClick={onSave} disabled={isSaving || !data.username}>Salva</Button>
      </div>
    </div>
  );
}
