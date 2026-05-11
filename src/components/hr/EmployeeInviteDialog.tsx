import React, { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Loader2, Mail, UserPlus } from 'lucide-react';
import type { Employee } from '@/hooks/useEmployees';

interface EmployeeInviteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employee: Employee | null;
  onSuccess?: () => void;
}

export function EmployeeInviteDialog({
  open,
  onOpenChange,
  employee,
  onSuccess,
}: EmployeeInviteDialogProps) {
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('user');
  const [makeTechnician, setMakeTechnician] = useState(false);
  const [sending, setSending] = useState(false);

  // Pre-fill email when employee changes
  React.useEffect(() => {
    if (employee) {
      setEmail(employee.work_email || employee.personal_email || '');
      setRole('user');
      setMakeTechnician(
        (employee as any).is_technician === true || employee.company_role === 'tecnico'
      );
    }
  }, [employee]);

  const handleSend = async () => {
    if (!employee) return;

    if (!email || !email.includes('@')) {
      toast({
        title: 'Email non valida',
        description: 'Inserisci un indirizzo email valido.',
        variant: 'destructive',
      });
      return;
    }

    setSending(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session) {
        throw new Error('Sessione scaduta. Effettua nuovamente il login.');
      }

      const response = await supabase.functions.invoke('send-employee-invitation', {
        body: {
          employeeId: employee.id,
          email,
          role,
          makeTechnician,
        },
      });

      if (response.error) {
        throw new Error(response.error.message || 'Errore durante l\'invio');
      }

      if (response.data?.error) {
        throw new Error(response.data.error);
      }

      toast({
        title: 'Invito inviato!',
        description: `Un'email di invito è stata inviata a ${email}`,
      });

      onSuccess?.();
      onOpenChange(false);
    } catch (error: any) {
      console.error('Error sending invitation:', error);
      toast({
        title: 'Errore',
        description: error.message || 'Impossibile inviare l\'invito.',
        variant: 'destructive',
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5" />
            Invita Dipendente
          </DialogTitle>
          <DialogDescription>
            Invia un invito a {employee?.first_name} {employee?.last_name} per creare il suo account.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="inviteEmail">Email di invito</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="inviteEmail"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@esempio.it"
                className="pl-10"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              L'invito verrà inviato a questo indirizzo email.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="role">Ruolo nel sistema</Label>
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger id="role">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="user">Utente standard</SelectItem>
                <SelectItem value="hr">HR</SelectItem>
                <SelectItem value="commerciale">Commerciale</SelectItem>
                <SelectItem value="admin">Amministratore</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Determina i permessi che l'utente avrà nel sistema.
            </p>
          </div>

          <div className="flex items-start gap-3 rounded-md border p-3 bg-muted/30">
            <input
              id="makeTechnician"
              type="checkbox"
              checked={makeTechnician}
              onChange={(e) => setMakeTechnician(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-input accent-primary cursor-pointer"
            />
            <div className="space-y-1">
              <Label htmlFor="makeTechnician" className="cursor-pointer">
                È un tecnico
              </Label>
              <p className="text-xs text-muted-foreground">
                Imposta il ruolo aziendale a "Tecnico" e abilita l'accesso all'app Tecnico
                (interventi, planning, ticket assegnati).
              </p>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={sending}>
            Annulla
          </Button>
          <Button onClick={handleSend} disabled={sending || !email}>
            {sending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                Invio in corso...
              </>
            ) : (
              <>
                <Mail className="h-4 w-4 mr-2" />
                Invia Invito
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
