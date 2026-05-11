import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Activity, Wrench, TrendingUp, Clock, Euro, Package } from "lucide-react";
import { useMachineFullHistory } from "@/hooks/useMachineFullHistory";
import { format } from "date-fns";
import { it } from "date-fns/locale";

interface MachineFullHistoryPanelProps {
  machineId: string;
}

const statusColors: Record<string, string> = {
  open: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  in_progress: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
  closed: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  resolved: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300",
};

export function MachineFullHistoryPanel({ machineId }: MachineFullHistoryPanelProps) {
  const { data, isLoading } = useMachineFullHistory(machineId);

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-6 space-y-3">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-32 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (!data) return null;

  const costMap = new Map(data.costs.map(c => [c.ticket_id, c]));
  const partsMap = new Map(data.parts.map(p => [p.ticket_id, p.parts]));

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <Activity className="h-5 w-5" />
          Fascicolo Tecnico Completo
        </CardTitle>
        <div className="flex gap-4 text-sm">
          <div className="flex items-center gap-1">
            <Wrench className="h-4 w-4 text-muted-foreground" />
            <span>{data.total_interventions} interventi</span>
          </div>
          <div className="flex items-center gap-1">
            <Euro className="h-4 w-4 text-muted-foreground" />
            <span>€{data.total_cost.toFixed(2)} costi totali</span>
          </div>
          <div className="flex items-center gap-1">
            <Package className="h-4 w-4 text-muted-foreground" />
            <span>€{data.total_parts_cost.toFixed(2)} ricambi</span>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="interventions">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="interventions">Interventi</TabsTrigger>
            <TabsTrigger value="parts">Ricambi</TabsTrigger>
            <TabsTrigger value="counters">Contatori</TabsTrigger>
          </TabsList>

          <TabsContent value="interventions">
            <ScrollArea className="max-h-[400px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Ticket</TableHead>
                    <TableHead>Oggetto</TableHead>
                    <TableHead>Tecnico</TableHead>
                    <TableHead>Data</TableHead>
                    <TableHead>Stato</TableHead>
                    <TableHead className="text-right">Costo</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.tickets.map(t => (
                    <TableRow key={t.id}>
                      <TableCell className="font-mono text-xs">{t.ticket_number}</TableCell>
                      <TableCell className="max-w-[200px] truncate">{t.subject}</TableCell>
                      <TableCell className="text-sm">{t.technician_name || '-'}</TableCell>
                      <TableCell className="text-sm">{format(new Date(t.created_at), 'dd/MM/yy', { locale: it })}</TableCell>
                      <TableCell>
                        <Badge className={`text-xs ${statusColors[t.status] || ''}`}>{t.status}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {costMap.get(t.id) ? `€${costMap.get(t.id)!.total_cost.toFixed(2)}` : '-'}
                      </TableCell>
                    </TableRow>
                  ))}
                  {data.tickets.length === 0 && (
                    <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">Nessun intervento</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="parts">
            <ScrollArea className="max-h-[400px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Ticket</TableHead>
                    <TableHead>Ricambio</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead className="text-right">Qtà</TableHead>
                    <TableHead className="text-right">Costo</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.parts.flatMap(p =>
                    p.parts.map((part, i) => (
                      <TableRow key={`${p.ticket_id}-${i}`}>
                        <TableCell className="font-mono text-xs">
                          {data.tickets.find(t => t.id === p.ticket_id)?.ticket_number || '-'}
                        </TableCell>
                        <TableCell>{part.name}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-xs">{part.type}</Badge>
                        </TableCell>
                        <TableCell className="text-right">{part.quantity}</TableCell>
                        <TableCell className="text-right">€{(part.cost || 0).toFixed(2)}</TableCell>
                      </TableRow>
                    ))
                  )}
                  {data.parts.length === 0 && (
                    <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">Nessun ricambio</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="counters">
            <ScrollArea className="max-h-[400px]">
              {data.counters.length > 0 && Array.isArray(data.counters[0]) ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Data</TableHead>
                      <TableHead className="text-right">B/N</TableHead>
                      <TableHead className="text-right">Colore</TableHead>
                      <TableHead>Fonte</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(data.counters[0] as Array<{ date: string; mono: number | null; color: number | null; source: string | null }>).map((c, i) => (
                      <TableRow key={i}>
                        <TableCell>{format(new Date(c.date), 'dd/MM/yyyy', { locale: it })}</TableCell>
                        <TableCell className="text-right">{c.mono?.toLocaleString() || '-'}</TableCell>
                        <TableCell className="text-right">{c.color?.toLocaleString() || '-'}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{c.source || '-'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">Nessuna lettura contatori</p>
              )}
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
