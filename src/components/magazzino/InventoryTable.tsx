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
  Package, 
  AlertTriangle,
  MoreVertical,
  ArrowLeftRight,
  Edit
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";

interface InventoryTableProps {
  inventory: any[];
  isLoading: boolean;
  searchQuery: string;
}

export function InventoryTable({ inventory, isLoading, searchQuery }: InventoryTableProps) {
  const filteredInventory = inventory.filter(item => 
    item.consumable?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.consumable?.sku?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.warehouse?.name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Articolo</TableHead>
                <TableHead>Magazzino</TableHead>
                <TableHead>Quantità</TableHead>
                <TableHead>Ubicazione</TableHead>
                <TableHead>Stato</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[1, 2, 3, 4, 5].map(i => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-16" /></TableCell>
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

  if (filteredInventory.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <Package className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-medium">Nessun articolo trovato</h3>
          <p className="text-muted-foreground">
            {searchQuery ? "Prova a modificare la ricerca" : "L'inventario è vuoto"}
          </p>
        </CardContent>
      </Card>
    );
  }

  const getStockStatus = (item: any) => {
    const qty = item.quantity || 0;
    const min = item.consumable?.min_quantity || 0;
    const max = item.consumable?.max_quantity || Infinity;
    
    if (qty <= 0) return { label: "Esaurito", variant: "destructive" as const };
    if (qty <= min) return { label: "Sotto scorta", variant: "destructive" as const };
    if (qty >= max) return { label: "Sovrastoccato", variant: "secondary" as const };
    return { label: "Disponibile", variant: "default" as const };
  };

  return (
    <Card>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Articolo</TableHead>
              <TableHead>Magazzino</TableHead>
              <TableHead className="text-right">Quantità</TableHead>
              <TableHead>Ubicazione</TableHead>
              <TableHead>Stato</TableHead>
              <TableHead className="w-12"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredInventory.map((item) => {
              const status = getStockStatus(item);
              const isLowStock = item.quantity <= (item.consumable?.min_quantity || 0);
              
              return (
                <TableRow key={item.id} className={isLowStock ? "bg-destructive/5" : ""}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      {isLowStock && <AlertTriangle className="h-4 w-4 text-destructive" />}
                      <div>
                        <p className="font-medium">{item.consumable?.name}</p>
                        <p className="text-sm text-muted-foreground">{item.consumable?.sku}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>{item.warehouse?.name || "-"}</TableCell>
                  <TableCell className="text-right font-medium">
                    <span className={isLowStock ? "text-destructive" : ""}>
                      {item.quantity}
                    </span>
                    {item.reserved_quantity > 0 && (
                      <span className="text-muted-foreground text-sm ml-1">
                        ({item.reserved_quantity} riservati)
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {item.location_code || "-"}
                  </TableCell>
                  <TableCell>
                    <Badge variant={status.variant}>{status.label}</Badge>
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
                          <ArrowLeftRight className="h-4 w-4 mr-2" />
                          Movimento
                        </DropdownMenuItem>
                        <DropdownMenuItem>
                          <Edit className="h-4 w-4 mr-2" />
                          Modifica
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
