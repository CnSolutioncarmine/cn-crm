import { format } from "date-fns";
import { it } from "date-fns/locale";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { 
  FileText, 
  MoreVertical,
  Eye,
  Truck,
  Send,
  XCircle,
  Download
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";

interface PurchaseOrderTableProps {
  orders: any[];
  isLoading: boolean;
}

export function PurchaseOrderTable({ orders, isLoading }: PurchaseOrderTableProps) {
  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>N. Ordine</TableHead>
                <TableHead>Fornitore</TableHead>
                <TableHead>Data</TableHead>
                <TableHead>Consegna Prevista</TableHead>
                <TableHead>Totale</TableHead>
                <TableHead>Stato</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[1, 2, 3, 4, 5].map(i => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-8" /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    );
  }

  if (orders.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <FileText className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-medium">Nessun ordine trovato</h3>
          <p className="text-muted-foreground">
            Crea il tuo primo ordine di acquisto
          </p>
        </CardContent>
      </Card>
    );
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'bozza':
        return <Badge variant="outline">Bozza</Badge>;
      case 'inviato':
        return <Badge variant="secondary">Inviato</Badge>;
      case 'parziale':
        return <Badge className="bg-blue-500">Parziale</Badge>;
      case 'ricevuto':
        return <Badge className="bg-green-500">Ricevuto</Badge>;
      case 'annullato':
        return <Badge variant="destructive">Annullato</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <Card>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>N. Ordine</TableHead>
              <TableHead>Fornitore</TableHead>
              <TableHead>Data Ordine</TableHead>
              <TableHead>Consegna Prevista</TableHead>
              <TableHead className="text-right">Totale</TableHead>
              <TableHead>Stato</TableHead>
              <TableHead className="w-12"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {orders.map((order) => (
              <TableRow key={order.id} className="cursor-pointer hover:bg-muted/50">
                <TableCell className="font-medium">
                  {order.order_number}
                </TableCell>
                <TableCell>
                  {order.supplier?.name || "-"}
                </TableCell>
                <TableCell>
                  {order.order_date 
                    ? format(new Date(order.order_date), "dd/MM/yyyy", { locale: it })
                    : "-"
                  }
                </TableCell>
                <TableCell>
                  {order.expected_delivery 
                    ? format(new Date(order.expected_delivery), "dd/MM/yyyy", { locale: it })
                    : "-"
                  }
                </TableCell>
                <TableCell className="text-right font-medium">
                  €{order.total_amount?.toLocaleString() || 0}
                </TableCell>
                <TableCell>
                  {getStatusBadge(order.status)}
                </TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon">
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem>
                        <Eye className="h-4 w-4 mr-2" />
                        Visualizza
                      </DropdownMenuItem>
                      {order.status === 'bozza' && (
                        <DropdownMenuItem>
                          <Send className="h-4 w-4 mr-2" />
                          Invia Ordine
                        </DropdownMenuItem>
                      )}
                      {(order.status === 'inviato' || order.status === 'parziale') && (
                        <DropdownMenuItem>
                          <Truck className="h-4 w-4 mr-2" />
                          Registra Ricevimento
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem>
                        <Download className="h-4 w-4 mr-2" />
                        Scarica PDF
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      {order.status === 'bozza' && (
                        <DropdownMenuItem className="text-destructive">
                          <XCircle className="h-4 w-4 mr-2" />
                          Annulla
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
