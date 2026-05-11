import { useState, useMemo, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { 
  ChevronDown, 
  Printer, 
  Activity,
  Clock,
  TrendingUp,
  Calendar,
  Droplet,
  FileText,
  AlertTriangle,
  Package,
  Wifi,
  WifiOff,
  RefreshCw,
  MessageSquare
} from 'lucide-react';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { 
  useCustomerMPSData, 
  useMachineWearComponents,
  calculateExhaustionEstimate,
  getTonerYield 
} from '@/hooks/useMPSCacheForCustomer';
import { translateMPSMessage } from '@/lib/mpsAlertCodes';
import { ConsumablesSection } from './ConsumablesSection';
import { ConsumableRequestDialog } from './ConsumableRequestDialog';

interface CustomerMachineMPSCardProps {
  machine: {
    id: string;
    brand: string;
    model: string;
    serial_number: string;
    status: string;
    current_counter_bw?: number | null;
    current_counter_color?: number | null;
    client_id?: string;
    company_id?: string;
  };
  onViewReadings?: () => void;
}

interface TonerInfo {
  color: string;
  label: string;
  level: number | null;
  bgColor: string;
  textColor: string;
  replacementsCount?: number;
  stockQuantity?: number;
  coverage?: number | null;
}

export function CustomerMachineMPSCard({ machine, onViewReadings }: CustomerMachineMPSCardProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [tonerStats, setTonerStats] = useState<Record<string, { replacementsCount: number; stockQuantity: number }>>({});
  const { data: mpsData, isLoading } = useCustomerMPSData(machine.id);
  const { data: wearComponents = [] } = useMachineWearComponents(machine.id);

  // Extract toner replacement stats and stock from MPS alerts_data
  // ColorType: 2=Black, 3=Cyan, 4=Magenta, 5=Yellow
  useEffect(() => {
    if (!mpsData?.alerts_data || mpsData.alerts_data.length === 0) {
      setTonerStats({
        black: { replacementsCount: 0, stockQuantity: 0 },
        cyan: { replacementsCount: 0, stockQuantity: 0 },
        magenta: { replacementsCount: 0, stockQuantity: 0 },
        yellow: { replacementsCount: 0, stockQuantity: 0 },
      });
      return;
    }

    // MPS alerts_data contains supply information per color
    const alerts = mpsData.alerts_data as any[];
    
    // Map ColorType to our color names
    const colorTypeMap: Record<number, string> = {
      2: 'black',
      3: 'cyan',
      4: 'magenta',
      5: 'yellow'
    };

    const stats: Record<string, { replacementsCount: number; stockQuantity: number }> = {
      black: { replacementsCount: 0, stockQuantity: 0 },
      cyan: { replacementsCount: 0, stockQuantity: 0 },
      magenta: { replacementsCount: 0, stockQuantity: 0 },
      yellow: { replacementsCount: 0, stockQuantity: 0 },
    };

    alerts.forEach((alert: any) => {
      const colorType = alert.ColorType;
      const colorName = colorTypeMap[colorType];
      
      if (colorName && stats[colorName]) {
        // IsShipped indicates a supply was shipped (replacement)
        if (alert.IsShipped === true) {
          stats[colorName].replacementsCount += (alert.ShippedSupplyQuantity || 1);
        }
        // Stock quantity: shipped but not yet installed (TonerInstalled is null/false and IsShipped is true)
        if (alert.IsShipped === true && !alert.TonerInstalled) {
          stats[colorName].stockQuantity += (alert.ShippedSupplyQuantity || 1);
        }
      }
    });

    setTonerStats(stats);
  }, [mpsData?.alerts_data]);

  const tonerYield = useMemo(() => 
    getTonerYield(machine.brand, machine.model), 
    [machine.brand, machine.model]
  );

  const tonerLevels: TonerInfo[] = useMemo(() => {
    if (!mpsData) return [];
    
    const levels: TonerInfo[] = [];
    
    if (mpsData.toner_black !== null) {
      levels.push({
        color: 'black',
        label: 'K',
        level: mpsData.toner_black,
        bgColor: 'bg-gray-800',
        textColor: 'text-gray-800',
        replacementsCount: tonerStats.black?.replacementsCount ?? 0,
        stockQuantity: tonerStats.black?.stockQuantity ?? 0
      });
    }
    if (mpsData.toner_cyan !== null) {
      levels.push({
        color: 'cyan',
        label: 'C',
        level: mpsData.toner_cyan,
        bgColor: 'bg-cyan-500',
        textColor: 'text-cyan-600',
        replacementsCount: tonerStats.cyan?.replacementsCount ?? 0,
        stockQuantity: tonerStats.cyan?.stockQuantity ?? 0
      });
    }
    if (mpsData.toner_magenta !== null) {
      levels.push({
        color: 'magenta',
        label: 'M',
        level: mpsData.toner_magenta,
        bgColor: 'bg-pink-500',
        textColor: 'text-pink-600',
        replacementsCount: tonerStats.magenta?.replacementsCount ?? 0,
        stockQuantity: tonerStats.magenta?.stockQuantity ?? 0
      });
    }
    if (mpsData.toner_yellow !== null) {
      levels.push({
        color: 'yellow',
        label: 'Y',
        level: mpsData.toner_yellow,
        bgColor: 'bg-yellow-500',
        textColor: 'text-yellow-600',
        replacementsCount: tonerStats.yellow?.replacementsCount ?? 0,
        stockQuantity: tonerStats.yellow?.stockQuantity ?? 0
      });
    }
    
    return levels;
  }, [mpsData, tonerStats]);

  const minTonerLevel = useMemo(() => {
    const levels = tonerLevels.map(t => t.level).filter(l => l !== null) as number[];
    return levels.length > 0 ? Math.min(...levels) : null;
  }, [tonerLevels]);

  const monthlyVolume = useMemo(() => {
    if (!mpsData) return null;
    return (mpsData.monthly_mono_volume || 0) + (mpsData.monthly_color_volume || 0);
  }, [mpsData]);

  const exhaustionEstimate = useMemo(() => {
    if (minTonerLevel === null) return null;
    return calculateExhaustionEstimate(minTonerLevel, monthlyVolume, tonerYield);
  }, [minTonerLevel, monthlyVolume, tonerYield]);

  const getStatusColor = (level: number) => {
    if (level > 50) return 'text-emerald-600';
    if (level > 20) return 'text-amber-600';
    return 'text-red-600';
  };

  const isOffline = mpsData?.is_offline ?? false;
  const hasAlerts = mpsData?.alerts_data && mpsData.alerts_data.length > 0;

  return (
    <Card className={cn(
      "overflow-hidden transition-all",
      isOffline && "opacity-75 border-dashed"
    )}>
      {/* Header compatto per mobile */}
      <div className="p-3 border-b bg-muted/30">
        <div className="flex items-start gap-3">
          <div className={cn(
            "p-2 rounded-lg shrink-0",
            isOffline ? "bg-muted" : "bg-primary/10"
          )}>
            <Printer className={cn(
              "h-5 w-5",
              isOffline ? "text-muted-foreground" : "text-primary"
            )} />
          </div>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-semibold text-sm truncate">
                  {machine.brand} {machine.model}
                </h3>
                <p className="text-[10px] text-muted-foreground font-mono">
                  S/N: {machine.serial_number}
                </p>
              </div>
              
              <div className="flex items-center gap-1.5 shrink-0">
                {isOffline ? (
                  <Badge variant="destructive" className="text-[9px] h-5 px-1.5">
                    <WifiOff className="h-3 w-3 mr-0.5" />
                    Offline
                  </Badge>
                ) : (
                  <Badge variant="default" className="text-[9px] h-5 px-1.5 bg-emerald-600">
                    <Wifi className="h-3 w-3 mr-0.5" />
                    Online
                  </Badge>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <CardContent className="p-3 space-y-3">
        {/* Media Mensile B/N e Colore - Separata */}
        {mpsData && (mpsData.monthly_mono_volume !== null || mpsData.monthly_color_volume !== null) && (
          <div className="p-2.5 bg-primary/5 border border-primary/20 rounded-lg">
            <div className="flex items-center gap-1.5 text-xs font-medium text-primary mb-2">
              <TrendingUp className="h-3.5 w-3.5" />
              Media Mensile
            </div>
            <div className="grid grid-cols-2 gap-3">
              {mpsData.monthly_mono_volume !== null && (
                <div className="text-center">
                  <p className="text-lg font-bold">{mpsData.monthly_mono_volume.toLocaleString('it')}</p>
                  <p className="text-[10px] text-muted-foreground">pag. B/N</p>
                </div>
              )}
              {mpsData.monthly_color_volume !== null && mpsData.monthly_color_volume > 0 && (
                <div className="text-center">
                  <p className="text-lg font-bold text-cyan-600">{mpsData.monthly_color_volume.toLocaleString('it')}</p>
                  <p className="text-[10px] text-muted-foreground">pag. Colore</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Toner Quick View - Barre compatte con sostituzioni */}
        {tonerLevels.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium flex items-center gap-1.5">
                <Droplet className="h-3 w-3 text-muted-foreground" />
                Livelli Toner
              </span>
              {minTonerLevel !== null && (
                <span className={cn("text-xs font-semibold", getStatusColor(minTonerLevel))}>
                  Min: {minTonerLevel}%
                </span>
              )}
            </div>
            
            {/* Barre toner compatte in riga con sostituzioni e scorte */}
            <div className="grid grid-cols-4 gap-1.5">
              {tonerLevels.map((toner) => (
                <div key={toner.color} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className={cn("text-[10px] font-bold", toner.textColor)}>
                      {toner.label}
                    </span>
                    <span className="text-[10px] font-mono">
                      {toner.level}%
                    </span>
                  </div>
                  <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                    <div 
                      className={cn("h-full rounded-full transition-all", toner.bgColor)}
                      style={{ width: `${Math.min(100, Math.max(0, toner.level || 0))}%` }}
                    />
                  </div>
                  {/* Badge Sostituzioni e Scorte - Chiari per clienti */}
                  <div className="flex items-center gap-1 mt-1">
                    <div className="flex-1 flex flex-col items-center p-1 rounded bg-muted/50">
                      <div className="flex items-center gap-0.5">
                        <RefreshCw className="h-3 w-3 text-blue-500" />
                        <span className="text-[10px] font-bold">{toner.replacementsCount ?? 0}</span>
                      </div>
                      <span className="text-[8px] text-muted-foreground">Cambi</span>
                    </div>
                    <div className={cn(
                      "flex-1 flex flex-col items-center p-1 rounded",
                      (toner.stockQuantity ?? 0) > 0 
                        ? "bg-emerald-50 dark:bg-emerald-950/30" 
                        : "bg-red-50 dark:bg-red-950/30"
                    )}>
                      <div className="flex items-center gap-0.5">
                        <Package className={cn(
                          "h-3 w-3",
                          (toner.stockQuantity ?? 0) > 0 ? "text-emerald-600" : "text-red-500"
                        )} />
                        <span className={cn(
                          "text-[10px] font-bold",
                          (toner.stockQuantity ?? 0) > 0 ? "text-emerald-600" : "text-red-600"
                        )}>
                          {toner.stockQuantity ?? 0}
                        </span>
                      </div>
                      <span className="text-[8px] text-muted-foreground">Scorte</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Contatori */}
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-muted/50 p-2 rounded-lg text-center">
            <p className="text-[10px] text-muted-foreground">Contatore B/N</p>
            <p className="text-sm font-mono font-semibold">
              {(mpsData?.counter_mono ?? machine.current_counter_bw ?? 0).toLocaleString('it')}
            </p>
          </div>
          {(mpsData?.counter_color ?? machine.current_counter_color) !== null && (
            <div className="bg-muted/50 p-2 rounded-lg text-center">
              <p className="text-[10px] text-muted-foreground">Contatore Colore</p>
              <p className="text-sm font-mono font-semibold text-cyan-600">
                {(mpsData?.counter_color ?? machine.current_counter_color ?? 0).toLocaleString('it')}
              </p>
            </div>
          )}
        </div>

        {/* Stima esaurimento con toner specifico */}
        {exhaustionEstimate && exhaustionEstimate.exhaustionDate && (() => {
          // Find the critical toner (lowest level)
          const criticalToner = tonerLevels.reduce((min, t) => 
            (t.level !== null && (min.level === null || t.level < min.level!)) ? t : min
          , tonerLevels[0]);
          const tonerName = criticalToner?.color === 'black' ? 'Nero' : 
            criticalToner?.color === 'cyan' ? 'Ciano' :
            criticalToner?.color === 'magenta' ? 'Magenta' : 'Giallo';
          
          return (
            <div className={cn(
              "flex items-center justify-between p-2 rounded-lg text-xs",
              minTonerLevel !== null && minTonerLevel < 20 
                ? "bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800"
                : "bg-muted/50"
            )}>
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <Calendar className="h-3 w-3" />
                Esaurimento {tonerName} ({minTonerLevel}%)
              </span>
              <span className="font-medium">
                {format(new Date(exhaustionEstimate.exhaustionDate), 'dd MMM', { locale: it })}
                <span className="text-muted-foreground ml-1 text-[10px]">(stim.)</span>
              </span>
            </div>
          );
        })()}

        {/* Alert badge */}
        {hasAlerts && (
          <div className="flex items-center gap-1.5 p-2 bg-amber-50 dark:bg-amber-950/30 rounded-lg">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            <span className="text-xs text-amber-700 dark:text-amber-400">
              {mpsData.alerts_data.length} alert attiv{mpsData.alerts_data.length > 1 ? 'i' : 'o'}
            </span>
          </div>
        )}

        {/* Messaggi Pannello / Stato / Errori */}
        {mpsData && (mpsData.device_status || mpsData.panel_message || mpsData.device_status_description) && (
          <div className="space-y-1.5">
            {mpsData.device_status && (
              <div className="flex items-center gap-1.5 text-xs">
                <Activity className="h-3 w-3 text-muted-foreground shrink-0" />
                <span className="text-muted-foreground">Stato:</span>
                <span className="font-medium">{translateMPSMessage(mpsData.device_status)}</span>
              </div>
            )}
            {mpsData.device_status_description && mpsData.device_status_description !== mpsData.device_status && (
              <div className="flex items-center gap-1.5 text-xs">
                <Activity className="h-3 w-3 text-muted-foreground shrink-0" />
                <span className="text-muted-foreground line-clamp-1">{translateMPSMessage(mpsData.device_status_description)}</span>
              </div>
            )}
            {mpsData.panel_message && (
              <div className="flex items-center gap-1.5 p-2 bg-muted/50 rounded-lg text-xs">
                <MessageSquare className="h-3 w-3 text-muted-foreground shrink-0" />
                <span className="line-clamp-2">{translateMPSMessage(mpsData.panel_message)}</span>
              </div>
            )}
          </div>
        )}

        {/* Ultimo errore */}
        {mpsData?.last_error_message && (
          <div className="flex items-center gap-1.5 p-2 bg-destructive/10 rounded-lg text-xs text-destructive">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span className="line-clamp-2">{translateMPSMessage(mpsData.last_error_message)}</span>
          </div>
        )}

        {/* Dettagli espandibili */}
        <Collapsible open={detailsOpen} onOpenChange={setDetailsOpen}>
          <CollapsibleTrigger className="flex items-center justify-between w-full py-1.5 px-2 text-xs font-medium hover:bg-muted/50 rounded-lg -mx-2 transition-colors">
            <span className="flex items-center gap-1.5">
              <Activity className="h-3 w-3" />
              Dettagli completi
            </span>
            <ChevronDown className={cn(
              "h-3 w-3 transition-transform",
              detailsOpen && "rotate-180"
            )} />
          </CollapsibleTrigger>
          
          <CollapsibleContent className="space-y-3 pt-2">
            {/* Dettaglio toner con stime */}
            {tonerLevels.length > 0 && (
              <div className="space-y-2">
                {tonerLevels.map((toner) => {
                  const estimate = calculateExhaustionEstimate(
                    toner.level,
                    monthlyVolume,
                    tonerYield
                  );
                  
                  return (
                    <div key={toner.color} className="flex items-center justify-between p-2 bg-muted/30 rounded text-xs">
                      <div className="flex items-center gap-2">
                        <div className={cn("w-3 h-3 rounded-full", toner.bgColor)} />
                        <span className="font-medium">{toner.color === 'black' ? 'Nero' : 
                          toner.color === 'cyan' ? 'Ciano' :
                          toner.color === 'magenta' ? 'Magenta' : 'Giallo'}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={cn("font-semibold", getStatusColor(toner.level || 0))}>
                          {toner.level}%
                        </span>
                        {estimate.pagesRemaining && (
                          <span className="text-muted-foreground text-[10px]">
                            ~{estimate.pagesRemaining.toLocaleString('it')} pag
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Altri consumabili dettagliati - solo nel dettaglio espanso */}
            {mpsData && (
              <div className="space-y-2 text-xs">
                <p className="text-[10px] text-muted-foreground font-medium">Dettaglio componenti usura:</p>
                <div className="grid grid-cols-2 gap-2">
                  {mpsData.drum_black !== null && (
                    <div className="flex items-center justify-between p-2 bg-muted/30 rounded">
                      <span className="text-muted-foreground">Tamburo B/N</span>
                      <span className="font-mono">{mpsData.drum_black}%</span>
                    </div>
                  )}
                  {mpsData.drum_cyan !== null && (
                    <div className="flex items-center justify-between p-2 bg-muted/30 rounded">
                      <span className="text-muted-foreground">Tamburo Ciano</span>
                      <span className="font-mono">{mpsData.drum_cyan}%</span>
                    </div>
                  )}
                  {mpsData.drum_magenta !== null && (
                    <div className="flex items-center justify-between p-2 bg-muted/30 rounded">
                      <span className="text-muted-foreground">Tamburo Magenta</span>
                      <span className="font-mono">{mpsData.drum_magenta}%</span>
                    </div>
                  )}
                  {mpsData.drum_yellow !== null && (
                    <div className="flex items-center justify-between p-2 bg-muted/30 rounded">
                      <span className="text-muted-foreground">Tamburo Giallo</span>
                      <span className="font-mono">{mpsData.drum_yellow}%</span>
                    </div>
                  )}
                  {mpsData.fuser_unit !== null && (
                    <div className="flex items-center justify-between p-2 bg-muted/30 rounded">
                      <span className="text-muted-foreground">Fusore</span>
                      <span className="font-mono">{mpsData.fuser_unit}%</span>
                    </div>
                  )}
                  {mpsData.waste_toner !== null && (
                    <div className="flex items-center justify-between p-2 bg-muted/30 rounded">
                      <span className="text-muted-foreground">Vaschetta Recupero</span>
                      <span className="font-mono">{mpsData.waste_toner}%</span>
                    </div>
                  )}
                  {mpsData.maintenance_kit_black !== null && (
                    <div className="flex items-center justify-between p-2 bg-muted/30 rounded">
                      <span className="text-muted-foreground">Kit Manut. B/N</span>
                      <span className="font-mono">{mpsData.maintenance_kit_black}%</span>
                    </div>
                  )}
                  {mpsData.maintenance_kit_color !== null && (
                    <div className="flex items-center justify-between p-2 bg-muted/30 rounded">
                      <span className="text-muted-foreground">Kit Manut. Colore</span>
                      <span className="font-mono">{mpsData.maintenance_kit_color}%</span>
                    </div>
                  )}
                  {mpsData.transfer_belt !== null && (
                    <div className="flex items-center justify-between p-2 bg-muted/30 rounded">
                      <span className="text-muted-foreground">Cinghia Trasf.</span>
                      <span className="font-mono">{mpsData.transfer_belt}%</span>
                    </div>
                  )}
                  {mpsData.transfer_roller !== null && (
                    <div className="flex items-center justify-between p-2 bg-muted/30 rounded">
                      <span className="text-muted-foreground">Rullo Trasf.</span>
                      <span className="font-mono">{mpsData.transfer_roller}%</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Ultimo aggiornamento */}
            {mpsData?.last_update && (
              <div className="flex items-center justify-between text-[10px] text-muted-foreground pt-1 border-t">
                <span className="flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  Ultimo aggiornamento
                </span>
                <span>{format(new Date(mpsData.last_update), "dd/MM/yy HH:mm", { locale: it })}</span>
              </div>
            )}
          </CollapsibleContent>
        </Collapsible>

        {/* Sezione Altri Consumabili (Espandibile) */}
        {mpsData && (
          <ConsumablesSection 
            mpsData={mpsData} 
            monthlyVolume={monthlyVolume || 1000} 
            wearComponents={wearComponents}
          />
        )}

        {/* Azioni */}
        <div className="flex gap-2">
          <ConsumableRequestDialog
            machine={machine}
            clientId={machine.client_id}
            companyId={machine.company_id}
            availableToners={{
              black: tonerLevels.some(t => t.color === 'black'),
              cyan: tonerLevels.some(t => t.color === 'cyan'),
              magenta: tonerLevels.some(t => t.color === 'magenta'),
              yellow: tonerLevels.some(t => t.color === 'yellow'),
            }}
            availableConsumables={{
              wasteToner: mpsData?.waste_toner !== null || wearComponents.some(c => c.component_type === 'waste_toner'),
              fuser: mpsData?.fuser_unit !== null,
              maintenanceKit: mpsData?.maintenance_kit_black !== null || mpsData?.maintenance_kit_color !== null || wearComponents.some(c => c.component_type === 'cleaning_unit'),
              drumBlack: mpsData?.drum_black !== null,
              drumCyan: mpsData?.drum_cyan !== null,
              drumMagenta: mpsData?.drum_magenta !== null,
              drumYellow: mpsData?.drum_yellow !== null,
              transferBelt: mpsData?.transfer_belt !== null,
              transferRoller: mpsData?.transfer_roller !== null,
            }}
          />
          {onViewReadings && (
            <Button 
              variant="outline" 
              size="sm" 
              className="flex-1 h-8 text-xs"
              onClick={onViewReadings}
            >
              <FileText className="h-3 w-3 mr-1.5" />
              Letture
            </Button>
          )}
        </div>

        {/* Loading/No data states */}
        {isLoading && (
          <div className="text-center py-2 text-xs text-muted-foreground">
            Caricamento dati MPS...
          </div>
        )}
        
        {!isLoading && !mpsData && tonerLevels.length === 0 && (
          <div className="text-center py-2 text-xs text-muted-foreground">
            Dati MPS non disponibili
          </div>
        )}
      </CardContent>
    </Card>
  );
}
