import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Printer, Wifi, WifiOff, ChevronRight } from 'lucide-react';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';

interface Machine {
  id: string;
  brand: string;
  model: string;
  serial_number: string;
  status: string;
  installation_date: string;
}

interface MPSData {
  machine_id: string;
  is_offline: boolean;
  toner_black: number | null;
  toner_cyan: number | null;
  toner_magenta: number | null;
  toner_yellow: number | null;
  counter_mono: number | null;
  counter_color: number | null;
}

interface CustomerMachinesQuickViewProps {
  machines: Machine[];
  mpsData: MPSData[];
  onViewAll: () => void;
  onMachineClick: (machine: Machine) => void;
}

export function CustomerMachinesQuickView({ 
  machines, 
  mpsData, 
  onViewAll,
  onMachineClick 
}: CustomerMachinesQuickViewProps) {
  const getMPSForMachine = (machineId: string) => {
    return mpsData.find(m => m.machine_id === machineId);
  };

  const getMinTonerLevel = (mps: MPSData | undefined) => {
    if (!mps) return null;
    const levels = [mps.toner_black, mps.toner_cyan, mps.toner_magenta, mps.toner_yellow]
      .filter(l => l !== null) as number[];
    if (levels.length === 0) return null;
    return Math.min(...levels);
  };

  const getTonerColor = (level: number | null) => {
    if (level === null) return 'bg-muted';
    if (level < 10) return 'bg-destructive';
    if (level < 20) return 'bg-warning';
    if (level < 50) return 'bg-amber-400';
    return 'bg-primary';
  };

  if (machines.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader className="p-3 pb-2 flex flex-row items-center justify-between">
        <CardTitle className="text-xs sm:text-base flex items-center gap-2">
          <Printer className="h-4 w-4 text-primary" />
          Le Tue Macchine
        </CardTitle>
        <Button variant="ghost" size="sm" onClick={onViewAll} className="h-7 text-[10px] sm:text-xs gap-1 px-2">
          Vedi tutte
          <ChevronRight className="h-3 w-3" />
        </Button>
      </CardHeader>
      <CardContent className="p-0 pb-3">
        <ScrollArea className="w-full">
          <div className="flex gap-2 px-3">
            {machines.slice(0, 6).map(machine => {
              const mps = getMPSForMachine(machine.id);
              const minToner = getMinTonerLevel(mps);
              const isOffline = mps?.is_offline ?? true;
              const totalCounter = (mps?.counter_mono || 0) + (mps?.counter_color || 0);

              return (
                <div
                  key={machine.id}
                  onClick={() => onMachineClick(machine)}
                  className="flex-shrink-0 w-[120px] sm:w-[150px] p-2.5 sm:p-3 rounded-lg border bg-card hover:bg-accent/50 active:scale-[0.98] cursor-pointer transition-all"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-1">
                      {isOffline ? (
                        <WifiOff className="h-3 w-3 text-destructive" />
                      ) : (
                        <Wifi className="h-3 w-3 text-primary" />
                      )}
                      <span className="text-[9px] text-muted-foreground">
                        {isOffline ? 'Off' : 'On'}
                      </span>
                    </div>
                    {minToner !== null && minToner < 20 && (
                      <Badge variant="destructive" className="text-[8px] h-4 px-1">
                        {minToner}%
                      </Badge>
                    )}
                  </div>
                  
                  <p className="font-medium text-[11px] sm:text-xs truncate">{machine.brand}</p>
                  <p className="text-[9px] sm:text-[10px] text-muted-foreground truncate mb-1.5">{machine.model}</p>
                  
                  {minToner !== null && (
                    <div className="space-y-0.5">
                      <div className="flex justify-between text-[9px]">
                        <span className="text-muted-foreground">Toner</span>
                        <span className="font-medium">{minToner}%</span>
                      </div>
                      <div className="h-1 rounded-full bg-muted overflow-hidden">
                        <div 
                          className={`h-full ${getTonerColor(minToner)} transition-all`}
                          style={{ width: `${minToner}%` }}
                        />
                      </div>
                    </div>
                  )}
                  
                  {totalCounter > 0 && (
                    <p className="text-[9px] text-muted-foreground mt-1.5 truncate">
                      {totalCounter.toLocaleString()} pag.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
