import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { ChevronDown, Printer, RefreshCw, Package, AlertTriangle, TrendingUp, Activity, MessageSquare } from 'lucide-react';
import { TonerLevelBar } from './TonerLevelBar';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { translateMPSMessage } from '@/lib/mpsAlertCodes';

interface MPSData {
  deviceStatus: string | null;
  panelMessage: string | null;
  lastErrorMessage: string | null;
  deviceStatusDescription: string | null;
  lastUpdate: string | null;
  tonerLevels: {
    black: number | null;
    cyan: number | null;
    magenta: number | null;
    yellow: number | null;
  };
  counters: {
    mono: number | null;
    color: number | null;
  };
  monthlyVolume: {
    mono: number | null;
    color: number | null;
  };
  alerts: Array<{ type: string; message: string }>;
}

interface TonerStats {
  replacementsCount: number;
  stockQuantity: number;
  coverage: number | null;
}

interface TonerOrder {
  id: string;
  supply_name: string;
  supply_type: string | null;
  status: string;
  created_at: string;
  shipped_at: string | null;
  ddt_number: string | null;
}

interface MachineMPSStatusCardProps {
  machineId: string;
  brand: string;
  model: string;
  serialNumber: string;
  status: string;
}

export function MachineMPSStatusCard({
  machineId,
  brand,
  model,
  serialNumber,
  status
}: MachineMPSStatusCardProps) {
  const [mpsData, setMpsData] = useState<MPSData | null>(null);
  const [tonerOrders, setTonerOrders] = useState<TonerOrder[]>([]);
  const [tonerStats, setTonerStats] = useState<Record<string, TonerStats>>({});
  const [loading, setLoading] = useState(true);
  const [consumablesOpen, setConsumablesOpen] = useState(true);
  const [ordersOpen, setOrdersOpen] = useState(false);

  useEffect(() => {
    loadMPSData();
  }, [machineId]);

  const loadMPSData = async () => {
    try {
      // Load MPS cache data
      const { data: mpsCache } = await supabase
        .from('mps_device_cache')
        .select('*')
        .eq('machine_id', machineId)
        .maybeSingle();

      if (mpsCache) {
        setMpsData({
          deviceStatus: mpsCache.device_status,
          panelMessage: mpsCache.panel_message,
          lastErrorMessage: mpsCache.last_error_message,
          deviceStatusDescription: mpsCache.device_status_description,
          lastUpdate: mpsCache.last_update,
          tonerLevels: {
            black: mpsCache.toner_black,
            cyan: mpsCache.toner_cyan,
            magenta: mpsCache.toner_magenta,
            yellow: mpsCache.toner_yellow
          },
          counters: {
            mono: mpsCache.counter_mono,
            color: mpsCache.counter_color
          },
          monthlyVolume: {
            mono: mpsCache.monthly_mono_volume,
            color: mpsCache.monthly_color_volume
          },
          alerts: []
        });
      }

      // Load toner orders (current + delivered for replacements count)
      const { data: orders } = await supabase
        .from('toner_orders')
        .select('id, supply_name, supply_type, status, created_at, shipped_at')
        .eq('machine_id', machineId)
        .order('created_at', { ascending: false });

      // Calculate replacements per color (delivered orders)
      const deliveredOrders = (orders || []).filter(o => o.status === 'delivered');
      const stats: Record<string, TonerStats> = {
        black: { replacementsCount: 0, stockQuantity: 0, coverage: null },
        cyan: { replacementsCount: 0, stockQuantity: 0, coverage: null },
        magenta: { replacementsCount: 0, stockQuantity: 0, coverage: null },
        yellow: { replacementsCount: 0, stockQuantity: 0, coverage: null },
      };

      deliveredOrders.forEach(order => {
        const name = order.supply_name.toLowerCase();
        if (name.includes('black') || name.includes('nero')) {
          stats.black.replacementsCount++;
        } else if (name.includes('cyan') || name.includes('ciano')) {
          stats.cyan.replacementsCount++;
        } else if (name.includes('magenta')) {
          stats.magenta.replacementsCount++;
        } else if (name.includes('yellow') || name.includes('giallo')) {
          stats.yellow.replacementsCount++;
        }
      });

      setTonerStats(stats);

      // Filter active orders only
      const activeOrders = (orders || []).filter(o => 
        ['pending', 'approved', 'ordered', 'shipped'].includes(o.status)
      ).slice(0, 5);

      setTonerOrders(activeOrders.map(o => ({ 
        ...o, 
        ddt_number: null,
        supply_type: o.supply_type || null 
      })));
    } catch (error) {
      console.error('Error loading MPS data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = () => {
    const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
      installed: { label: 'Attiva', variant: 'default' },
      active: { label: 'Attiva', variant: 'default' },
      maintenance: { label: 'Manutenzione', variant: 'secondary' },
      offline: { label: 'Offline', variant: 'destructive' },
    };
    const config = statusConfig[status] || { label: status, variant: 'outline' as const };
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  const hasTonerData = mpsData && (
    mpsData.tonerLevels.black !== null ||
    mpsData.tonerLevels.cyan !== null ||
    mpsData.tonerLevels.magenta !== null ||
    mpsData.tonerLevels.yellow !== null
  );

  // Find order status for each toner color
  const getTonerOrderStatus = (colorName: string) => {
    const order = tonerOrders.find(o => 
      o.supply_name.toLowerCase().includes(colorName.toLowerCase())
    );
    return order ? { status: order.status, document: order.ddt_number } : null;
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10 rounded-lg">
              <Printer className="h-5 w-5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-base">
                {brand} {model}
              </CardTitle>
              <p className="text-sm text-muted-foreground">S/N: {serialNumber}</p>
            </div>
          </div>
          {getStatusBadge()}
        </div>
        
        {mpsData?.lastUpdate && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground mt-2">
            <RefreshCw className="h-3 w-3" />
            Ultimo aggiornamento: {format(new Date(mpsData.lastUpdate), "dd MMM yyyy, HH:mm", { locale: it })}
          </div>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Medie mensili - sempre visibile se disponibile */}
        {mpsData && (mpsData.monthlyVolume.mono !== null || mpsData.monthlyVolume.color !== null) && (
          <div className="p-3 bg-primary/5 border border-primary/20 rounded-lg">
            <div className="flex items-center gap-2 text-sm font-medium text-primary mb-2">
              <TrendingUp className="h-4 w-4" />
              Media Mensile
            </div>
            <div className="grid grid-cols-2 gap-4 text-center">
              {mpsData.monthlyVolume.mono !== null && (
                <div>
                  <p className="text-2xl font-bold">{mpsData.monthlyVolume.mono.toLocaleString('it-IT')}</p>
                  <p className="text-xs text-muted-foreground">pagine B/N / mese</p>
                </div>
              )}
              {mpsData.monthlyVolume.color !== null && mpsData.monthlyVolume.color > 0 && (
                <div>
                  <p className="text-2xl font-bold">{mpsData.monthlyVolume.color.toLocaleString('it-IT')}</p>
                  <p className="text-xs text-muted-foreground">pagine Colore / mese</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Contatori */}
        {mpsData && (mpsData.counters.mono !== null || mpsData.counters.color !== null) && (
          <div className="grid grid-cols-2 gap-3 p-3 bg-muted/50 rounded-lg">
            {mpsData.counters.mono !== null && (
              <div className="text-center">
                <p className="text-xs text-muted-foreground">Contatore B/N</p>
                <p className="text-lg font-semibold">{mpsData.counters.mono.toLocaleString('it-IT')}</p>
              </div>
            )}
            {mpsData.counters.color !== null && (
              <div className="text-center">
                <p className="text-xs text-muted-foreground">Contatore Colore</p>
                <p className="text-lg font-semibold">{mpsData.counters.color.toLocaleString('it-IT')}</p>
              </div>
            )}
          </div>
        )}

        {/* Livelli Consumabili */}
        {hasTonerData && (
          <Collapsible open={consumablesOpen} onOpenChange={setConsumablesOpen}>
            <CollapsibleTrigger className="flex items-center justify-between w-full py-2 text-sm font-medium hover:bg-muted/50 rounded-lg px-2 -mx-2">
              <span>Livelli Consumabili</span>
              <ChevronDown className={cn(
                "h-4 w-4 transition-transform",
                consumablesOpen && "rotate-180"
              )} />
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-2 pt-2">
              {mpsData.tonerLevels.black !== null && (
                <TonerLevelBar 
                  label="Nero" 
                  level={mpsData.tonerLevels.black}
                  color="black"
                  orderStatus={getTonerOrderStatus('black')?.status || getTonerOrderStatus('nero')?.status}
                  orderDocument={getTonerOrderStatus('black')?.document || getTonerOrderStatus('nero')?.document}
                  replacementsCount={tonerStats.black?.replacementsCount}
                  stockQuantity={tonerStats.black?.stockQuantity}
                  coverage={tonerStats.black?.coverage}
                />
              )}
              {mpsData.tonerLevels.cyan !== null && (
                <TonerLevelBar 
                  label="Ciano" 
                  level={mpsData.tonerLevels.cyan}
                  color="cyan"
                  orderStatus={getTonerOrderStatus('cyan')?.status || getTonerOrderStatus('ciano')?.status}
                  orderDocument={getTonerOrderStatus('cyan')?.document || getTonerOrderStatus('ciano')?.document}
                  replacementsCount={tonerStats.cyan?.replacementsCount}
                  stockQuantity={tonerStats.cyan?.stockQuantity}
                  coverage={tonerStats.cyan?.coverage}
                />
              )}
              {mpsData.tonerLevels.magenta !== null && (
                <TonerLevelBar 
                  label="Magenta" 
                  level={mpsData.tonerLevels.magenta}
                  color="magenta"
                  orderStatus={getTonerOrderStatus('magenta')?.status}
                  orderDocument={getTonerOrderStatus('magenta')?.document}
                  replacementsCount={tonerStats.magenta?.replacementsCount}
                  stockQuantity={tonerStats.magenta?.stockQuantity}
                  coverage={tonerStats.magenta?.coverage}
                />
              )}
              {mpsData.tonerLevels.yellow !== null && (
                <TonerLevelBar 
                  label="Giallo" 
                  level={mpsData.tonerLevels.yellow}
                  color="yellow"
                  orderStatus={getTonerOrderStatus('yellow')?.status || getTonerOrderStatus('giallo')?.status}
                  orderDocument={getTonerOrderStatus('yellow')?.document || getTonerOrderStatus('giallo')?.document}
                  replacementsCount={tonerStats.yellow?.replacementsCount}
                  stockQuantity={tonerStats.yellow?.stockQuantity}
                  coverage={tonerStats.yellow?.coverage}
                />
              )}
            </CollapsibleContent>
          </Collapsible>
        )}

        {/* Ordini in corso */}
        {tonerOrders.length > 0 && (
          <Collapsible open={ordersOpen} onOpenChange={setOrdersOpen}>
            <CollapsibleTrigger className="flex items-center justify-between w-full py-2 text-sm font-medium hover:bg-muted/50 rounded-lg px-2 -mx-2">
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4" />
                <span>Ordini in Corso ({tonerOrders.length})</span>
              </div>
              <ChevronDown className={cn(
                "h-4 w-4 transition-transform",
                ordersOpen && "rotate-180"
              )} />
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-2 pt-2">
              {tonerOrders.map((order) => (
                <div key={order.id} className="flex items-center justify-between p-2 bg-muted/30 rounded-lg text-sm">
                  <div>
                    <p className="font-medium">{order.supply_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {format(new Date(order.created_at), "dd/MM/yyyy", { locale: it })}
                    </p>
                  </div>
                  <Badge variant={
                    order.status === 'shipped' ? 'default' :
                    order.status === 'ordered' ? 'secondary' :
                    'outline'
                  }>
                    {order.status === 'shipped' ? `🚚 ${order.ddt_number || 'Spedito'}` :
                     order.status === 'ordered' ? '📋 Ordinato' :
                     order.status === 'approved' ? '✓ Approvato' :
                     '⏳ In attesa'}
                  </Badge>
                </div>
              ))}
            </CollapsibleContent>
          </Collapsible>
        )}

        {/* Stato dispositivo, messaggi pannello, errori */}
        {mpsData && (mpsData.deviceStatus || mpsData.panelMessage || mpsData.deviceStatusDescription) && (
          <div className="space-y-2">
            {mpsData.deviceStatus && (
              <div className="flex items-center gap-2 text-sm">
                <Activity className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">Stato:</span>
                <Badge variant="outline">{translateMPSMessage(mpsData.deviceStatus)}</Badge>
              </div>
            )}
            {mpsData.deviceStatusDescription && mpsData.deviceStatusDescription !== mpsData.deviceStatus && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Activity className="h-3 w-3" />
                <span>{translateMPSMessage(mpsData.deviceStatusDescription)}</span>
              </div>
            )}
            {mpsData.panelMessage && (
              <div className="flex items-center gap-2 p-2 bg-muted/50 rounded-lg text-xs">
                <MessageSquare className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span>{translateMPSMessage(mpsData.panelMessage)}</span>
              </div>
            )}
          </div>
        )}

        {/* Ultimo errore */}
        {mpsData?.lastErrorMessage && (
          <div className="flex items-center gap-2 p-2 bg-destructive/10 rounded-lg text-xs text-destructive">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{translateMPSMessage(mpsData.lastErrorMessage)}</span>
          </div>
        )}

        {/* Alert */}
        {mpsData?.alerts && mpsData.alerts.length > 0 && (
          <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
            <div className="flex items-center gap-2 text-yellow-700 text-sm font-medium mb-2">
              <AlertTriangle className="h-4 w-4" />
              Alert Attivi
            </div>
            <div className="space-y-1">
              {mpsData.alerts.map((alert, idx) => (
                <p key={idx} className="text-xs text-yellow-600">
                  • {translateMPSMessage(alert.message)}
                </p>
              ))}
            </div>
          </div>
        )}

        {/* Loading state */}
        {loading && (
          <div className="text-center py-4 text-muted-foreground text-sm">
            Caricamento dati...
          </div>
        )}

        {/* No MPS data */}
        {!loading && !mpsData && (
          <div className="text-center py-4 text-muted-foreground text-sm">
            Dati MPS non disponibili per questa macchina
          </div>
        )}
      </CardContent>
    </Card>
  );
}
