import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { format, subMonths, startOfMonth, endOfMonth } from 'date-fns';
import { it } from 'date-fns/locale';
import { Loader2, TrendingUp } from 'lucide-react';

interface Contract {
  id: string;
  contract_number: string;
  machine_id: string | null;
  included_copies_bw: number | null;
  included_copies_color: number | null;
  machines?: { brand: string; model: string } | null;
}

interface CustomerConsumptionHistoryProps {
  clientId: string;
  contracts: Contract[];
}

interface MonthlyData {
  month: string;
  copie_bn: number;
  copie_colore: number;
  incluse_bn: number;
  incluse_colore: number;
}

export function CustomerConsumptionHistory({ clientId, contracts }: CustomerConsumptionHistoryProps) {
  const [selectedContract, setSelectedContract] = useState<string>('');
  const [data, setData] = useState<MonthlyData[]>([]);
  const [loading, setLoading] = useState(false);

  const activeContracts = contracts.filter(c => c.machine_id);

  useEffect(() => {
    if (activeContracts.length > 0 && !selectedContract) {
      setSelectedContract(activeContracts[0].id);
    }
  }, [activeContracts.length]);

  useEffect(() => {
    if (!selectedContract) return;
    const contract = contracts.find(c => c.id === selectedContract);
    if (!contract?.machine_id) return;

    const loadHistory = async () => {
      setLoading(true);
      const months: MonthlyData[] = [];
      const now = new Date();

      for (let i = 5; i >= 0; i--) {
        const monthDate = subMonths(now, i);
        const start = format(startOfMonth(monthDate), 'yyyy-MM-dd');
        const end = format(endOfMonth(monthDate), 'yyyy-MM-dd');

        const { data: readings } = await supabase
          .from('meter_readings')
          .select('delta_bw, delta_color')
          .eq('machine_id', contract.machine_id!)
          .gte('reading_date', start)
          .lte('reading_date', end);

        const totalBw = readings?.reduce((sum, r) => sum + (r.delta_bw || 0), 0) || 0;
        const totalColor = readings?.reduce((sum, r) => sum + (r.delta_color || 0), 0) || 0;

        months.push({
          month: format(monthDate, 'MMM yy', { locale: it }),
          copie_bn: totalBw,
          copie_colore: totalColor,
          incluse_bn: contract.included_copies_bw || 0,
          incluse_colore: contract.included_copies_color || 0,
        });
      }

      setData(months);
      setLoading(false);
    };

    loadHistory();
  }, [selectedContract]);

  const contract = contracts.find(c => c.id === selectedContract);

  return (
    <Card>
      <CardHeader className="p-3 sm:p-4 pb-2">
        <div className="flex items-center justify-between gap-2">
          <div>
            <CardTitle className="text-sm sm:text-base flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" />
              Storico Consumi
            </CardTitle>
            <CardDescription className="text-[10px] sm:text-xs">Andamento copie ultimi 6 mesi</CardDescription>
          </div>
          {activeContracts.length > 1 && (
            <Select value={selectedContract} onValueChange={setSelectedContract}>
              <SelectTrigger className="w-[180px] h-8 text-xs">
                <SelectValue placeholder="Contratto" />
              </SelectTrigger>
              <SelectContent>
                {activeContracts.map(c => (
                  <SelectItem key={c.id} value={c.id} className="text-xs">
                    {c.contract_number} {c.machines ? `- ${c.machines.brand}` : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </CardHeader>
      <CardContent className="p-3 sm:p-4 pt-0">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : data.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-8">Nessun dato disponibile</p>
        ) : (
          <>
            {/* Summary badges */}
            {contract && (
              <div className="flex gap-2 mb-3 flex-wrap">
                <Badge variant="outline" className="text-[10px]">
                  Incluse B/N: {contract.included_copies_bw || 0}/mese
                </Badge>
                <Badge variant="outline" className="text-[10px]">
                  Incluse Colore: {contract.included_copies_color || 0}/mese
                </Badge>
              </div>
            )}
            <div className="h-[250px] sm:h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} margin={{ top: 5, right: 5, left: -15, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                  <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip 
                    contentStyle={{ fontSize: 11 }}
                    formatter={(value: number, name: string) => {
                      const labels: Record<string, string> = {
                        copie_bn: 'Copie B/N',
                        copie_colore: 'Copie Colore',
                      };
                      return [value.toLocaleString(), labels[name] || name];
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  <Bar dataKey="copie_bn" name="Copie B/N" fill="hsl(var(--primary))" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="copie_colore" name="Copie Colore" fill="hsl(var(--accent))" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
