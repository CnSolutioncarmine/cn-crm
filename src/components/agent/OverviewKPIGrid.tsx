import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, TrendingDown, Minus, Printer, Palette as PaletteIcon, Droplet, Calendar } from "lucide-react";
import { ResponsiveContainer, AreaChart, Area } from "recharts";
import { cn } from "@/lib/utils";
import { CoverageSourceBadge } from "./CoverageSourceBadge";

interface KPI {
  label: string;
  value: string | number;
  subvalue?: string;
  trend?: { value: number; label: string } | null;
  sparkline?: Array<{ v: number | null }>;
  icon: React.ComponentType<{ className?: string }>;
  accent: "primary" | "foreground" | "warning" | "destructive";
  badge?: React.ReactNode;
}

interface OverviewKPIGridProps {
  monoTotal: number | null;
  colorTotal: number | null;
  monoPerDay: number | null;
  colorPerDay: number | null;
  pageCoverage: number | null;
  colorCoverage: number | null;
  daysSpan?: number;
  chartData: Array<any>;
  coverageSource?: string | null;
}

const accentMap = {
  primary: { bg: "bg-primary/10", text: "text-primary", border: "border-primary/30", stroke: "hsl(var(--primary))" },
  foreground: { bg: "bg-foreground/10", text: "text-foreground", border: "border-foreground/20", stroke: "hsl(var(--foreground))" },
  warning: { bg: "bg-warning/10", text: "text-warning", border: "border-warning/30", stroke: "hsl(var(--warning))" },
  destructive: { bg: "bg-destructive/10", text: "text-destructive", border: "border-destructive/30", stroke: "hsl(var(--destructive))" },
};

function Sparkline({ data, color, dataKey }: { data: any[]; color: string; dataKey: string }) {
  if (!data || data.length < 2) return null;
  const valid = data.filter(d => d[dataKey] != null);
  if (valid.length < 2) return null;
  return (
    <div className="h-10 w-full mt-2 -mb-1">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={`spark-${dataKey}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.4} />
              <stop offset="95%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area type="monotone" dataKey={dataKey} stroke={color} strokeWidth={2} fill={`url(#spark-${dataKey})`} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function KPICard({ kpi }: { kpi: KPI }) {
  const a = accentMap[kpi.accent];
  const TrendIcon = kpi.trend && kpi.trend.value > 0 ? TrendingUp : kpi.trend && kpi.trend.value < 0 ? TrendingDown : Minus;
  return (
    <Card className={cn("border-2 shadow-sm hover:shadow-md transition-shadow", a.border)}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className={cn("h-9 w-9 rounded-lg flex items-center justify-center", a.bg)}>
            <kpi.icon className={cn("h-5 w-5", a.text)} />
          </div>
          {kpi.trend && (
            <div className={cn(
              "flex items-center gap-0.5 text-xs font-bold rounded-md px-1.5 py-0.5",
              kpi.trend.value > 0 ? "bg-green-500/15 text-green-700 dark:text-green-400" :
              kpi.trend.value < 0 ? "bg-destructive/15 text-destructive" :
              "bg-muted text-muted-foreground"
            )}>
              <TrendIcon className="h-3 w-3" />
              {kpi.trend.label}
            </div>
          )}
        </div>
        <div className="mt-3">
          <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{kpi.label}</div>
          <div className={cn("text-2xl font-mono font-bold mt-0.5", a.text)}>{kpi.value}</div>
          {kpi.subvalue && (
            <div className="text-xs text-muted-foreground mt-0.5 font-medium">{kpi.subvalue}</div>
          )}
          {kpi.badge && <div className="mt-1">{kpi.badge}</div>}
        </div>
        {kpi.sparkline && (
          <Sparkline data={kpi.sparkline} color={a.stroke} dataKey="v" />
        )}
      </CardContent>
    </Card>
  );
}

export function OverviewKPIGrid({
  monoTotal, colorTotal, monoPerDay, colorPerDay,
  pageCoverage, colorCoverage, daysSpan, chartData, coverageSource
}: OverviewKPIGridProps) {
  // Build sparkline data from counters
  const monoSpark = chartData.map(d => ({ v: d.counter_mono }));
  const colorSpark = chartData.map(d => ({ v: d.counter_color }));

  const kpis: KPI[] = [
    {
      label: "Contatore Mono",
      value: monoTotal?.toLocaleString() ?? "—",
      subvalue: monoPerDay != null ? `${monoPerDay.toLocaleString()}/giorno` : undefined,
      trend: monoPerDay != null && monoPerDay > 0 ? { value: 1, label: `+${monoPerDay}/g` } : null,
      sparkline: monoSpark,
      icon: Printer,
      accent: "foreground",
    },
    {
      label: "Contatore Colore",
      value: colorTotal?.toLocaleString() ?? "—",
      subvalue: colorPerDay != null ? `${colorPerDay.toLocaleString()}/giorno` : undefined,
      trend: colorPerDay != null && colorPerDay > 0 ? { value: 1, label: `+${colorPerDay}/g` } : null,
      sparkline: colorSpark,
      icon: PaletteIcon,
      accent: "primary",
    },
    {
      label: "Copertura Pagina",
      value: pageCoverage != null ? `${pageCoverage}%` : "—",
      subvalue: pageCoverage != null ? (pageCoverage > 10 ? "Sopra media" : "Standard") : undefined,
      icon: Droplet,
      accent: pageCoverage != null && pageCoverage > 15 ? "warning" : "foreground",
      badge: pageCoverage != null ? <CoverageSourceBadge source={coverageSource} /> : null,
    },
    {
      label: "Copertura Colore",
      value: colorCoverage != null ? `${colorCoverage}%` : "—",
      subvalue: colorCoverage != null ? (colorCoverage > 20 ? "Alta" : "Normale") : undefined,
      icon: Droplet,
      accent: "primary",
      badge: colorCoverage != null ? <CoverageSourceBadge source={coverageSource} /> : null,
    },
    {
      label: "Periodo Analizzato",
      value: daysSpan != null ? `${daysSpan}` : "—",
      subvalue: daysSpan != null ? (daysSpan === 1 ? "giorno" : "giorni di dati") : undefined,
      icon: Calendar,
      accent: "foreground",
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
      {kpis.map((k) => <KPICard key={k.label} kpi={k} />)}
    </div>
  );
}
