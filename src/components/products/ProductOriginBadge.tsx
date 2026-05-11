import { Badge } from "@/components/ui/badge";
import { ShoppingBag, Globe } from "lucide-react";

interface ProductOriginBadgeProps {
  isManual: boolean;
}

export function ProductOriginBadge({ isManual }: ProductOriginBadgeProps) {
  if (isManual) {
    return (
      <Badge variant="outline" className="text-xs gap-1">
        <ShoppingBag className="h-3 w-3" />
        Manuale
      </Badge>
    );
  }

  return (
    <Badge variant="secondary" className="text-xs gap-1 bg-info/10 text-info border-info/20">
      <Globe className="h-3 w-3" />
      Desktoo
    </Badge>
  );
}
