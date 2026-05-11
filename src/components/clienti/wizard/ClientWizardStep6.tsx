import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  Building2, 
  Briefcase, 
  Receipt, 
  MapPin, 
  Users, 
  CheckCircle,
  Star
} from "lucide-react";
import type { ClientWizardData, WizardLocation, WizardContact } from "./types";

interface Step6Props {
  data: ClientWizardData;
  locations: WizardLocation[];
  contacts: WizardContact[];
}

const statusLabels: Record<string, string> = {
  lead: "Lead",
  prospect: "Prospect",
  attivo: "Attivo",
  sospeso: "Sospeso",
  cessato: "Cessato",
};

export const ClientWizardStep6 = ({ data, locations, contacts }: Step6Props) => {
  const formatCurrency = (value: number | null | undefined) => {
    if (value == null) return "—";
    return new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(value);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
          <CheckCircle className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h3 className="text-lg font-semibold">Riepilogo</h3>
          <p className="text-sm text-muted-foreground">
            Verifica i dati prima di creare il cliente
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Dati Aziendali */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Building2 className="w-4 h-4" />
              Dati Aziendali
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm space-y-1">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Ragione Sociale</span>
              <span className="font-medium">{data.company_name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">P.IVA</span>
              <span>{data.vat_number || "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">CF</span>
              <span>{data.fiscal_code || "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">PEC</span>
              <span>{data.pec || "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">SDI</span>
              <span>{data.sdi || "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Stato</span>
              <Badge variant="outline" className="text-xs">
                {statusLabels[data.status]}
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* Profilo */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Briefcase className="w-4 h-4" />
              Profilo
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm space-y-1">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Settore</span>
              <span>{data.sector || "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">ATECO</span>
              <span>{data.ateco_code || "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Dipendenti</span>
              <span>{data.employee_count ?? "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Fatturato</span>
              <span>{formatCurrency(data.revenue_amount)}</span>
            </div>
          </CardContent>
        </Card>

        {/* Fiscale */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Receipt className="w-4 h-4" />
              Dati Fiscali
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm space-y-1">
            <div className="flex justify-between">
              <span className="text-muted-foreground">REA</span>
              <span>
                {data.rea_province && data.rea_number 
                  ? `${data.rea_province} ${data.rea_number}` 
                  : "—"
                }
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Capitale Versato</span>
              <span>{formatCurrency(data.share_capital_paid)}</span>
            </div>
            {data.representative1_name && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Rappresentante</span>
                <span>{data.representative1_name}</span>
              </div>
            )}
            {data.belongs_to_group && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Gruppo</span>
                <span>{data.group_name || "—"}</span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Sedi */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <MapPin className="w-4 h-4" />
              Sedi ({locations.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm">
            {locations.length === 0 ? (
              <p className="text-muted-foreground italic">Nessuna sede</p>
            ) : (
              <div className="space-y-2">
                {locations.map((loc, i) => (
                  <div key={i} className="flex items-center gap-2">
                    {loc.is_primary && <Star className="w-3 h-3 text-amber-500 fill-amber-500" />}
                    <span>{loc.location_name || `Sede ${i + 1}`}</span>
                    {loc.city && <span className="text-muted-foreground">({loc.city})</span>}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Contatti */}
        <Card className="md:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Users className="w-4 h-4" />
              Contatti ({contacts.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm">
            {contacts.length === 0 ? (
              <p className="text-muted-foreground italic">Nessun contatto</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {contacts.map((contact, i) => (
                  <div key={i} className="flex items-center gap-2 p-2 rounded bg-muted/50">
                    {contact.is_primary && <Star className="w-3 h-3 text-amber-500 fill-amber-500" />}
                    <span className="font-medium">{contact.first_name} {contact.last_name}</span>
                    {contact.role && <span className="text-muted-foreground">• {contact.role}</span>}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
