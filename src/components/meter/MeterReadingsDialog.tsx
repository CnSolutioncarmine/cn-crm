import { useState, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { 
  Plus, 
  History, 
  Loader2,
  FileText,
  CalendarIcon,
  Clock
} from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { useMeterReadingsByMachine, useCreateMeterReading, type ReadingSource } from "@/hooks/useMeterReadings";
import { toast } from "sonner";

interface Machine {
  id: string;
  brand: string;
  model: string;
  serial_number: string;
  current_counter_bw?: number | null;
  current_counter_color?: number | null;
  machine_type?: string;
  category?: string;
  has_color_counter?: boolean;
}

interface MeterReadingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  machine: Machine | null;
  isCustomerPortal?: boolean;
}

export function MeterReadingsDialog({ 
  open, 
  onOpenChange, 
  machine,
  isCustomerPortal = false 
}: MeterReadingsDialogProps) {
  const [activeTab, setActiveTab] = useState("history");
  const [counterBw, setCounterBw] = useState("");
  const [counterColor, setCounterColor] = useState("");
  const [notes, setNotes] = useState("");
  const [readingDate, setReadingDate] = useState<Date>(new Date());
  const [readingTime, setReadingTime] = useState(format(new Date(), "HH:mm"));
  const [isTestReading, setIsTestReading] = useState(false);
  const [testCopiesBw, setTestCopiesBw] = useState("");
  const [testCopiesColor, setTestCopiesColor] = useState("");
  
  const { data: readingsRaw = [], isLoading } = useMeterReadingsByMachine(machine?.id || null);
  const createReading = useCreateMeterReading();

  const readings = useMemo(() => {
    const withKey = readingsRaw.map((r) => {
      const ts = new Date((r as any).reading_at || (r as any).reading_date || (r as any).created_at).getTime();
      return { ...r, __ts: Number.isFinite(ts) ? ts : 0 } as typeof r & { __ts: number };
    });

    // Sort by timestamp desc; if equal (e.g. backfilled midnight), sort by counters desc
    return withKey.sort((a, b) => {
      if (b.__ts !== a.__ts) return b.__ts - a.__ts;
      if ((b.counter_bw || 0) !== (a.counter_bw || 0)) return (b.counter_bw || 0) - (a.counter_bw || 0);
      return (b.counter_color || 0) - (a.counter_color || 0);
    });
  }, [readingsRaw]);

  // Calculate chronological bounds based on selected date+time
  const readingBounds = useMemo(() => {
    const [hours, minutes] = readingTime.split(":").map(Number);
    const selectedDt = new Date(readingDate);
    selectedDt.setHours(hours || 0, minutes || 0, 0, 0);
    const selectedTs = selectedDt.getTime();

    // readings is sorted desc by timestamp
    let prev: (typeof readings)[0] | null = null;
    let next: (typeof readings)[0] | null = null;

    for (const r of readings) {
      if (r.__ts < selectedTs) {
        if (!prev) prev = r;
      } else if (r.__ts > selectedTs) {
        next = r; // keep overwriting since array is desc; last one with __ts > selected is the closest above
      }
    }

    return {
      prev,
      next,
      minBw: prev ? prev.counter_bw : 0,
      minColor: prev ? (prev.counter_color || 0) : 0,
      maxBw: next ? next.counter_bw : null,
      maxColor: next ? (next.counter_color || 0) : null,
    };
  }, [readings, readingDate, readingTime]);

  // Latest reading for display purposes
  const currentCounters = useMemo(() => {
    if (readings.length > 0) {
      const latest = readings[0];
      return { bw: latest.counter_bw, color: latest.counter_color || 0 };
    }
    return { bw: machine?.current_counter_bw || 0, color: machine?.current_counter_color || 0 };
  }, [readings, machine]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!machine) return;
    
    const bw = parseInt(counterBw);
    const color = counterColor ? parseInt(counterColor) : undefined;
    
    if (isNaN(bw) || bw < 0) {
      toast.error("Inserire un valore valido per il contatore B/N");
      return;
    }

    // Chronological validation: must be >= previous reading and <= next reading
    if (bw < readingBounds.minBw) {
      toast.error(`Il contatore B/N deve essere >= ${readingBounds.minBw} (lettura precedente)`);
      return;
    }
    if (readingBounds.maxBw !== null && bw > readingBounds.maxBw) {
      toast.error(`Il contatore B/N deve essere <= ${readingBounds.maxBw} (lettura successiva)`);
      return;
    }

    if (color !== undefined) {
      if (color < readingBounds.minColor) {
        toast.error(`Il contatore colore deve essere >= ${readingBounds.minColor} (lettura precedente)`);
        return;
      }
      if (readingBounds.maxColor !== null && color > readingBounds.maxColor) {
        toast.error(`Il contatore colore deve essere <= ${readingBounds.maxColor} (lettura successiva)`);
        return;
      }
    }

    // Combine date and time
    const [hours, minutes] = readingTime.split(":").map(Number);
    const fullDateTime = new Date(readingDate);
    fullDateTime.setHours(hours, minutes, 0, 0);

    const readingAtIso = fullDateTime.toISOString();
    const readingDateOnly = readingAtIso.split("T")[0];

    try {
      await createReading.mutateAsync({
        machine_id: machine.id,
        reading_date: readingDateOnly,
        reading_at: readingAtIso,
        counter_bw: bw,
        counter_color: color,
        source: isCustomerPortal ? "portale" as ReadingSource : "manuale" as ReadingSource,
        notes: notes || undefined,
        is_test_reading: isTestReading,
        test_copies_bw: isTestReading ? parseInt(testCopiesBw) || 0 : 0,
        test_copies_color: isTestReading ? parseInt(testCopiesColor) || 0 : 0,
      });
      
      // Reset form
      setCounterBw("");
      setCounterColor("");
      setNotes("");
      setReadingDate(new Date());
      setReadingTime(format(new Date(), "HH:mm"));
      setIsTestReading(false);
      setTestCopiesBw("");
      setTestCopiesColor("");
      setActiveTab("history");
    } catch (error) {
      console.error(error);
    }
  };

  const getSourceLabel = (source: string) => {
    const labels: Record<string, string> = {
      manuale: "Manuale",
      mps_monitor: "MPS Monitor",
      email: "Email",
      portale: "Portale Cliente",
    };
    return labels[source] || source;
  };

  const formatReadingDate = (dateStr: string) => {
    const date = new Date(dateStr);
    // If the value includes a time component, show it (even 00:00 for legacy backfill)
    if (dateStr.includes("T")) {
      return format(date, "dd MMM yyyy 'alle' HH:mm", { locale: it });
    }
    return format(date, "dd MMMM yyyy", { locale: it });
  };

  if (!machine) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Letture Contatori
          </DialogTitle>
          <p className="text-sm text-muted-foreground">
            {machine.brand} {machine.model} - S/N: {machine.serial_number}
          </p>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 overflow-hidden flex flex-col">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="history" className="gap-2">
              <History className="h-4 w-4" />
              Storico
            </TabsTrigger>
            <TabsTrigger value="new" className="gap-2">
              <Plus className="h-4 w-4" />
              Nuova Lettura
            </TabsTrigger>
          </TabsList>

          <TabsContent value="history" className="mt-4 flex-1 overflow-hidden">
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : readings.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <FileText className="h-12 w-12 mx-auto mb-2 opacity-50" />
                <p>Nessuna lettura registrata</p>
              </div>
            ) : (
              <ScrollArea className="h-[350px] pr-4">
                <div className="space-y-3">
                  {readings.map((reading, index) => (
                    <div 
                      key={reading.id} 
                      className={cn(
                        "p-3 rounded-lg border",
                        index === 0 ? "bg-primary/5 border-primary/20" : "bg-muted/30"
                      )}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center gap-2">
                          {index === 0 && (
                            <Badge variant="default" className="text-xs">Ultima</Badge>
                          )}
                          <div className="text-sm font-medium">
                            {formatReadingDate(reading.reading_at || reading.reading_date)}
                          </div>
                        </div>
                        <Badge variant="outline" className="text-xs">
                          {getSourceLabel(reading.source)}
                        </Badge>
                        {((reading as any).is_test_reading || (reading as any).test_copies_bw > 0 || (reading as any).test_copies_color > 0) && (
                          <Badge variant="secondary" className="text-xs">🧪 Scatti prova</Badge>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-gray-500" />
                          <span className="text-muted-foreground">B/N: </span>
                          <span className="font-mono font-medium">
                            {reading.counter_bw.toLocaleString()}
                          </span>
                          {reading.delta_bw > 0 && (
                            <span className="text-xs text-green-600 font-medium">
                              +{reading.delta_bw.toLocaleString()}
                            </span>
                          )}
                        </div>
                        {reading.counter_color > 0 && (
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-gradient-to-r from-cyan-500 via-yellow-500 to-magenta-500" />
                            <span className="text-muted-foreground">Colore: </span>
                            <span className="font-mono font-medium">
                              {reading.counter_color.toLocaleString()}
                            </span>
                            {reading.delta_color > 0 && (
                              <span className="text-xs text-green-600 font-medium">
                                +{reading.delta_color.toLocaleString()}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                      {reading.notes && (
                        <p className="text-xs text-muted-foreground mt-2 italic border-t pt-2">
                          {reading.notes}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </TabsContent>

          <TabsContent value="new" className="mt-4 flex-1 overflow-auto">
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Chronological range info */}
              <div className="bg-muted/50 p-3 rounded-lg text-sm border">
                <p className="font-medium mb-2 flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Range valido per la data selezionata:
                </p>
                <div className="flex gap-6 flex-wrap">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-gray-500" />
                    <span>B/N:</span>
                    <strong className="font-mono">
                      {readingBounds.minBw.toLocaleString()}
                      {readingBounds.maxBw !== null ? ` – ${readingBounds.maxBw.toLocaleString()}` : "+"}
                    </strong>
                  </div>
                  {machine.has_color_counter !== false && machine.machine_type !== "mono" && (
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-gradient-to-r from-cyan-500 via-yellow-500 to-magenta-500" />
                      <span>Colore:</span>
                      <strong className="font-mono">
                        {readingBounds.minColor.toLocaleString()}
                        {readingBounds.maxColor !== null ? ` – ${readingBounds.maxColor.toLocaleString()}` : "+"}
                      </strong>
                    </div>
                  )}
                </div>
                {readingBounds.prev && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Lettura precedente: {formatReadingDate(readingBounds.prev.reading_at || readingBounds.prev.reading_date)} — B/N {readingBounds.prev.counter_bw.toLocaleString()}{readingBounds.prev.counter_color != null ? ` | Colore ${readingBounds.prev.counter_color.toLocaleString()}` : ""}
                  </p>
                )}
                {readingBounds.next && (
                  <p className="text-xs text-muted-foreground">
                    Lettura successiva: {formatReadingDate(readingBounds.next.reading_at || readingBounds.next.reading_date)} — B/N {readingBounds.next.counter_bw.toLocaleString()}{readingBounds.next.counter_color != null ? ` | Colore ${readingBounds.next.counter_color.toLocaleString()}` : ""}
                  </p>
                )}
              </div>

              {/* Date and Time picker */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Data lettura *</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={cn(
                          "w-full justify-start text-left font-normal",
                          !readingDate && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {readingDate ? format(readingDate, "dd/MM/yyyy", { locale: it }) : "Seleziona data"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={readingDate}
                        onSelect={(date) => date && setReadingDate(date)}
                        disabled={(date) => date > new Date()}
                        initialFocus
                        className="p-3 pointer-events-auto"
                        locale={it}
                      />
                    </PopoverContent>
                  </Popover>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="reading_time">Ora lettura *</Label>
                  <div className="relative">
                    <Clock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="reading_time"
                      type="time"
                      value={readingTime}
                      onChange={(e) => setReadingTime(e.target.value)}
                      className="pl-10"
                      required
                    />
                  </div>
                </div>
              </div>

              {/* Counter inputs */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="counter_bw" className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-gray-500" />
                    Contatore B/N *
                  </Label>
                  <Input
                    id="counter_bw"
                    type="number"
                    min={readingBounds.minBw}
                    max={readingBounds.maxBw ?? undefined}
                    value={counterBw}
                    onChange={(e) => setCounterBw(e.target.value)}
                    placeholder={readingBounds.maxBw !== null ? `${readingBounds.minBw.toLocaleString()} – ${readingBounds.maxBw.toLocaleString()}` : `Min: ${readingBounds.minBw.toLocaleString()}`}
                    required
                  />
                </div>

                {machine.has_color_counter !== false && machine.machine_type !== "mono" && (
                  <div className="space-y-2">
                    <Label htmlFor="counter_color" className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-gradient-to-r from-cyan-500 via-yellow-500 to-magenta-500" />
                      Contatore Colore
                    </Label>
                    <Input
                      id="counter_color"
                      type="number"
                      min={readingBounds.minColor}
                      max={readingBounds.maxColor ?? undefined}
                      value={counterColor}
                      onChange={(e) => setCounterColor(e.target.value)}
                      placeholder={readingBounds.maxColor !== null ? `${readingBounds.minColor.toLocaleString()} – ${readingBounds.maxColor.toLocaleString()}` : `Min: ${readingBounds.minColor.toLocaleString()}`}
                    />
                  </div>
                )}
              </div>

              {/* Test copies toggle */}
              {!isCustomerPortal && (
                <div className="space-y-3 border rounded-lg p-3 bg-muted/30">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="is_test_reading"
                      checked={isTestReading}
                      onChange={(e) => setIsTestReading(e.target.checked)}
                      className="rounded border-input"
                    />
                    <Label htmlFor="is_test_reading" className="text-sm font-medium cursor-pointer">
                      🧪 Scatti prova (non conteggiati per fatturazione)
                    </Label>
                  </div>
                  {isTestReading && (
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label htmlFor="test_bw" className="text-xs">Copie prova B/N</Label>
                        <Input
                          id="test_bw"
                          type="number"
                          min={0}
                          value={testCopiesBw}
                          onChange={(e) => setTestCopiesBw(e.target.value)}
                          placeholder="0"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="test_color" className="text-xs">Copie prova Colore</Label>
                        <Input
                          id="test_color"
                          type="number"
                          min={0}
                          value={testCopiesColor}
                          onChange={(e) => setTestCopiesColor(e.target.value)}
                          placeholder="0"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="notes">Note (opzionale)</Label>
                <Textarea
                  id="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Eventuali note sulla lettura..."
                  rows={2}
                />
              </div>

              <Button 
                type="submit" 
                className="w-full"
                disabled={createReading.isPending}
              >
                {createReading.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Registrazione...
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4 mr-2" />
                    Registra Lettura
                  </>
                )}
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
