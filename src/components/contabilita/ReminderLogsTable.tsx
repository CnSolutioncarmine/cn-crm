import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow 
} from "@/components/ui/table";
import { History, CheckCircle, XCircle, Clock, Mail } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useReminderLogs } from "@/hooks/useReminderSettings";

const STATUS_CONFIG = {
  sent: { label: 'Inviato', variant: 'default' as const, icon: CheckCircle },
  pending: { label: 'In attesa', variant: 'secondary' as const, icon: Clock },
  failed: { label: 'Fallito', variant: 'destructive' as const, icon: XCircle },
  no_api_key: { label: 'No API Key', variant: 'outline' as const, icon: Mail },
  dry_run: { label: 'Anteprima', variant: 'outline' as const, icon: Mail },
};

const LEVEL_LABELS = {
  1: 'Promemoria',
  2: '2° Sollecito',
  3: '3° Sollecito',
  4: 'Messa in Mora',
};

export function ReminderLogsTable() {
  const { data: logs = [], isLoading } = useReminderLogs();

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8">
          <div className="animate-pulse space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 bg-muted rounded" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <History className="h-5 w-5" />
          Storico Invii
        </CardTitle>
      </CardHeader>
      <CardContent>
        {logs.length === 0 ? (
          <p className="text-muted-foreground text-center py-8">
            Nessun sollecito inviato
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead>Livello</TableHead>
                <TableHead>Destinatario</TableHead>
                <TableHead>Oggetto</TableHead>
                <TableHead>Stato</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.map((log) => {
                const statusConfig = STATUS_CONFIG[log.status as keyof typeof STATUS_CONFIG] || STATUS_CONFIG.pending;
                const StatusIcon = statusConfig.icon;
                
                return (
                  <TableRow key={log.id}>
                    <TableCell className="whitespace-nowrap">
                      {format(new Date(log.sent_at), 'dd/MM/yyyy HH:mm', { locale: it })}
                    </TableCell>
                    <TableCell className="font-medium">
                      {log.client?.company_name || '-'}
                    </TableCell>
                    <TableCell>
                      <Badge 
                        variant={log.reminder_level >= 3 ? 'destructive' : 'secondary'}
                      >
                        {LEVEL_LABELS[log.reminder_level as keyof typeof LEVEL_LABELS] || `Livello ${log.reminder_level}`}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {log.recipient_email || '-'}
                    </TableCell>
                    <TableCell className="max-w-[200px] truncate">
                      {log.subject || '-'}
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusConfig.variant} className="gap-1">
                        <StatusIcon className="h-3 w-3" />
                        {statusConfig.label}
                      </Badge>
                      {log.error_message && (
                        <p className="text-xs text-destructive mt-1 truncate max-w-[150px]">
                          {log.error_message}
                        </p>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
