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
import { Card, CardContent } from "@/components/ui/card";
import { 
  ArrowUpRight, 
  ArrowDownLeft, 
  ArrowLeftRight,
  Package
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

interface StockMovementsTableProps {
  movements: any[];
  isLoading: boolean;
  searchQuery: string;
}

export function StockMovementsTable({ movements, isLoading, searchQuery }: StockMovementsTableProps) {
  const filteredMovements = movements.filter(mov => 
    mov.consumable?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    mov.warehouse?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    mov.notes?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Articolo</TableHead>
                <TableHead>Magazzino</TableHead>
                <TableHead>Quantità</TableHead>
                <TableHead>Riferimento</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[1, 2, 3, 4, 5].map(i => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    );
  }

  if (filteredMovements.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <ArrowLeftRight className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-medium">Nessun movimento trovato</h3>
          <p className="text-muted-foreground">
            {searchQuery ? "Prova a modificare la ricerca" : "Non ci sono movimenti registrati"}
          </p>
        </CardContent>
      </Card>
    );
  }

  const getMovementIcon = (type: string) => {
    switch (type) {
      case 'in':
        return <ArrowDownLeft className="h-4 w-4 text-green-600" />;
      case 'out':
        return <ArrowUpRight className="h-4 w-4 text-red-600" />;
      case 'transfer':
        return <ArrowLeftRight className="h-4 w-4 text-blue-600" />;
      default:
        return <Package className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const getMovementLabel = (type: string) => {
    switch (type) {
      case 'in': return 'Carico';
      case 'out': return 'Scarico';
      case 'transfer': return 'Trasferimento';
      case 'adjustment': return 'Rettifica';
      case 'return': return 'Reso';
      default: return type;
    }
  };

  const getMovementVariant = (type: string) => {
    switch (type) {
      case 'in': return 'default' as const;
      case 'out': return 'destructive' as const;
      case 'transfer': return 'secondary' as const;
      default: return 'outline' as const;
    }
  };

  return (
    <Card>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Data</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Articolo</TableHead>
              <TableHead>Magazzino</TableHead>
              <TableHead className="text-right">Quantità</TableHead>
              <TableHead>Riferimento</TableHead>
              <TableHead>Note</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredMovements.map((mov) => (
              <TableRow key={mov.id}>
                <TableCell className="whitespace-nowrap">
                  {mov.created_at 
                    ? format(new Date(mov.created_at), "dd MMM yyyy HH:mm", { locale: it })
                    : "-"
                  }
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    {getMovementIcon(mov.movement_type)}
                    <Badge variant={getMovementVariant(mov.movement_type)}>
                      {getMovementLabel(mov.movement_type)}
                    </Badge>
                  </div>
                </TableCell>
                <TableCell>
                  <div>
                    <p className="font-medium">{mov.consumable?.name}</p>
                    <p className="text-sm text-muted-foreground">{mov.consumable?.sku}</p>
                  </div>
                </TableCell>
                <TableCell>{mov.warehouse?.name || "-"}</TableCell>
                <TableCell className="text-right font-medium">
                  <span className={mov.movement_type === 'in' ? "text-green-600" : mov.movement_type === 'out' ? "text-red-600" : ""}>
                    {mov.movement_type === 'in' ? '+' : mov.movement_type === 'out' ? '-' : ''}{mov.quantity}
                  </span>
                </TableCell>
                <TableCell className="text-muted-foreground text-sm">
                  {mov.reference_type ? `${mov.reference_type} #${mov.reference_id?.slice(0, 8)}` : "-"}
                </TableCell>
                <TableCell className="text-muted-foreground text-sm max-w-[200px] truncate">
                  {mov.notes || "-"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
