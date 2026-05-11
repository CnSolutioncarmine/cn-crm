import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, BarChart, Bar, AreaChart, Area, ReferenceLine } from 'recharts';
import { format, subMonths, startOfMonth, endOfMonth, subDays } from 'date-fns';
import { it } from 'date-fns/locale';
import { Loader2, Activity, Droplets, TrendingDown, Calculator } from 'lucide-react';

interface Machine {
  id: string;
  brand: string;
  model: string;
  serial_number: string;
}

interface CustomerCounterHistoryProps {
  machines: Machine[];
}

interface ReadingData {
  date: string;
  raw_date: string;
  counter_bw: number;
  counter_color: number;
  delta_bw: number;
  delta_color: number;
}

interface TonerDailyData {
  date: string;
  toner_black: number | null;
  toner_cyan: number | null;
  toner_magenta: number | null;
  toner_yellow: number | null;
}

interface TonerMonthlyData {
  month: string;
  avg_black: number;
  avg_cyan: number;
  avg_magenta: number;
  avg_yellow: number;
}

interface TonerCoverage {
  color: string;
  label: string;
  currentLevel: number;
  consumptionPerDay: number; // % consumed per day
  pagesPerPercent: number; // pages per 1% of toner
  estimatedPagesRemaining: number;
  estimatedDaysRemaining: number;
  coveragePerPage: number; // % toner used per page (lower = better)
}

// Calculates toner coverage: how many pages/days remaining based on consumption rate
function calculateTonerCoverage(
  tonerReadings: { reading_at: string; toner_black: number | null; toner_cyan: number | null; toner_magenta: number | null; toner_yellow: number | null; counter_mono: number | null; counter_color: number | null }[]
): TonerCoverage[] {
  if (tonerReadings.length < 2) return [];

  const colors = [
    { key: 'toner_black' as const, counterKey: 'both' as const, label: 'Nero', color: '#1a1a1a' },
    { key: 'toner_cyan' as const, counterKey: 'counter_color' as const, label: 'Ciano', color: '#06b6d4' },
    { key: 'toner_magenta' as const, counterKey: 'counter_color' as const, label: 'Magenta', color: '#ec4899' },
    { key: 'toner_yellow' as const, counterKey: 'counter_color' as const, label: 'Giallo', color: '#eab308' },
  ];

  const results: TonerCoverage[] = [];

  for (const c of colors) {
    // Filter readings where toner level exists
    const validReadings = tonerReadings.filter(r => r[c.key] != null && r[c.key]! > 0);
    if (validReadings.length < 2) continue;

    const first = validReadings[0];
    const last = validReadings[validReadings.length - 1];
    const firstLevel = first[c.key]!;
    const lastLevel = last[c.key]!;
    const tonerDrop = firstLevel - lastLevel;

    // If toner went UP, it was replaced - find the last reset point
    // Look for jumps > 20% upward to detect replacements
    let startIdx = 0;
    for (let i = 1; i < validReadings.length; i++) {
      const prev = validReadings[i - 1][c.key]!;
      const curr = validReadings[i][c.key]!;
      if (curr - prev > 20) {
        startIdx = i; // reset detected, start from here
      }
    }

    const effectiveFirst = validReadings[startIdx];
    const effectiveLast = validReadings[validReadings.length - 1];
    const effectiveDrop = effectiveFirst[c.key]! - effectiveLast[c.key]!;

    if (effectiveDrop <= 0) continue; // no meaningful consumption

    const daysDiff = Math.max(1, (new Date(effectiveLast.reading_at).getTime() - new Date(effectiveFirst.reading_at).getTime()) / (1000 * 60 * 60 * 24));
    const consumptionPerDay = effectiveDrop / daysDiff;

    // Calculate pages printed in same period
    let totalPages = 0;
    if (c.counterKey === 'both') {
      const firstMono = effectiveFirst.counter_mono || 0;
      const lastMono = effectiveLast.counter_mono || 0;
      const firstColor = effectiveFirst.counter_color || 0;
      const lastColor = effectiveLast.counter_color || 0;
      totalPages = Math.max(0, (lastMono - firstMono) + (lastColor - firstColor));
    } else {
      const firstC = effectiveFirst[c.counterKey] || 0;
      const lastC = effectiveLast[c.counterKey] || 0;
      totalPages = Math.max(0, lastC - firstC);
    }

    const pagesPerPercent = totalPages > 0 && effectiveDrop > 0 ? totalPages / effectiveDrop : 0;
    const currentLevel = effectiveLast[c.key]!;
    const estimatedPagesRemaining = pagesPerPercent > 0 ? Math.round(currentLevel * pagesPerPercent) : 0;
    const estimatedDaysRemaining = consumptionPerDay > 0 ? Math.round(currentLevel / consumptionPerDay) : 0;
    const coveragePerPage = totalPages > 0 ? effectiveDrop / totalPages : 0;

    results.push({
      color: c.color,
      label: c.label,
      currentLevel: Math.round(currentLevel),
      consumptionPerDay: Math.round(consumptionPerDay * 100) / 100,
      pagesPerPercent: Math.round(pagesPerPercent),
      estimatedPagesRemaining,
      estimatedDaysRemaining,
      coveragePerPage: Math.round(coveragePerPage * 10000) / 10000,
    });
  }

  return results;
}

export function CustomerCounterHistory({ machines }: CustomerCounterHistoryProps) {
  const [selectedMachine, setSelectedMachine] = useState<string>('');
  const [data, setData] = useState<ReadingData[]>([]);
  const [tonerDaily, setTonerDaily] = useState<TonerDailyData[]>([]);
  const [tonerMonthly, setTonerMonthly] = useState<TonerMonthlyData[]>([]);
  const [tonerCoverage, setTonerCoverage] = useState<TonerCoverage[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingToner, setLoadingToner] = useState(false);

  useEffect(() => {
    if (machines.length > 0 && !selectedMachine) {
      setSelectedMachine(machines[0].id);
    }
  }, [machines.length]);

  const machine = machines.find(m => m.id === selectedMachine);

  // Monthly averages from deltas
  const monthlyAverages = useMemo(() => {
    if (data.length === 0) return { avgBw: 0, avgColor: 0 };
    // Group by month
    const byMonth = new Map<string, { bw: number; color: number }>();
    for (const d of data) {
      const monthKey = d.raw_date.substring(0, 7); // yyyy-MM
      if (!byMonth.has(monthKey)) byMonth.set(monthKey, { bw: 0, color: 0 });
      const m = byMonth.get(monthKey)!;
      m.bw += d.delta_bw;
      m.color += d.delta_color;
    }
    const months = Array.from(byMonth.values());
    if (months.length === 0) return { avgBw: 0, avgColor: 0 };
    const avgBw = Math.round(months.reduce((s, m) => s + m.bw, 0) / months.length);
    const avgColor = Math.round(months.reduce((s, m) => s + m.color, 0) / months.length);
    return { avgBw, avgColor };
  }, [data]);

  // Load counter deltas
  useEffect(() => {
    if (!selectedMachine) return;

    const loadCounters = async () => {
      setLoading(true);
      const { data: readings } = await supabase
        .from('meter_readings')
        .select('counter_bw, counter_color, reading_date')
        .eq('machine_id', selectedMachine)
        .order('reading_date', { ascending: true })
        .limit(100);

      if (readings && readings.length > 0) {
        setData(readings.map((r, i) => {
          const prev = i > 0 ? readings[i - 1] : null;
          return {
            date: format(new Date(r.reading_date), 'dd/MM', { locale: it }),
            raw_date: r.reading_date,
            counter_bw: r.counter_bw || 0,
            counter_color: r.counter_color || 0,
            delta_bw: prev ? Math.max(0, (r.counter_bw || 0) - (prev.counter_bw || 0)) : 0,
            delta_color: prev ? Math.max(0, (r.counter_color || 0) - (prev.counter_color || 0)) : 0,
          };
        }));
      }
      setLoading(false);
    };

    loadCounters();
  }, [selectedMachine]);

  // Load toner data from agent_readings_history
  useEffect(() => {
    if (!machine?.serial_number) return;

    const loadToner = async () => {
      setLoadingToner(true);
      const thirtyDaysAgo = format(subDays(new Date(), 30), 'yyyy-MM-dd');

      // Daily toner - last 30 days
      const { data: dailyReadings } = await supabase
        .from('agent_readings_history')
        .select('reading_at, toner_black, toner_cyan, toner_magenta, toner_yellow, counter_mono, counter_color')
        .eq('serial_number', machine.serial_number)
        .gte('reading_at', thirtyDaysAgo)
        .order('reading_at', { ascending: true });

      if (dailyReadings && dailyReadings.length > 0) {
        // Group by day, take last reading of each day
        const byDay = new Map<string, typeof dailyReadings[0]>();
        for (const r of dailyReadings) {
          const day = format(new Date(r.reading_at), 'yyyy-MM-dd');
          byDay.set(day, r);
        }
        setTonerDaily(Array.from(byDay.entries()).map(([, r]) => ({
          date: format(new Date(r.reading_at), 'dd/MM', { locale: it }),
          toner_black: r.toner_black,
          toner_cyan: r.toner_cyan,
          toner_magenta: r.toner_magenta,
          toner_yellow: r.toner_yellow,
        })));

        // Calculate toner coverage
        const dailyArray = Array.from(byDay.values());
        setTonerCoverage(calculateTonerCoverage(dailyArray));
      } else {
        setTonerDaily([]);
        setTonerCoverage([]);
      }

      // Monthly toner - last 6 months
      const sixMonthsAgo = format(subMonths(new Date(), 6), 'yyyy-MM-dd');
      const { data: monthlyReadings } = await supabase
        .from('agent_readings_history')
        .select('reading_at, toner_black, toner_cyan, toner_magenta, toner_yellow')
        .eq('serial_number', machine.serial_number)
        .gte('reading_at', sixMonthsAgo)
        .order('reading_at', { ascending: true });

      if (monthlyReadings && monthlyReadings.length > 0) {
        const byMonth = new Map<string, { black: number[]; cyan: number[]; magenta: number[]; yellow: number[]; label: string }>();
        for (const r of monthlyReadings) {
          const d = new Date(r.reading_at);
          const key = format(d, 'yyyy-MM');
          const label = format(d, 'MMM yy', { locale: it });
          if (!byMonth.has(key)) byMonth.set(key, { black: [], cyan: [], magenta: [], yellow: [], label });
          const m = byMonth.get(key)!;
          if (r.toner_black != null) m.black.push(r.toner_black);
          if (r.toner_cyan != null) m.cyan.push(r.toner_cyan);
          if (r.toner_magenta != null) m.magenta.push(r.toner_magenta);
          if (r.toner_yellow != null) m.yellow.push(r.toner_yellow);
        }

        const avg = (arr: number[]) => arr.length > 0 ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0;
        setTonerMonthly(Array.from(byMonth.values()).map(m => ({
          month: m.label,
          avg_black: avg(m.black),
          avg_cyan: avg(m.cyan),
          avg_magenta: avg(m.magenta),
          avg_yellow: avg(m.yellow),
        })));
      } else {
        setTonerMonthly([]);
      }

      setLoadingToner(false);
    };

    loadToner();
  }, [machine?.serial_number]);

  const tonerColors = {
    black: '#1a1a1a',
    cyan: '#06b6d4',
    magenta: '#ec4899',
    yellow: '#eab308',
  };

  return (
    <Card>
      <CardHeader className="p-3 sm:p-4 pb-2">
        <div className="flex items-center justify-between gap-2">
          <div>
            <CardTitle className="text-sm sm:text-base flex items-center gap-2">
              <Activity className="h-4 w-4 text-primary" />
              Storico Contatori & Toner
            </CardTitle>
            <CardDescription className="text-[10px] sm:text-xs">Delta contatori, livelli toner e copertura</CardDescription>
          </div>
          {machines.length > 1 && (
            <Select value={selectedMachine} onValueChange={setSelectedMachine}>
              <SelectTrigger className="w-[180px] h-8 text-xs">
                <SelectValue placeholder="Macchina" />
              </SelectTrigger>
              <SelectContent>
                {machines.map(m => (
                  <SelectItem key={m.id} value={m.id} className="text-xs">
                    {m.brand} {m.model}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
        {machine && (
          <p className="text-[10px] text-muted-foreground mt-1">
            {machine.brand} {machine.model} • S/N: {machine.serial_number}
          </p>
        )}
      </CardHeader>
      <CardContent className="p-3 sm:p-4 pt-0">
        <Tabs defaultValue="delta" className="w-full">
          <TabsList className="h-7 mb-2">
            <TabsTrigger value="delta" className="text-[10px] px-2 h-6">Delta Copie</TabsTrigger>
            <TabsTrigger value="toner-daily" className="text-[10px] px-2 h-6">Toner Giornaliero</TabsTrigger>
            <TabsTrigger value="toner-monthly" className="text-[10px] px-2 h-6">Toner Mensile</TabsTrigger>
            <TabsTrigger value="coverage" className="text-[10px] px-2 h-6">
              <Calculator className="h-3 w-3 mr-1" />
              Copertura
            </TabsTrigger>
          </TabsList>

          <TabsContent value="delta" className="mt-0">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : data.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-8">Nessuna lettura disponibile</p>
            ) : (
              <>
                {/* Monthly averages badges */}
                <div className="flex gap-2 mb-2 flex-wrap">
                  <Badge variant="outline" className="text-[10px]">
                    Media mensile B/N: {monthlyAverages.avgBw.toLocaleString()}
                  </Badge>
                  <Badge variant="outline" className="text-[10px]">
                    Media mensile Colore: {monthlyAverages.avgColor.toLocaleString()}
                  </Badge>
                </div>
                <div className="h-[250px] sm:h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data} margin={{ top: 5, right: 5, left: -15, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                      <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 10 }} />
                      <Tooltip contentStyle={{ fontSize: 11 }} />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                      <Bar dataKey="delta_bw" name="Delta B/N" fill="hsl(var(--primary))" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="delta_color" name="Delta Colore" fill="hsl(var(--accent))" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </>
            )}
          </TabsContent>

          <TabsContent value="toner-daily" className="mt-0">
            {loadingToner ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : tonerDaily.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-8">Nessun dato toner disponibile</p>
            ) : (
              <div className="h-[250px] sm:h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={tonerDaily} margin={{ top: 5, right: 5, left: -15, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} domain={[0, 100]} unit="%" />
                    <Tooltip contentStyle={{ fontSize: 11 }} formatter={(v: number) => [`${v}%`]} />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                    <Area type="monotone" dataKey="toner_black" name="Nero" stroke={tonerColors.black} fill={tonerColors.black} fillOpacity={0.1} strokeWidth={2} dot={{ r: 1.5 }} />
                    <Area type="monotone" dataKey="toner_cyan" name="Ciano" stroke={tonerColors.cyan} fill={tonerColors.cyan} fillOpacity={0.1} strokeWidth={2} dot={{ r: 1.5 }} />
                    <Area type="monotone" dataKey="toner_magenta" name="Magenta" stroke={tonerColors.magenta} fill={tonerColors.magenta} fillOpacity={0.1} strokeWidth={2} dot={{ r: 1.5 }} />
                    <Area type="monotone" dataKey="toner_yellow" name="Giallo" stroke={tonerColors.yellow} fill={tonerColors.yellow} fillOpacity={0.1} strokeWidth={2} dot={{ r: 1.5 }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </TabsContent>

          <TabsContent value="toner-monthly" className="mt-0">
            {loadingToner ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : tonerMonthly.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-8">Nessun dato toner disponibile</p>
            ) : (
              <div className="h-[250px] sm:h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={tonerMonthly} margin={{ top: 5, right: 5, left: -15, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                    <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} domain={[0, 100]} unit="%" />
                    <Tooltip contentStyle={{ fontSize: 11 }} formatter={(v: number) => [`${v}%`]} />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                    <Bar dataKey="avg_black" name="Nero (media)" fill={tonerColors.black} radius={[3, 3, 0, 0]} />
                    <Bar dataKey="avg_cyan" name="Ciano (media)" fill={tonerColors.cyan} radius={[3, 3, 0, 0]} />
                    <Bar dataKey="avg_magenta" name="Magenta (media)" fill={tonerColors.magenta} radius={[3, 3, 0, 0]} />
                    <Bar dataKey="avg_yellow" name="Giallo (media)" fill={tonerColors.yellow} radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </TabsContent>

          <TabsContent value="coverage" className="mt-0">
            {loadingToner ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : tonerCoverage.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-xs text-muted-foreground">Dati insufficienti per calcolare la copertura</p>
                <p className="text-[10px] text-muted-foreground mt-1">Servono almeno 2 letture con consumo toner rilevato</p>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-[10px] text-muted-foreground">
                  Stima basata sul consumo toner (%/giorno) e sulle copie effettuate nel periodo monitorato
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {tonerCoverage.map(tc => (
                    <div key={tc.label} className="border rounded-lg p-3 space-y-2">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: tc.color }} />
                        <span className="text-xs font-medium">{tc.label}</span>
                        <Badge variant={tc.currentLevel > 20 ? 'secondary' : 'destructive'} className="text-[9px] ml-auto">
                          {tc.currentLevel}%
                        </Badge>
                      </div>
                      {/* Progress bar */}
                      <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${tc.currentLevel}%`,
                            backgroundColor: tc.color,
                            opacity: tc.currentLevel > 20 ? 0.8 : 1,
                          }}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-1 text-[10px]">
                        <div>
                          <span className="text-muted-foreground">Consumo/giorno:</span>
                          <span className="ml-1 font-medium">{tc.consumptionPerDay}%</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Pagine/1%:</span>
                          <span className="ml-1 font-medium">{tc.pagesPerPercent.toLocaleString()}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Pagine stimate:</span>
                          <span className="ml-1 font-semibold text-primary">{tc.estimatedPagesRemaining.toLocaleString()}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Giorni stimati:</span>
                          <span className={`ml-1 font-semibold ${tc.estimatedDaysRemaining < 7 ? 'text-destructive' : tc.estimatedDaysRemaining < 14 ? 'text-orange-500' : 'text-primary'}`}>
                            {tc.estimatedDaysRemaining}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}