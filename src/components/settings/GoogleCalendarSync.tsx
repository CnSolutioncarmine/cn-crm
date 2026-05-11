import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/hooks/use-toast';
import { Calendar, Loader2, CheckCircle2, ExternalLink } from 'lucide-react';

interface Props {
  employeeId?: string;
}

export function GoogleCalendarSync({ employeeId }: Props) {
  const { currentCompany } = useCompanyContext();
  const companyId = currentCompany?.id;
  const [calendarId, setCalendarId] = useState('primary');
  const [daysAhead, setDaysAhead] = useState(14);

  const syncMutation = useMutation({
    mutationFn: async () => {
      if (!employeeId) throw new Error('Selezionare un dipendente');
      const { data, error } = await supabase.functions.invoke('google-calendar-sync', {
        body: { employee_id: employeeId, company_id: companyId, calendar_id: calendarId, days_ahead: daysAhead },
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      if (!data.success) {
        toast({ title: 'Configurazione richiesta', description: data.message, variant: 'destructive' });
        return;
      }
      toast({
        title: 'Sincronizzazione completata',
        description: `${data.events_created} eventi creati su Google Calendar`,
      });
    },
    onError: (err: any) => {
      toast({ title: 'Errore', description: err.message, variant: 'destructive' });
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Calendar className="h-5 w-5" />
          Sincronizzazione Google Calendar
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Esporta i ticket schedulati del tecnico verso Google Calendar per una gestione integrata degli appuntamenti.
        </p>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>ID Calendario</Label>
            <Input value={calendarId} onChange={e => setCalendarId(e.target.value)} placeholder="primary" />
          </div>
          <div className="space-y-2">
            <Label>Giorni avanti</Label>
            <Input type="number" value={daysAhead} onChange={e => setDaysAhead(Number(e.target.value))} min={1} max={60} />
          </div>
        </div>

        {syncMutation.isSuccess && syncMutation.data?.success && (
          <div className="p-3 bg-green-50 dark:bg-green-950/20 rounded-lg border border-green-200 dark:border-green-800 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-600" />
            <span className="text-sm text-green-700 dark:text-green-400">
              {syncMutation.data.events_created} eventi sincronizzati
            </span>
          </div>
        )}

        <Button onClick={() => syncMutation.mutate()} disabled={syncMutation.isPending || !employeeId} className="w-full">
          {syncMutation.isPending ? (
            <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Sincronizzazione...</>
          ) : (
            <><Calendar className="h-4 w-4 mr-2" /> Sincronizza Calendario</>
          )}
        </Button>

        {!employeeId && (
          <p className="text-xs text-muted-foreground text-center">Selezionare un dipendente per abilitare la sincronizzazione</p>
        )}
      </CardContent>
    </Card>
  );
}
