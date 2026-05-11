import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { 
  Printer, 
  ExternalLink,
  Building2,
  Calendar
} from "lucide-react";
import { useModelLinkedMachines } from "@/hooks/useMachineModels";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { it } from "date-fns/locale";

interface ModelLinkedMachinesTabProps {
  modelId: string;
}

const STATUS_LABELS: Record<string, { label: string; className: string }> = {
  active: { label: "Attiva", className: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100" },
  inactive: { label: "Inattiva", className: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-100" },
  maintenance: { label: "In Manutenzione", className: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-100" },
  retired: { label: "Dismessa", className: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-100" },
};

export function ModelLinkedMachinesTab({ modelId }: ModelLinkedMachinesTabProps) {
  const { data: machines, isLoading } = useModelLinkedMachines(modelId);
  const navigate = useNavigate();

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-64" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-48 w-full" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Printer className="w-5 h-5" />
          Macchine Collegate
        </CardTitle>
        <CardDescription>
          {machines?.length || 0} macchine utilizzano questo modello
        </CardDescription>
      </CardHeader>
      <CardContent>
        {machines?.length === 0 ? (
          <div className="text-center py-12">
            <Printer className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">Nessuna macchina collegata</h3>
            <p className="text-muted-foreground">
              Le macchine verranno collegate automaticamente o manualmente
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Seriale</TableHead>
                <TableHead>Macchina</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead>Installazione</TableHead>
                <TableHead>Stato</TableHead>
                <TableHead className="text-right">Azioni</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {machines?.map((machine: any) => {
                const statusInfo = STATUS_LABELS[machine.status] || STATUS_LABELS.active;
                return (
                  <TableRow key={machine.id}>
                    <TableCell className="font-mono text-sm font-medium">
                      {machine.serial_number}
                    </TableCell>
                    <TableCell>
                      <div>
                        <p className="font-medium">{machine.brand} {machine.model}</p>
                        {machine.machine_type && (
                          <p className="text-xs text-muted-foreground">{machine.machine_type}</p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {machine.client ? (
                        <div className="flex items-center gap-1">
                          <Building2 className="w-4 h-4 text-muted-foreground" />
                          <span className="truncate max-w-[200px]">
                            {machine.client.company_name}
                          </span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {machine.installation_date ? (
                        <div className="flex items-center gap-1 text-sm">
                          <Calendar className="w-4 h-4 text-muted-foreground" />
                          {format(new Date(machine.installation_date), "dd MMM yyyy", { locale: it })}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge className={statusInfo.className}>
                        {statusInfo.label}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => navigate(`/macchine/${machine.id}`)}
                      >
                        <ExternalLink className="w-4 h-4" />
                      </Button>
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
