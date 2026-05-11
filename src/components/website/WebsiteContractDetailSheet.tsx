import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Pencil,
  Trash2,
  Download,
  FileCheck,
  Play,
  Send,
  Building2,
  Calendar,
  Euro,
  Clock,
  Shield,
} from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";
import {
  type WebsiteContract,
  CONTRACT_STATUS_CONFIG,
  ASSISTANCE_TYPE_CONFIG,
} from "@/hooks/useWebsiteContracts";
import { useUpdateWebsiteContract } from "@/hooks/useWebsiteContracts";

interface Props {
  contract: WebsiteContract | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit: (contract: WebsiteContract) => void;
  onDelete: (id: string) => void;
  onSign: (id: string) => void;
  onActivate: (id: string) => void;
  onDownloadPdf: (contract: WebsiteContract) => void;
}

export function WebsiteContractDetailSheet({
  contract,
  open,
  onOpenChange,
  onEdit,
  onDelete,
  onSign,
  onActivate,
  onDownloadPdf,
}: Props) {
  const updateContract = useUpdateWebsiteContract();

  if (!contract) return null;

  const statusConfig = CONTRACT_STATUS_CONFIG[contract.status];
  const assistanceConfig = contract.assistance_type
    ? ASSISTANCE_TYPE_CONFIG[contract.assistance_type]
    : null;

  const totalValue =
    Number(contract.website_price || 0) +
    Number(contract.first_year_assistance_price || 0) +
    Number(contract.hosting_annual_price || 0);

  const handleSend = async () => {
    await updateContract.mutateAsync({
      id: contract.id,
      status: "inviato",
    });
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader>
          <div className="flex items-start justify-between">
            <div>
              <SheetTitle className="text-lg font-mono">
                {contract.contract_number}
              </SheetTitle>
              <Badge className={cn("mt-2", statusConfig.color)}>
                {statusConfig.label}
              </Badge>
            </div>
          </div>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          {/* Client Info */}
          <div>
            <h3 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
              <Building2 className="h-4 w-4" />
              Cliente
            </h3>
            <div className="bg-muted/50 rounded-lg p-4">
              <p className="font-medium">{contract.clients?.company_name || "-"}</p>
              {contract.clients?.legal_address && (
                <p className="text-sm text-muted-foreground mt-1">
                  {contract.clients.legal_address}
                </p>
              )}
              {contract.clients?.vat_number && (
                <p className="text-sm text-muted-foreground">
                  P.IVA: {contract.clients.vat_number}
                </p>
              )}
            </div>
          </div>

          <Separator />

          {/* Contract Type */}
          <div>
            <h3 className="text-sm font-medium text-muted-foreground mb-3">
              Tipo Contratto
            </h3>
            <Badge variant="outline" className="text-sm">
              {contract.contract_type === "sviluppo_assistenza"
                ? "Sviluppo + Assistenza"
                : "Solo Assistenza"}
            </Badge>
          </div>

          {/* Economic Details */}
          <div>
            <h3 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
              <Euro className="h-4 w-4" />
              Dettagli Economici
            </h3>
            <div className="space-y-2">
              {contract.website_price > 0 && (
                <div className="flex justify-between">
                  <span className="text-sm">Sviluppo Sito</span>
                  <span className="font-medium">
                    €{Number(contract.website_price).toLocaleString("it-IT")}
                  </span>
                </div>
              )}
              {contract.first_year_assistance_price > 0 && (
                <div className="flex justify-between">
                  <span className="text-sm">Assistenza Primo Anno</span>
                  <span className="font-medium">
                    €{Number(contract.first_year_assistance_price).toLocaleString("it-IT")}
                  </span>
                </div>
              )}
              {contract.hosting_annual_price > 0 && (
                <div className="flex justify-between">
                  <span className="text-sm">Hosting Annuale</span>
                  <span className="font-medium">
                    €{Number(contract.hosting_annual_price).toLocaleString("it-IT")}
                  </span>
                </div>
              )}
              <Separator />
              <div className="flex justify-between text-lg font-bold">
                <span>Totale</span>
                <span className="text-primary">
                  €{totalValue.toLocaleString("it-IT")}
                </span>
              </div>
            </div>
          </div>

          {/* Assistance Details */}
          {assistanceConfig && (
            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
                <Shield className="h-4 w-4" />
                Servizio Assistenza
              </h3>
              <div className="bg-muted/50 rounded-lg p-4">
                <p className="font-medium">{assistanceConfig.label}</p>
                <p className="text-sm text-muted-foreground mt-1">
                  {assistanceConfig.description}
                </p>
                <Badge variant="secondary" className="mt-2">
                  Fatturazione {contract.assistance_period}
                </Badge>
                {contract.annual_assistance_price > 0 && (
                  <p className="text-sm mt-2">
                    Canone: €{Number(contract.annual_assistance_price).toLocaleString("it-IT")}/{contract.assistance_period === "mensile" ? "mese" : "anno"}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Timeline */}
          {contract.contract_type === "sviluppo_assistenza" && (
            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
                <Clock className="h-4 w-4" />
                Tempistiche
              </h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-muted/50 rounded-lg p-3 text-center">
                  <p className="text-2xl font-bold">{contract.estimated_days}</p>
                  <p className="text-xs text-muted-foreground">Giorni Stimati</p>
                </div>
                <div className="bg-muted/50 rounded-lg p-3 text-center">
                  <p className="text-2xl font-bold">{contract.max_days}</p>
                  <p className="text-xs text-muted-foreground">Giorni Max</p>
                </div>
              </div>
            </div>
          )}

          {/* Dates */}
          <div>
            <h3 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              Date
            </h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Creato il</span>
                <span>
                  {format(new Date(contract.created_at), "dd/MM/yyyy", {
                    locale: it,
                  })}
                </span>
              </div>
              {contract.signed_at && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Firmato il</span>
                  <span>
                    {format(new Date(contract.signed_at), "dd/MM/yyyy", {
                      locale: it,
                    })}
                  </span>
                </div>
              )}
              {contract.start_date && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Inizio</span>
                  <span>
                    {format(new Date(contract.start_date), "dd/MM/yyyy", {
                      locale: it,
                    })}
                  </span>
                </div>
              )}
              {contract.end_date && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Scadenza</span>
                  <span>
                    {format(new Date(contract.end_date), "dd/MM/yyyy", {
                      locale: it,
                    })}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Notes */}
          {contract.notes && (
            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-2">
                Note
              </h3>
              <p className="text-sm bg-muted/50 rounded-lg p-3">
                {contract.notes}
              </p>
            </div>
          )}

          <Separator />

          {/* Actions */}
          <div className="space-y-3">
            <Button
              variant="outline"
              className="w-full"
              onClick={() => onDownloadPdf(contract)}
            >
              <Download className="mr-2 h-4 w-4" />
              Scarica PDF Contratto
            </Button>

            {contract.status === "bozza" && (
              <>
                <Button className="w-full" onClick={handleSend}>
                  <Send className="mr-2 h-4 w-4" />
                  Invia al Cliente
                </Button>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => onEdit(contract)}
                >
                  <Pencil className="mr-2 h-4 w-4" />
                  Modifica
                </Button>
              </>
            )}

            {contract.status === "inviato" && (
              <Button
                className="w-full"
                onClick={() => onSign(contract.id)}
              >
                <FileCheck className="mr-2 h-4 w-4" />
                Registra Firma
              </Button>
            )}

            {contract.status === "firmato" && (
              <Button
                className="w-full bg-emerald-600 hover:bg-emerald-700"
                onClick={() => onActivate(contract.id)}
              >
                <Play className="mr-2 h-4 w-4" />
                Attiva Contratto
              </Button>
            )}

            {(contract.status === "bozza" || contract.status === "inviato") && (
              <Button
                variant="destructive"
                className="w-full"
                onClick={() => onDelete(contract.id)}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Elimina
              </Button>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
