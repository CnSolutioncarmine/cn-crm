import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Droplet, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

interface TonerGaugeStripProps {
  toners: {
    black?: number | null;
    cyan?: number | null;
    magenta?: number | null;
    yellow?: number | null;
  };
  waste?: number | null;
}

const TONER_CONFIG = [
  { key: "black", label: "Nero", short: "K", color: "hsl(0 0% 15%)", track: "bg-foreground/10" },
  { key: "cyan", label: "Ciano", short: "C", color: "hsl(190 90% 45%)", track: "bg-cyan-500/10" },
  { key: "magenta", label: "Magenta", short: "M", color: "hsl(325 85% 55%)", track: "bg-pink-500/10" },
  { key: "yellow", label: "Giallo", short: "Y", color: "hsl(48 100% 50%)", track: "bg-yellow-400/10" },
] as const;

function Gauge({ level, color, track }: { level: number | null; color: string; track: string }) {
  const safe = level ?? 0;
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (safe / 100) * circumference;
  const isCritical = level != null && level <= 10;
  const isLow = level != null && level <= 25;

  return (
    <div className="relative h-24 w-24">
      <svg className="h-24 w-24 -rotate-90" viewBox="0 0 80 80">
        <circle cx="40" cy="40" r={radius} className={cn("fill-none", track)} stroke="currentColor" strokeOpacity="0.15" strokeWidth="8" />
        <circle
          cx="40" cy="40" r={radius}
          fill="none"
          stroke={isCritical ? "hsl(var(--destructive))" : color}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={level == null ? circumference : offset}
          className={cn("transition-all duration-500", isCritical && "animate-pulse")}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <div className={cn(
          "text-xl font-mono font-bold",
          isCritical ? "text-destructive" : isLow ? "text-warning" : "text-foreground"
        )}>
          {level != null ? `${level}%` : "—"}
        </div>
      </div>
    </div>
  );
}

export function TonerGaugeStrip({ toners, waste }: TonerGaugeStripProps) {
  const hasAny = TONER_CONFIG.some(t => toners[t.key as keyof typeof toners] != null);
  if (!hasAny) return null;

  const criticalCount = TONER_CONFIG.filter(t => {
    const lvl = toners[t.key as keyof typeof toners];
    return lvl != null && lvl <= 10;
  }).length;

  return (
    <Card className="border-2 shadow-sm">
      <CardHeader className="pb-3 bg-gradient-to-r from-primary/5 to-transparent border-b">
        <CardTitle className="text-base font-bold flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Droplet className="h-5 w-5 text-primary" /> Livelli Toner
          </span>
          {criticalCount > 0 && (
            <span className="flex items-center gap-1.5 text-sm text-destructive bg-destructive/10 rounded-md px-2 py-1 font-semibold">
              <AlertTriangle className="h-4 w-4" /> {criticalCount} critici
            </span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 justify-items-center">
          {TONER_CONFIG.map(t => {
            const level = toners[t.key as keyof typeof toners] ?? null;
            return (
              <div key={t.key} className="flex flex-col items-center gap-2">
                <Gauge level={level} color={t.color} track={t.track} />
                <div className="text-center">
                  <div className="text-sm font-bold">{t.label}</div>
                  <div className="text-xs text-muted-foreground font-mono">({t.short})</div>
                </div>
              </div>
            );
          })}
        </div>
        {waste != null && (
          <div className="mt-5 pt-4 border-t">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-semibold flex items-center gap-2">
                <Droplet className="h-4 w-4 text-muted-foreground" /> Vaschetta Recupero
              </span>
              <span className={cn(
                "text-sm font-mono font-bold",
                waste <= 10 ? "text-destructive" : waste <= 25 ? "text-warning" : "text-foreground"
              )}>
                {waste}%
              </span>
            </div>
            <div className="h-3 rounded-full bg-muted overflow-hidden">
              <div
                className={cn(
                  "h-full transition-all",
                  waste <= 10 ? "bg-destructive animate-pulse" : waste <= 25 ? "bg-warning" : "bg-green-500"
                )}
                style={{ width: `${Math.max(waste, 2)}%` }}
              />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
