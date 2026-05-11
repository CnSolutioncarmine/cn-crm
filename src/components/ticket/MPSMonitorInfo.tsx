import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Loader2, Droplets, Trash2, FileText, Clock, AlertTriangle, Wrench, Calendar } from "lucide-react";
import { useMPSDeviceDetails, useMPSSupplies } from "@/hooks/useMPSMonitor";
import { format, addDays } from "date-fns";
import { it } from "date-fns/locale";

interface MPSMonitorInfoProps {
  mpsDeviceId: string;
}

interface Supply {
  name: string;
  color: string;
  level: number;
  status: string;
  partNumber?: string | null;
}

interface Counter {
  name: string;
  value: number;
  type: string;
}

// Calculate estimated expiration based on level and average usage
function estimateTonerExpiration(level: number, avgDailyUsage: number = 2): { date: Date; daysLeft: number } {
  // Assume 100% = ~30 days at avg usage of 2% per day
  const daysLeft = Math.max(0, Math.floor(level / avgDailyUsage));
  const date = addDays(new Date(), daysLeft);
  return { date, daysLeft };
}

function getTonerColor(colorName: string): string {
  const name = colorName.toLowerCase();
  if (name.includes('black') || name.includes('nero') || name === 'k') return 'bg-gray-900';
  if (name.includes('cyan') || name === 'c') return 'bg-cyan-500';
  if (name.includes('magenta') || name === 'm') return 'bg-pink-500';
  if (name.includes('yellow') || name.includes('giallo') || name === 'y') return 'bg-yellow-400';
  return 'bg-gray-500';
}

function getLevelColor(level: number): string {
  if (level <= 10) return 'text-destructive';
  if (level <= 25) return 'text-orange-500';
  if (level <= 50) return 'text-yellow-600';
  return 'text-green-600';
}

export function MPSMonitorInfo({ mpsDeviceId }: MPSMonitorInfoProps) {
  const { data: deviceDetails, isLoading, error } = useMPSDeviceDetails(mpsDeviceId);
  const { data: suppliesData } = useMPSSupplies(mpsDeviceId);

  if (isLoading) {
    return (
      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="py-4 flex items-center justify-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          <span className="text-sm text-muted-foreground">Caricamento dati MPS Monitor...</span>
        </CardContent>
      </Card>
    );
  }

  if (error || !deviceDetails?.Result) {
    return (
      <Card className="border-orange-200 bg-orange-50/50 dark:bg-orange-950/20">
        <CardContent className="py-3 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-orange-500" />
          <span className="text-sm text-muted-foreground">Impossibile recuperare i dati MPS Monitor</span>
        </CardContent>
      </Card>
    );
  }

  const d = deviceDetails.Result as any;

  // Map Device/Get payload to the simplified shapes used by this UI
  const toners: Supply[] = [
    d.BlackToner != null ? { name: "Toner Black", color: "black", level: Number(d.BlackToner), status: "" } : null,
    d.CyanToner != null ? { name: "Toner Cyan", color: "cyan", level: Number(d.CyanToner), status: "" } : null,
    d.MagentaToner != null ? { name: "Toner Magenta", color: "magenta", level: Number(d.MagentaToner), status: "" } : null,
    d.YellowToner != null ? { name: "Toner Yellow", color: "yellow", level: Number(d.YellowToner), status: "" } : null,
  ].filter(Boolean) as Supply[];

  // Enrich from Consumable/List (maintenance kit, waste toner, part numbers)
  const suppliesRoot = (suppliesData as any)?.Result;
  const deviceSupply = Array.isArray(suppliesRoot) ? suppliesRoot[0] : null;
  const consumables: any[] = Array.isArray(deviceSupply?.Consumables) ? deviceSupply.Consumables : [];

  // Part numbers (if present in API response) - Note: MPS API may not include PartNumber
  const partByColor = new Map<string, string>();
  for (const c of consumables) {
    const color = (c?.ColorType?.Description || "").toLowerCase();
    const part = c?.PartNumber || c?.Partnumber || c?.Part || c?.Sku || null;
    if (part && color) partByColor.set(color, String(part));
  }
  const tonersEnriched = toners.map(t => ({ ...t, partNumber: partByColor.get(t.color.toLowerCase()) || null }));

  // Waste Toner (vaschetta recupero) - from Consumable/List
  const wasteFromSupplies = consumables.find(c =>
    String(c?.MaintenanceKitType?.Description || '').toLowerCase() === 'wastetoner' ||
    String(c?.Key || '').toLowerCase().includes('waste toner')
  );
  const wasteToner = wasteFromSupplies?.Value != null 
    ? { level: Number(wasteFromSupplies.Value) } 
    : null;

  // Maintenance Kit (from Consumable/List - e.g., "Maintenance Cartridge T6714")
  const mkFromSupplies = consumables.find(c => 
    String(c?.Key || '').toLowerCase().includes('maintenance') &&
    !String(c?.Key || '').toLowerCase().includes('waste')
  );
  const maintenanceKit = mkFromSupplies?.Value != null 
    ? { level: Number(mkFromSupplies.Value), name: String(mkFromSupplies.Key || 'Maintenance Kit') } 
    : null;

  const counterList: Counter[] = d.Counter
    ? [
        { name: "Mono", value: Number(d.Counter.Mono || 0), type: "mono" },
        { name: "Color", value: Number(d.Counter.Color || 0), type: "color" },
        { name: "Total", value: Number((d.Counter.Mono || 0) + (d.Counter.Color || 0)), type: "total" },
      ]
    : [];

  // Get main counters
  const totalCounter = counterList.find(c => c.type === 'total');
  const bwCounter = counterList.find(c => c.type === 'mono');
  const colorCounter = counterList.find(c => c.type === 'color');

  return (
    <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
      <CardContent className="py-3 space-y-3">
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="bg-primary/10 text-primary border-primary/30 text-xs">
            MPS Monitor
          </Badge>
          <span className="text-xs text-muted-foreground">Dati in tempo reale</span>
        </div>

        {/* Toner Levels with Expiration */}
        {toners.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Droplets className="h-3 w-3" />
              Livelli Toner
            </div>
            <div className="grid grid-cols-2 gap-2">
              {tonersEnriched.map((toner, idx) => {
                const { date, daysLeft } = estimateTonerExpiration(toner.level);
                const isLow = toner.level <= 25;
                const isCritical = toner.level <= 10;
                return (
                  <div 
                    key={idx} 
                    className={`bg-background/60 rounded-lg p-2.5 space-y-1.5 border ${
                      isCritical ? 'border-destructive/50 bg-destructive/5' : 
                      isLow ? 'border-orange-300/50 bg-orange-50/30 dark:bg-orange-950/20' : 
                      'border-transparent'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <div className={`w-3 h-3 rounded-full ${getTonerColor(toner.color || toner.name)} shadow-sm`} />
                        <div className="leading-tight">
                          <span className="block text-xs font-medium capitalize">
                            {toner.color || toner.name.replace('Toner ', '')}
                          </span>
                          {toner.partNumber && (
                            <span className="block text-[10px] text-muted-foreground font-mono">
                              PN: {toner.partNumber}
                            </span>
                          )}
                        </div>
                      </div>
                      <span className={`text-sm font-bold ${getLevelColor(toner.level)}`}>
                        {toner.level}%
                      </span>
                    </div>
                    <Progress 
                      value={toner.level} 
                      className={`h-2 ${isCritical ? '[&>div]:bg-destructive' : isLow ? '[&>div]:bg-orange-500' : ''}`} 
                    />
                    <div className="flex items-center justify-between text-[10px]">
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <Calendar className="h-2.5 w-2.5" />
                        <span>Scadenza stimata</span>
                      </div>
                      {daysLeft <= 7 ? (
                        <span className="text-destructive font-semibold flex items-center gap-0.5">
                          <AlertTriangle className="h-2.5 w-2.5" />
                          {daysLeft}g
                        </span>
                      ) : daysLeft <= 14 ? (
                        <span className="text-orange-500 font-medium">
                          {format(date, 'd MMM', { locale: it })}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">
                          {format(date, 'd MMM yyyy', { locale: it })}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Waste Toner & Maintenance Kit Row */}
        {(wasteToner || maintenanceKit) && (
          <div className="grid grid-cols-2 gap-2">
            {/* Waste Toner (Vaschetta Recupero) */}
            {wasteToner && (
              <div className={`space-y-1.5 bg-background/60 rounded-lg p-2.5 border ${
                wasteToner.level <= 10 ? 'border-destructive/50 bg-destructive/5' : 
                wasteToner.level <= 25 ? 'border-orange-300/50 bg-orange-50/30 dark:bg-orange-950/20' : 
                'border-transparent'
              }`}>
                <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Trash2 className="h-3 w-3" />
                  Vaschetta Recupero
                </div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] text-muted-foreground">Capacità residua</span>
                  <span className={`text-sm font-bold ${
                    wasteToner.level <= 10 ? 'text-destructive' : 
                    wasteToner.level <= 25 ? 'text-orange-500' : 
                    'text-green-600'
                  }`}>
                    {wasteToner.level}%
                  </span>
                </div>
                <Progress 
                  value={wasteToner.level} 
                  className={`h-2 ${
                    wasteToner.level <= 10 ? '[&>div]:bg-destructive' : 
                    wasteToner.level <= 25 ? '[&>div]:bg-orange-500' : ''
                  }`} 
                />
                {wasteToner.level <= 15 && (
                  <p className="text-[10px] text-destructive mt-1 flex items-center gap-1 font-medium">
                    <AlertTriangle className="h-2.5 w-2.5" />
                    Sostituzione consigliata
                  </p>
                )}
              </div>
            )}

            {/* Maintenance Kit */}
            {maintenanceKit && (
              <div className={`space-y-1.5 bg-background/60 rounded-lg p-2.5 border ${
                maintenanceKit.level <= 10 ? 'border-destructive/50 bg-destructive/5' : 
                maintenanceKit.level <= 25 ? 'border-orange-300/50 bg-orange-50/30 dark:bg-orange-950/20' : 
                'border-transparent'
              }`}>
                <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Wrench className="h-3 w-3" />
                  {maintenanceKit.name || 'Maintenance Kit'}
                </div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] text-muted-foreground">Vita residua</span>
                  <span className={`text-sm font-bold ${getLevelColor(maintenanceKit.level)}`}>
                    {maintenanceKit.level}%
                  </span>
                </div>
                <Progress 
                  value={maintenanceKit.level} 
                  className={`h-2 ${
                    maintenanceKit.level <= 10 ? '[&>div]:bg-destructive' : 
                    maintenanceKit.level <= 25 ? '[&>div]:bg-orange-500' : ''
                  }`} 
                />
                {maintenanceKit.level <= 20 && (
                  <p className="text-[10px] text-destructive mt-1 flex items-center gap-1 font-medium">
                    <AlertTriangle className="h-2.5 w-2.5" />
                    Sostituzione imminente
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Counters */}
        {counterList.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <FileText className="h-3 w-3" />
              Contatori
            </div>
            <div className="grid grid-cols-3 gap-2">
              {totalCounter && (
                <div className="bg-background/60 rounded-lg p-2.5 text-center border border-transparent hover:border-primary/20 transition-colors">
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Totale</p>
                  <p className="text-base font-bold text-foreground">{totalCounter.value.toLocaleString('it-IT')}</p>
                </div>
              )}
              {bwCounter && (
                <div className="bg-background/60 rounded-lg p-2.5 text-center border border-transparent hover:border-primary/20 transition-colors">
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wide">B/N</p>
                  <p className="text-base font-bold text-foreground">{bwCounter.value.toLocaleString('it-IT')}</p>
                </div>
              )}
              {colorCounter && (
                <div className="bg-background/60 rounded-lg p-2.5 text-center border border-transparent hover:border-primary/20 transition-colors">
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Colore</p>
                  <p className="text-base font-bold text-foreground">{colorCounter.value.toLocaleString('it-IT')}</p>
                </div>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}