import { Badge } from "@/components/ui/badge";
import { Package, Clock, XCircle, AlertTriangle, Truck } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";

interface ProductAvailabilityBadgeProps {
  stockQuantity: number;
  isManual: boolean;
  productStatus?: string | null;
  nextArrivalDate?: string | null;
}

export function ProductAvailabilityBadge({ 
  stockQuantity, 
  isManual, 
  productStatus,
  nextArrivalDate 
}: ProductAvailabilityBadgeProps) {
  // Check for obsolete or discontinued status first
  if (productStatus === 'obsolete') {
    return (
      <Badge className="bg-destructive/10 text-destructive border-destructive/20 gap-1">
        <AlertTriangle className="h-3 w-3" />
        Obsoleto
      </Badge>
    );
  }
  
  if (productStatus === 'discontinued') {
    return (
      <Badge className="bg-destructive/10 text-destructive border-destructive/20 gap-1">
        <AlertTriangle className="h-3 w-3" />
        Fuori produzione
      </Badge>
    );
  }
  
  if (stockQuantity > 0) {
    return (
      <Badge className="bg-success/10 text-success border-success/20 gap-1">
        <Package className="h-3 w-3" />
        Disponibile ({stockQuantity})
      </Badge>
    );
  }

  // Stock is 0 - check for next arrival date
  if (nextArrivalDate) {
    return (
      <Badge className="bg-blue-500/10 text-blue-600 border-blue-500/20 gap-1">
        <Truck className="h-3 w-3" />
        Arrivo: {format(new Date(nextArrivalDate), "dd MMM yyyy", { locale: it })}
      </Badge>
    );
  }

  if (!isManual) {
    // Prodotto Desktoo/FTP con stock 0 = disponibile su ordinazione
    return (
      <Badge className="bg-warning/10 text-warning border-warning/20 gap-1">
        <Clock className="h-3 w-3" />
        Su ordinazione
      </Badge>
    );
  }

  // Prodotto manuale con stock 0 = esaurito
  return (
    <Badge className="bg-destructive/10 text-destructive border-destructive/20 gap-1">
      <XCircle className="h-3 w-3" />
      Esaurito
    </Badge>
  );
}
