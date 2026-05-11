import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { 
  MapPin, 
  Phone, 
  Mail, 
  MoreVertical, 
  Edit, 
  Trash2, 
  Building2,
  Truck,
  Receipt,
  Star
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { ClientLocation } from "@/hooks/useClientLocations";
import { LocationContactsPanel } from "./LocationContactsPanel";

const locationTypeLabels: Record<string, string> = {
  legale: "Sede Legale",
  operativa: "Sede Operativa",
  magazzino: "Magazzino",
  punto_vendita: "Punto Vendita",
  altra: "Altra",
};

interface ClientLocationCardProps {
  location: ClientLocation;
  clientId: string;
  onEdit: () => void;
  onDelete: () => void;
}

export const ClientLocationCard = ({ location, clientId, onEdit, onDelete }: ClientLocationCardProps) => {
  const fullAddress = [
    location.address,
    location.postal_code,
    location.city,
    location.province ? `(${location.province})` : null
  ].filter(Boolean).join(", ");

  return (
    <Card className={cn(
      "overflow-hidden transition-all hover:shadow-md group",
      location.is_primary && "border-primary/50 bg-primary/5"
    )}>
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            <div className={cn(
              "w-10 h-10 rounded-lg flex items-center justify-center",
              location.is_primary ? "bg-primary/20" : "bg-muted"
            )}>
              <Building2 className={cn(
                "w-5 h-5",
                location.is_primary ? "text-primary" : "text-muted-foreground"
              )} />
            </div>
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                {location.location_name || "Sede"}
                {location.location_code && (
                  <span className="text-xs text-muted-foreground font-normal">
                    ({location.location_code})
                  </span>
                )}
              </CardTitle>
              {location.location_type && (
                <p className="text-xs text-muted-foreground">
                  {locationTypeLabels[location.location_type] || location.location_type}
                </p>
              )}
            </div>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={onEdit}>
                <Edit className="w-4 h-4 mr-2" />
                Modifica
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={onDelete}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Elimina
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Badges */}
        <div className="flex flex-wrap gap-1.5 mt-2">
          {location.is_primary && (
            <Badge variant="default" className="text-[10px] gap-1">
              <Star className="w-3 h-3" />
              Principale
            </Badge>
          )}
          {location.is_billing_address && (
            <Badge variant="outline" className="text-[10px] gap-1 border-amber-500/50 text-amber-600 bg-amber-50">
              <Receipt className="w-3 h-3" />
              Fatturazione
            </Badge>
          )}
          {location.is_shipping_address && (
            <Badge variant="outline" className="text-[10px] gap-1 border-blue-500/50 text-blue-600 bg-blue-50">
              <Truck className="w-3 h-3" />
              Spedizione
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-3 text-sm">
        {/* Indirizzo */}
        {fullAddress && (
          <div className="flex items-start gap-2">
            <MapPin className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
            <span className="text-foreground">{fullAddress}</span>
          </div>
        )}

        {/* Telefono */}
        {(location.phone || location.phone2) && (
          <div className="flex items-center gap-2">
            <Phone className="w-4 h-4 text-muted-foreground" />
            <span className="text-foreground">
              {location.phone}
              {location.phone2 && ` / ${location.phone2}`}
            </span>
          </div>
        )}

        {/* Referente Legacy (fallback) */}
        {location.contact_name && (
          <div className="flex items-center gap-2 text-muted-foreground">
            <Mail className="w-4 h-4" />
            <span className="text-foreground text-xs">
              {location.contact_name}
              {location.contact_email && ` • ${location.contact_email}`}
              {location.contact_phone && ` • ${location.contact_phone}`}
            </span>
          </div>
        )}

        {/* Referenti della sede - NEW */}
        <LocationContactsPanel locationId={location.id} clientId={clientId} />

        {/* Note consegna */}
        {location.delivery_notes && (
          <div className="pt-2 border-t">
            <p className="text-xs text-muted-foreground mb-1">Note consegna:</p>
            <p className="text-xs">{location.delivery_notes}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
