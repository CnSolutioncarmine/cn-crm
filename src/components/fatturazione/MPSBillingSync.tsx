import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/hooks/use-toast';
import { Printer, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';

export function MPSBillingSync() {
  const { currentCompany } = useCompanyContext();
  const companyId = currentCompany?.id;

  const now = new Date();
  const [periodFrom, setPeriodFrom] = useState(
    new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().split('T')[0]
  );
  const [periodTo, setPeriodTo] = useState(
    new Date(now.getFullYear(), now.getMonth(), 0).toISOString().split('T')[0]
  );

  const syncMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke('mps-billing-sync', {
        body: { company_id: companyId, period_from: periodFrom, period_to: periodTo },
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      toast({
        title: 'Fatturazione eccedenze completata',
        description: `${data.invoices_created} fatture bozza create su ${data.contracts_processed} contratti`,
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
          <Printer className="h-5 w-5" />
          Genera Fatture Eccedenze MPS
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Analizza le letture contatori e genera automaticamente fatture bozza per le eccedenze copie 
          rispetto alle copie incluse nel contratto.
        </p>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Periodo da</Label>
            <Input type="date" value={periodFrom} onChange={e => setPeriodFrom(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Periodo a</Label>
            <Input type="date" value={periodTo} onChange={e => setPeriodTo(e.target.value)} />
          </div>
        </div>

        {syncMutation.isSuccess && syncMutation.data && (
          <div className="p-4 bg-green-50 dark:bg-green-950/20 rounded-lg border border-green-200 dark:border-green-800">
            <div className="flex items-center gap-2 text-green-700 dark:text-green-400">
              <CheckCircle2 className="h-5 w-5" />
              <span className="font-medium">Completato</span>
            </div>
            <p className="text-sm mt-1">
              {syncMutation.data.invoices_created} fatture create • {syncMutation.data.contracts_processed} contratti analizzati
            </p>
            {syncMutation.data.errors?.length > 0 && (
              <div className="mt-2 text-xs text-orange-600">
                <AlertCircle className="h-3 w-3 inline mr-1" />
                {syncMutation.data.errors.length} errori durante l'elaborazione
              </div>
            )}
          </div>
        )}

        <Button onClick={() => syncMutation.mutate()} disabled={syncMutation.isPending} className="w-full">
          {syncMutation.isPending ? (
            <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Elaborazione in corso...</>
          ) : (
            <><Printer className="h-4 w-4 mr-2" /> Genera Fatture Eccedenze</>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
