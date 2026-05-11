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
  Euro, 
  MoreVertical,
  Eye,
  CreditCard,
  Building2,
  Banknote
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";

interface PaymentsTableProps {
  payments: any[];
  isLoading: boolean;
  searchQuery: string;
}

export function PaymentsTable({ payments, isLoading, searchQuery }: PaymentsTableProps) {
  const filteredPayments = payments.filter(p => 
    p.client?.company_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.client?.business_sign?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.reference?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead>Metodo</TableHead>
                <TableHead>Riferimento</TableHead>
                <TableHead>Importo</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[1, 2, 3, 4, 5].map(i => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-28" /></TableCell>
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

  if (filteredPayments.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <Euro className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-medium">Nessun incasso trovato</h3>
          <p className="text-muted-foreground">
            {searchQuery ? "Prova a modificare la ricerca" : "Non ci sono incassi registrati"}
          </p>
        </CardContent>
      </Card>
    );
  }

  const getPaymentMethodIcon = (method: string) => {
    switch (method?.toLowerCase()) {
      case 'bonifico':
        return <Building2 className="h-4 w-4 text-blue-500" />;
      case 'carta':
      case 'pos':
        return <CreditCard className="h-4 w-4 text-purple-500" />;
      case 'contanti':
        return <Banknote className="h-4 w-4 text-green-500" />;
      default:
        return <Euro className="h-4 w-4 text-muted-foreground" />;
    }
  };

  return (
    <Card>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Data</TableHead>
              <TableHead>Cliente</TableHead>
              <TableHead>Metodo</TableHead>
              <TableHead>Riferimento</TableHead>
              <TableHead className="text-right">Importo</TableHead>
              <TableHead className="w-12"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredPayments.map((payment) => (
              <TableRow key={payment.id}>
                <TableCell>
                  {payment.payment_date 
                    ? format(new Date(payment.payment_date), "dd/MM/yyyy", { locale: it })
                    : "-"
                  }
                </TableCell>
                <TableCell>
                  <p className="font-medium">{payment.client?.company_name}</p>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    {getPaymentMethodIcon(payment.payment_method)}
                    <span className="capitalize">{payment.payment_method || "-"}</span>
                  </div>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {payment.reference || "-"}
                </TableCell>
                <TableCell className="text-right font-medium text-green-600">
                  €{payment.amount?.toLocaleString() || 0}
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
                        Dettaglio
                      </DropdownMenuItem>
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
