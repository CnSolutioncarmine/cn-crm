import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from '@/hooks/use-toast';
import { Calculator, Download, RefreshCw, Loader2 } from 'lucide-react';
import { exportToExcel } from '@/utils/exportUtils';

const MONTHS = ['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno','Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'];

export function PayrollSummary() {
  const { currentCompany } = useCompanyContext();
  const companyId = currentCompany?.id;
  const queryClient = useQueryClient();

  const currentDate = new Date();
  const [month, setMonth] = useState(currentDate.getMonth() + 1);
  const [year, setYear] = useState(currentDate.getFullYear());

  const { data: summaries = [], isLoading } = useQuery({
    queryKey: ['payroll-summaries', companyId, month, year],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('payroll_summaries')
        .select('*, employees(first_name, last_name, role)')
        .eq('company_id', companyId!)
        .eq('month', month)
        .eq('year', year)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!companyId,
  });

  const generateMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke('generate-payroll', {
        body: { company_id: companyId, month, year },
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['payroll-summaries'] });
      toast({ title: 'Cedolini generati', description: `${data.summaries_created} cedolini elaborati` });
    },
    onError: (err: any) => {
      toast({ title: 'Errore', description: err.message, variant: 'destructive' });
    },
  });

  const handleExport = () => {
    const exportData = summaries.map((s: any) => ({
      'Dipendente': `${(s.employees as any)?.first_name} ${(s.employees as any)?.last_name}`,
      'Ruolo': (s.employees as any)?.role || '',
      'Mese': MONTHS[s.month - 1],
      'Anno': s.year,
      'Ore Lavorate': s.total_hours,
      'Ore Straordinario': s.overtime_hours,
      'Giorni Ferie': s.leave_days,
      'Giorni Malattia': s.sick_days,
      'Ore Permesso': s.permission_hours,
      'Lordo': s.gross_amount,
      'Stato': s.status,
    }));
    exportToExcel(exportData, `cedolini_${MONTHS[month-1]}_${year}`, 'Cedolini');
  };

  const statusColor = (s: string) => {
    switch (s) {
      case 'confermato': return 'default';
      case 'pagato': return 'secondary';
      default: return 'outline';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary/10 rounded-lg">
            <Calculator className="h-5 w-5 text-primary" />
          </div>
          <h2 className="text-xl font-bold">Riepilogo Cedolini</h2>
        </div>
        <div className="flex items-center gap-2">
          <Select value={String(month)} onValueChange={v => setMonth(Number(v))}>
            <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              {MONTHS.map((m, i) => (
                <SelectItem key={i} value={String(i + 1)}>{m}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={String(year)} onValueChange={v => setYear(Number(v))}>
            <SelectTrigger className="w-[100px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              {[2024, 2025, 2026].map(y => (
                <SelectItem key={y} value={String(y)}>{y}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={() => generateMutation.mutate()} disabled={generateMutation.isPending}>
            {generateMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <RefreshCw className="h-4 w-4 mr-2" />}
            Genera
          </Button>
          <Button variant="outline" onClick={handleExport} disabled={!summaries.length}>
            <Download className="h-4 w-4 mr-2" /> Excel
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Dipendente</TableHead>
                <TableHead className="text-right">Ore</TableHead>
                <TableHead className="text-right">Straord.</TableHead>
                <TableHead className="text-right">Ferie</TableHead>
                <TableHead className="text-right">Malattia</TableHead>
                <TableHead className="text-right">Permessi</TableHead>
                <TableHead className="text-right">Lordo</TableHead>
                <TableHead>Stato</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={8} className="text-center py-8"><Loader2 className="h-5 w-5 animate-spin mx-auto" /></TableCell></TableRow>
              ) : summaries.length === 0 ? (
                <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">Nessun dato. Clicca "Genera" per elaborare.</TableCell></TableRow>
              ) : summaries.map((s: any) => (
                <TableRow key={s.id}>
                  <TableCell className="font-medium">{(s.employees as any)?.first_name} {(s.employees as any)?.last_name}</TableCell>
                  <TableCell className="text-right">{s.total_hours}h</TableCell>
                  <TableCell className="text-right">{s.overtime_hours}h</TableCell>
                  <TableCell className="text-right">{s.leave_days}g</TableCell>
                  <TableCell className="text-right">{s.sick_days}g</TableCell>
                  <TableCell className="text-right">{s.permission_hours}h</TableCell>
                  <TableCell className="text-right font-medium">€ {Number(s.gross_amount).toFixed(2)}</TableCell>
                  <TableCell><Badge variant={statusColor(s.status)}>{s.status}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
