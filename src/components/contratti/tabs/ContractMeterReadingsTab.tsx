import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { BarChart3, Plus, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useState } from "react";

import { useMeterReadingsByMachine } from "@/hooks/useMeterReadings";
import { MeterReadingsDialog } from "@/components/meter/MeterReadingsDialog";
import {
  ChartContainer,
  ChartConfig,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Legend, Area, AreaChart } from "recharts";

interface ContractMeterReadingsTabProps {
  contractId: string;
  machineId: string | null;
}

const chartConfig: ChartConfig = {
  bw: {
    label: "B/N",
    color: "hsl(var(--primary))",
  },
  color: {
    label: "Colore",
    color: "hsl(var(--chart-2))",
  },
};

export function ContractMeterReadingsTab({ contractId, machineId }: ContractMeterReadingsTabProps) {
  const { data: readings = [], isLoading } = useMeterReadingsByMachine(machineId);
  const [dialogOpen, setDialogOpen] = useState(false);

  // Prepare chart data (last 12 readings reversed for chronological order)
  const chartData = [...readings]
    .slice(0, 12)
    .reverse()
    .map((reading) => ({
      date: format(new Date(reading.reading_date), "MMM yy", { locale: it }),
      bw: reading.counter_bw,
      color: reading.counter_color || 0,
      delta_bw: reading.delta_bw || 0,
      delta_color: reading.delta_color || 0,
    }));

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (!machineId) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <BarChart3 className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
          <h3 className="text-lg font-medium mb-2">Nessuna macchina associata</h3>
          <p className="text-muted-foreground">
            Associa una macchina al contratto per visualizzare le letture contatori.
          </p>
        </CardContent>
      </Card>
    );
  }

  // Calculate totals
  const totalCopiesBW = readings.reduce((sum, r) => sum + (r.delta_bw || 0), 0);
  const totalCopiesColor = readings.reduce((sum, r) => sum + (r.delta_color || 0), 0);
  const totalExcess = readings.reduce((sum, r) => sum + (r.excess_cost || 0), 0);
  const unbilledExcess = readings.filter(r => !r.billed).reduce((sum, r) => sum + (r.excess_cost || 0), 0);

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Letture Totali</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{readings.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Copie B/N Totali</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalCopiesBW.toLocaleString("it-IT")}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Copie Colore Totali</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalCopiesColor.toLocaleString("it-IT")}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Extra non Fatturate</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">
              € {unbilledExcess.toLocaleString("it-IT", { minimumFractionDigits: 2 })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Chart */}
      {chartData.length > 1 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Andamento Contatori</CardTitle>
          </CardHeader>
          <CardContent>
            <ChartContainer config={chartConfig} className="h-[300px] w-full">
              <AreaChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="delta_bw"
                  name="Copie B/N"
                  stroke="var(--color-bw)"
                  fill="var(--color-bw)"
                  fillOpacity={0.3}
                />
                <Area
                  type="monotone"
                  dataKey="delta_color"
                  name="Copie Colore"
                  stroke="var(--color-color)"
                  fill="var(--color-color)"
                  fillOpacity={0.3}
                />
              </AreaChart>
            </ChartContainer>
          </CardContent>
        </Card>
      )}

      {/* Readings Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">Storico Letture</CardTitle>
          <Button onClick={() => setDialogOpen(true)} size="sm">
            <Plus className="h-4 w-4 mr-2" />
            Nuova Lettura
          </Button>
        </CardHeader>
        <CardContent>
          {readings.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <BarChart3 className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>Nessuna lettura registrata</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead className="text-right">Contatore B/N</TableHead>
                  <TableHead className="text-right">Contatore Colore</TableHead>
                  <TableHead className="text-right">Delta B/N</TableHead>
                  <TableHead className="text-right">Delta Colore</TableHead>
                  <TableHead className="text-right">Eccedenza</TableHead>
                  <TableHead>Stato</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {readings.slice(0, 20).map((reading) => (
                  <TableRow key={reading.id}>
                    <TableCell>
                      {format(new Date(reading.reading_date), "dd/MM/yyyy", { locale: it })}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {reading.counter_bw.toLocaleString("it-IT")}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {(reading.counter_color || 0).toLocaleString("it-IT")}
                    </TableCell>
                    <TableCell className="text-right">
                      {reading.delta_bw ? (
                        <span className="flex items-center justify-end gap-1">
                          {reading.delta_bw > 0 ? (
                            <TrendingUp className="h-3 w-3 text-emerald-500" />
                          ) : (
                            <Minus className="h-3 w-3 text-muted-foreground" />
                          )}
                          {reading.delta_bw.toLocaleString("it-IT")}
                        </span>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {reading.delta_color ? (
                        <span className="flex items-center justify-end gap-1">
                          {reading.delta_color > 0 ? (
                            <TrendingUp className="h-3 w-3 text-emerald-500" />
                          ) : (
                            <Minus className="h-3 w-3 text-muted-foreground" />
                          )}
                          {reading.delta_color.toLocaleString("it-IT")}
                        </span>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {reading.excess_cost && reading.excess_cost > 0 ? (
                        <span className="text-amber-600 font-medium">
                          € {reading.excess_cost.toLocaleString("it-IT", { minimumFractionDigits: 2 })}
                        </span>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                    <TableCell>
                      {reading.billed ? (
                        <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600">
                          Fatturata
                        </Badge>
                      ) : reading.excess_cost && reading.excess_cost > 0 ? (
                        <Badge variant="outline" className="bg-amber-500/10 text-amber-600">
                          Da fatturare
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-muted-foreground">
                          OK
                        </Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Meter Reading Dialog */}
      <MeterReadingsDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        machine={{ id: machineId } as any}
      />
    </div>
  );
}
