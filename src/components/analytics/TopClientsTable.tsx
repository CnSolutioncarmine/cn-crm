import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useTopClients } from "@/hooks/useCashFlowAnalytics";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendingUp, TrendingDown, Minus, Building2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function TopClientsTable() {
  const { data: clients, isLoading } = useTopClients(10);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("it-IT", {
      style: "currency",
      currency: "EUR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-40" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[250px] w-full" />
        </CardContent>
      </Card>
    );
  }

  const topClients = clients || [];

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          <Building2 className="w-5 h-5 text-muted-foreground" />
          Top Clienti
        </CardTitle>
      </CardHeader>
      <CardContent>
        {topClients.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
            <Building2 className="w-10 h-10 mb-2 opacity-50" />
            <p className="text-sm">Nessun cliente trovato</p>
          </div>
        ) : (
          <div className="max-h-[280px] overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[40%]">Cliente</TableHead>
                  <TableHead className="text-right">Fatturato</TableHead>
                  <TableHead className="text-center">Contratti</TableHead>
                  <TableHead className="text-center">Macchine</TableHead>
                  <TableHead className="text-center w-[50px]">Trend</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topClients.map((client, index) => (
                  <TableRow key={client.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className={cn(
                          "w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold",
                          index === 0 && "bg-yellow-500/20 text-yellow-600",
                          index === 1 && "bg-gray-400/20 text-gray-600",
                          index === 2 && "bg-orange-500/20 text-orange-600",
                          index > 2 && "bg-muted text-muted-foreground"
                        )}>
                          {index + 1}
                        </span>
                        <span className="font-medium truncate max-w-[120px]" title={client.name}>
                          {client.name}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {formatCurrency(client.totalRevenue)}
                    </TableCell>
                    <TableCell className="text-center">{client.activeContracts}</TableCell>
                    <TableCell className="text-center">{client.machines}</TableCell>
                    <TableCell className="text-center">
                      {client.trend === "up" ? (
                        <TrendingUp className="w-4 h-4 text-green-600 mx-auto" />
                      ) : client.trend === "down" ? (
                        <TrendingDown className="w-4 h-4 text-red-600 mx-auto" />
                      ) : (
                        <Minus className="w-4 h-4 text-muted-foreground mx-auto" />
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
