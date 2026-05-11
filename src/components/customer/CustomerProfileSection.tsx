import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { User, Lock, Building2, Mail, Loader2 } from 'lucide-react';

interface CustomerProfileSectionProps {
  customer: {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    client_id: string;
    clients?: { company_name: string };
  };
}

export function CustomerProfileSection({ customer }: CustomerProfileSectionProps) {
  const [firstName, setFirstName] = useState(customer.first_name);
  const [lastName, setLastName] = useState(customer.last_name);
  const [saving, setSaving] = useState(false);
  
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  const handleSaveProfile = async () => {
    setSaving(true);
    try {
      const { error } = await supabase
        .from('customer_users')
        .update({ first_name: firstName, last_name: lastName })
        .eq('id', customer.id);
      
      if (error) throw error;
      toast.success('Profilo aggiornato');
    } catch {
      toast.error('Errore nel salvataggio');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async () => {
    if (newPassword !== confirmPassword) {
      toast.error('Le password non coincidono');
      return;
    }
    if (newPassword.length < 6) {
      toast.error('La password deve avere almeno 6 caratteri');
      return;
    }
    
    setChangingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      toast.success('Password aggiornata');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch {
      toast.error('Errore nel cambio password');
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Personal Info */}
      <Card>
        <CardHeader className="p-3 sm:p-4 pb-2">
          <CardTitle className="text-sm sm:text-base flex items-center gap-2">
            <User className="h-4 w-4 text-primary" />
            Dati Personali
          </CardTitle>
          <CardDescription className="text-[10px] sm:text-xs">Modifica le tue informazioni</CardDescription>
        </CardHeader>
        <CardContent className="p-3 sm:p-4 pt-0 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Nome</Label>
              <Input value={firstName} onChange={e => setFirstName(e.target.value)} className="h-8 text-sm" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Cognome</Label>
              <Input value={lastName} onChange={e => setLastName(e.target.value)} className="h-8 text-sm" />
            </div>
          </div>
          
          <div className="space-y-1">
            <Label className="text-xs flex items-center gap-1">
              <Mail className="h-3 w-3" /> Email
            </Label>
            <Input value={customer.email} disabled className="h-8 text-sm bg-muted" />
          </div>
          
          <div className="space-y-1">
            <Label className="text-xs flex items-center gap-1">
              <Building2 className="h-3 w-3" /> Azienda
            </Label>
            <Input value={customer.clients?.company_name || ''} disabled className="h-8 text-sm bg-muted" />
          </div>

          <Button size="sm" onClick={handleSaveProfile} disabled={saving} className="w-full sm:w-auto">
            {saving && <Loader2 className="h-3 w-3 mr-1 animate-spin" />}
            Salva Modifiche
          </Button>
        </CardContent>
      </Card>

      {/* Change Password */}
      <Card>
        <CardHeader className="p-3 sm:p-4 pb-2">
          <CardTitle className="text-sm sm:text-base flex items-center gap-2">
            <Lock className="h-4 w-4 text-primary" />
            Cambia Password
          </CardTitle>
        </CardHeader>
        <CardContent className="p-3 sm:p-4 pt-0 space-y-3">
          <div className="space-y-1">
            <Label className="text-xs">Nuova Password</Label>
            <Input 
              type="password" 
              value={newPassword} 
              onChange={e => setNewPassword(e.target.value)} 
              className="h-8 text-sm"
              placeholder="Min. 6 caratteri"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Conferma Password</Label>
            <Input 
              type="password" 
              value={confirmPassword} 
              onChange={e => setConfirmPassword(e.target.value)} 
              className="h-8 text-sm"
              placeholder="Ripeti la nuova password"
            />
          </div>
          <Button 
            size="sm" 
            variant="outline"
            onClick={handleChangePassword} 
            disabled={changingPassword || !newPassword}
            className="w-full sm:w-auto"
          >
            {changingPassword && <Loader2 className="h-3 w-3 mr-1 animate-spin" />}
            Aggiorna Password
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
