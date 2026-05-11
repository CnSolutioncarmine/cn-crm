import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useTimeEntries, ClockType } from "@/hooks/useTimeEntries";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { 
  Clock, 
  MapPin, 
  ExternalLink,
  Loader2,
  Smartphone,
  LogIn,
  LogOut,
  Coffee
} from "lucide-react";

interface TimeEntriesDetailProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeId: string;
  employeeName: string;
  date: string;
}

const clockTypeConfig: Record<ClockType, { label: string; icon: typeof LogIn; className: string }> = {
  entrata: { label: "Entrata", icon: LogIn, className: "bg-emerald-500/10 text-emerald-500" },
  uscita: { label: "Uscita", icon: LogOut, className: "bg-red-500/10 text-red-500" },
  pausa_inizio: { label: "Inizio Pausa", icon: Coffee, className: "bg-amber-500/10 text-amber-500" },
  pausa_fine: { label: "Fine Pausa", icon: Coffee, className: "bg-blue-500/10 text-blue-500" },
};

export function TimeEntriesDetail({ open, onOpenChange, employeeId, employeeName, date }: TimeEntriesDetailProps) {
  const { data: entries, isLoading } = useTimeEntries(employeeId, date);

  const openInMaps = (lat: number, lon: number) => {
    window.open(`https://www.google.com/maps?q=${lat},${lon}`, "_blank");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Clock className="w-5 h-5" />
            Timbrature - {employeeName}
          </DialogTitle>
        </DialogHeader>
        
        <div className="text-center p-3 bg-muted rounded-lg mb-4">
          <div className="font-medium">
            {format(new Date(date), "EEEE d MMMM yyyy", { locale: it })}
          </div>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
        ) : entries && entries.length > 0 ? (
          <div className="space-y-3 max-h-[400px] overflow-y-auto">
            {entries.map((entry) => {
              const config = clockTypeConfig[entry.clock_type];
              const Icon = config.icon;
              
              return (
                <div 
                  key={entry.id} 
                  className="p-3 border border-border rounded-lg space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <Badge variant="outline" className={config.className}>
                      <Icon className="w-3 h-3 mr-1" />
                      {config.label}
                    </Badge>
                    <span className="font-mono text-lg font-bold">
                      {format(new Date(entry.clock_time), "HH:mm:ss")}
                    </span>
                  </div>

                  {/* Location */}
                  {entry.latitude && entry.longitude ? (
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <MapPin className="w-4 h-4 text-emerald-500" />
                        <span className="font-mono text-xs">
                          {entry.latitude.toFixed(6)}, {entry.longitude.toFixed(6)}
                        </span>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2"
                        onClick={() => openInMaps(entry.latitude!, entry.longitude!)}
                      >
                        <ExternalLink className="w-3 h-3 mr-1" />
                        Mappa
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <MapPin className="w-4 h-4 text-amber-500" />
                      <span className="italic">Posizione non disponibile</span>
                    </div>
                  )}

                  {/* Device info */}
                  {entry.device_info && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Smartphone className="w-3 h-3" />
                      <span className="truncate">{entry.device_info.substring(0, 50)}...</span>
                    </div>
                  )}

                  {/* Notes */}
                  {entry.notes && (
                    <p className="text-sm text-muted-foreground italic">
                      "{entry.notes}"
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            <Clock className="w-10 h-10 mx-auto mb-2 opacity-50" />
            <p>Nessuna timbratura per questo giorno</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}