import { useState } from "react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { Trash2, Loader2, TrendingUp } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useDeleteMeterReading } from "@/hooks/useDeleteMeterReading";
import { cn } from "@/lib/utils";

interface MeterReading {
  id: string;
  reading_date: string;
  reading_at?: string;
  counter_bw: number;
  counter_color?: number;
  delta_bw: number;
  delta_color?: number;
  source: string;
  notes?: string;
}

interface MeterReadingsTableProps {
  readings: MeterReading[];
  showColorCounter: boolean;
  isMobile?: boolean;
}

// Mobile card component for readings
const ReadingCard = ({ 
  reading, 
  showColorCounter,
  onDelete,
  isDeleting
}: { 
  reading: MeterReading; 
  showColorCounter: boolean;
  onDelete: () => void;
  isDeleting: boolean;
}) => (
  <Card className="mb-3">
    <CardContent className="p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium">{format(new Date(reading.reading_at || reading.reading_date), "dd/MM/yyyy HH:mm", { locale: it })}</span>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs capitalize">{reading.source}</Badge>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-destructive hover:text-destructive"
            onClick={onDelete}
            disabled={isDeleting}
          >
            {isDeleting ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <span className="text-muted-foreground">B/N: </span>
          <span className="font-mono font-medium">{reading.counter_bw.toLocaleString()}</span>
          {reading.delta_bw > 0 && (
            <span className="text-xs text-green-600 ml-1">+{reading.delta_bw.toLocaleString()}</span>
          )}
        </div>
        {showColorCounter && reading.counter_color && reading.counter_color > 0 && (
          <div>
            <span className="text-muted-foreground">Colore: </span>
            <span className="font-mono font-medium">{reading.counter_color?.toLocaleString() || "-"}</span>
            {reading.delta_color && reading.delta_color > 0 && (
              <span className="text-xs text-green-600 ml-1">+{reading.delta_color.toLocaleString()}</span>
            )}
          </div>
        )}
      </div>
      {reading.notes && (
        <p className="text-xs text-muted-foreground mt-2 pt-2 border-t">{reading.notes}</p>
      )}
    </CardContent>
  </Card>
);

export function MeterReadingsTable({ readings, showColorCounter, isMobile }: MeterReadingsTableProps) {
  const deleteMutation = useDeleteMeterReading();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedReading, setSelectedReading] = useState<MeterReading | null>(null);

  const handleDeleteClick = (reading: MeterReading) => {
    setSelectedReading(reading);
    setDeleteDialogOpen(true);
  };

  const handleConfirmDelete = () => {
    if (selectedReading) {
      deleteMutation.mutate(selectedReading.id);
    }
    setDeleteDialogOpen(false);
    setSelectedReading(null);
  };

  // Calculate monthly averages with more detail
  const monthlyStats = (() => {
    if (readings.length < 2) return null;
    
    const sortedReadings = [...readings].sort(
      (a, b) => new Date(a.reading_at || a.reading_date).getTime() - new Date(b.reading_at || b.reading_date).getTime()
    );
    
    const firstReading = sortedReadings[0];
    const lastReading = sortedReadings[sortedReadings.length - 1];
    
    const firstDate = new Date(firstReading.reading_at || firstReading.reading_date);
    const lastDate = new Date(lastReading.reading_at || lastReading.reading_date);
    
    // Calculate days difference for more accurate average
    const daysDiff = Math.max(1, Math.round((lastDate.getTime() - firstDate.getTime()) / (1000 * 60 * 60 * 24)));
    const monthsDiff = Math.max(1, daysDiff / 30.44); // Average days per month
    
    const totalDeltaBw = lastReading.counter_bw - firstReading.counter_bw;
    const totalDeltaColor = (lastReading.counter_color || 0) - (firstReading.counter_color || 0);
    
    // Calculate daily average
    const dailyAvgBw = totalDeltaBw / daysDiff;
    const dailyAvgColor = totalDeltaColor / daysDiff;
    
    // Monthly average (30.44 days)
    const monthlyAvgBw = Math.round(dailyAvgBw * 30.44);
    const monthlyAvgColor = Math.round(dailyAvgColor * 30.44);
    
    return {
      avgBw: monthlyAvgBw,
      avgColor: monthlyAvgColor,
      totalBw: totalDeltaBw,
      totalColor: totalDeltaColor,
      days: daysDiff,
      months: Math.round(monthsDiff * 10) / 10, // 1 decimal
      firstDate,
      lastDate,
      readingsCount: readings.length,
    };
  })();

  if (isMobile) {
    return (
      <>
        {/* Monthly Average Card */}
        {monthlyStats && (
          <Card className="mb-4 border-primary/20 bg-primary/5">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-primary" />
                  <span className="text-sm font-medium">Statistiche</span>
                </div>
                <span className="text-xs text-muted-foreground">
                  {format(monthlyStats.firstDate, "dd/MM/yy", { locale: it })} - {format(monthlyStats.lastDate, "dd/MM/yy", { locale: it })}
                </span>
              </div>
              
              <div className="grid grid-cols-2 gap-3 mb-3">
                <div className="text-center p-2 bg-background rounded">
                  <div className="text-xl font-bold font-mono">{monthlyStats.avgBw.toLocaleString()}</div>
                  <div className="text-xs text-muted-foreground">B/N / mese</div>
                </div>
                {showColorCounter && (
                  <div className="text-center p-2 bg-background rounded">
                    <div className="text-xl font-bold font-mono text-blue-600">{monthlyStats.avgColor.toLocaleString()}</div>
                    <div className="text-xs text-blue-600">Colore / mese</div>
                  </div>
                )}
              </div>
              
              <div className="flex justify-between text-xs text-muted-foreground pt-2 border-t">
                <span>{monthlyStats.readingsCount} letture in {monthlyStats.days} giorni</span>
                <span>Totale: {monthlyStats.totalBw.toLocaleString()} B/N{showColorCounter ? ` + ${monthlyStats.totalColor.toLocaleString()} col` : ''}</span>
              </div>
            </CardContent>
          </Card>
        )}
        
        <div className="space-y-3">
          {readings.slice(0, 10).map((reading) => (
            <ReadingCard 
              key={reading.id} 
              reading={reading} 
              showColorCounter={showColorCounter}
              onDelete={() => handleDeleteClick(reading)}
              isDeleting={deleteMutation.isPending && selectedReading?.id === reading.id}
            />
          ))}
        </div>
        
        <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Eliminare questa lettura?</AlertDialogTitle>
              <AlertDialogDescription>
                Questa azione non può essere annullata. La lettura verrà eliminata permanentemente.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Annulla</AlertDialogCancel>
              <AlertDialogAction onClick={handleConfirmDelete} className="bg-destructive text-destructive-foreground">
                Elimina
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </>
    );
  }

  return (
    <>
      {/* Monthly Average Banner */}
      {monthlyStats && (
        <div className="mb-4 p-4 rounded-lg border border-primary/20 bg-primary/5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              <span className="font-medium">Statistiche Consumo</span>
            </div>
            <span className="text-sm text-muted-foreground">
              {format(monthlyStats.firstDate, "dd MMM yyyy", { locale: it })} - {format(monthlyStats.lastDate, "dd MMM yyyy", { locale: it })}
            </span>
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center p-3 bg-background rounded-lg">
              <div className="text-2xl font-bold font-mono">{monthlyStats.avgBw.toLocaleString()}</div>
              <div className="text-xs text-muted-foreground">copie B/N / mese</div>
            </div>
            {showColorCounter && (
              <div className="text-center p-3 bg-background rounded-lg">
                <div className="text-2xl font-bold font-mono text-blue-600">{monthlyStats.avgColor.toLocaleString()}</div>
                <div className="text-xs text-blue-600">copie Colore / mese</div>
              </div>
            )}
            <div className="text-center p-3 bg-background rounded-lg">
              <div className="text-2xl font-bold font-mono text-green-600">{monthlyStats.totalBw.toLocaleString()}</div>
              <div className="text-xs text-muted-foreground">totale B/N</div>
            </div>
            {showColorCounter && (
              <div className="text-center p-3 bg-background rounded-lg">
                <div className="text-2xl font-bold font-mono text-purple-600">{monthlyStats.totalColor.toLocaleString()}</div>
                <div className="text-xs text-muted-foreground">totale Colore</div>
              </div>
            )}
          </div>
          
          <div className="flex justify-between text-xs text-muted-foreground mt-3 pt-3 border-t">
            <span>{monthlyStats.readingsCount} letture analizzate</span>
            <span>Periodo: {monthlyStats.days} giorni ({monthlyStats.months} mesi)</span>
          </div>
        </div>
      )}
      
      <ScrollArea className="w-full">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Data e Ora</TableHead>
              <TableHead className="text-right">B/N</TableHead>
              {showColorCounter && <TableHead className="text-right">Colore</TableHead>}
              <TableHead className="text-right">Delta B/N</TableHead>
              {showColorCounter && <TableHead className="text-right">Delta Colore</TableHead>}
              <TableHead>Fonte</TableHead>
              <TableHead>Note</TableHead>
              <TableHead className="w-[50px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {readings.slice(0, 20).map((reading) => (
              <TableRow key={reading.id} className={cn(reading.source === "installazione" && "bg-primary/5")}>
                <TableCell className="whitespace-nowrap">
                  {format(new Date(reading.reading_at || reading.reading_date), "dd/MM/yyyy HH:mm", { locale: it })}
                </TableCell>
                <TableCell className="text-right font-mono">{reading.counter_bw.toLocaleString()}</TableCell>
                {showColorCounter && (
                  <TableCell className="text-right font-mono">{reading.counter_color?.toLocaleString() || "-"}</TableCell>
                )}
                <TableCell className="text-right font-mono text-muted-foreground">
                  {reading.delta_bw ? `+${reading.delta_bw.toLocaleString()}` : "-"}
                </TableCell>
                {showColorCounter && (
                  <TableCell className="text-right font-mono text-muted-foreground">
                    {reading.delta_color ? `+${reading.delta_color.toLocaleString()}` : "-"}
                  </TableCell>
                )}
                <TableCell>
                  <Badge 
                    variant={reading.source === "installazione" ? "default" : "outline"} 
                    className="text-xs capitalize"
                  >
                    {reading.source}
                  </Badge>
                </TableCell>
                <TableCell className="max-w-[150px] truncate">{reading.notes || "-"}</TableCell>
                <TableCell>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                    onClick={() => handleDeleteClick(reading)}
                    disabled={deleteMutation.isPending && selectedReading?.id === reading.id}
                  >
                    {deleteMutation.isPending && selectedReading?.id === reading.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </ScrollArea>
      
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare questa lettura?</AlertDialogTitle>
            <AlertDialogDescription>
              Questa azione non può essere annullata. La lettura del{" "}
              {selectedReading && format(new Date(selectedReading.reading_at || selectedReading.reading_date), "dd/MM/yyyy HH:mm", { locale: it })}{" "}
              verrà eliminata permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmDelete} className="bg-destructive text-destructive-foreground">
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
