import { useNavigate } from "react-router-dom";
import { Receipt, Loader2, Calendar, Euro, Eye, Download, AlertCircle, CheckCircle2, Clock, ArrowRight, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { useInvoicesByClient, type Invoice } from "@/hooks/useInvoices";
import { format, differenceInDays } from "date-fns";
import { it } from "date-fns/locale";

const statusConfig: Record<string, { bg: string; text: string; label: string; icon: React.ElementType; border: string }> = {
  bozza: { bg: "bg-muted", text: "text-muted-foreground", label: "Bozza", icon: Clock, border: "border-l-muted-foreground" },
  emessa: { bg: "bg-blue-500/10", text: "text-blue-600", label: "Emessa", icon: Receipt, border: "border-l-blue-500" },
  inviata: { bg: "bg-amber-500/10", text: "text-amber-600", label: "Inviata", icon: Clock, border: "border-l-amber-500" },
  pagata: { bg: "bg-status-active/10", text: "text-status-active", label: "Pagata", icon: CheckCircle2, border: "border-l-status-active" },
  annullata: { bg: "bg-destructive/10", text: "text-destructive", label: "Annullata", icon: AlertCircle, border: "border-l-destructive" },
  scaduta: { bg: "bg-red-500/10", text: "text-red-600", label: "Scaduta", icon: AlertCircle, border: "border-l-red-500" },
};

interface ClientInvoicesTabProps {
  clientId: string;
}

export function ClientInvoicesTab({ clientId }: ClientInvoicesTabProps) {
  const navigate = useNavigate();
  const { data: invoices = [], isLoading } = useInvoicesByClient(clientId);

  const getEffectiveStatus = (invoice: Invoice) => {
    if (invoice.status === "emessa" || invoice.status === "inviata") {
      const daysUntilDue = differenceInDays(new Date(invoice.due_date), new Date());
      if (daysUntilDue < 0) return "scaduta";
    }
    return invoice.status;
  };

  const paidInvoices = invoices.filter(i => i.status === "pagata");
  const pendingInvoices = invoices.filter(i => ["emessa", "inviata"].includes(i.status));
  const overdueInvoices = invoices.filter(i => {
    if (["emessa", "inviata"].includes(i.status)) {
      return differenceInDays(new Date(i.due_date), new Date()) < 0;
    }
    return false;
  });

  const totalInvoiced = invoices.reduce((sum, i) => sum + (i.total_amount || 0), 0);
  const totalPaid = paidInvoices.reduce((sum, i) => sum + (i.total_amount || 0), 0);
  const totalPending = pendingInvoices.reduce((sum, i) => sum + (i.total_amount || 0), 0);
  const totalOverdue = overdueInvoices.reduce((sum, i) => sum + (i.total_amount || 0), 0);
  const collectionRate = totalInvoiced > 0 ? (totalPaid / totalInvoiced) * 100 : 0;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header Actions */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-lg">Fatture</h3>
          <p className="text-sm text-muted-foreground">
            €{totalInvoiced.toLocaleString()} fatturato • €{totalPaid.toLocaleString()} incassato 
            {totalOverdue > 0 && <span className="text-red-600"> • €{totalOverdue.toLocaleString()} scaduto</span>}
          </p>
        </div>
        <Button size="sm" onClick={() => navigate("/fatturazione")} className="gap-2">
          <Eye className="w-4 h-4" />
          Vai a Fatturazione
        </Button>
      </div>

      {invoices.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center">
            <div className="w-16 h-16 rounded-full bg-muted mx-auto mb-4 flex items-center justify-center">
              <Receipt className="w-8 h-8 text-muted-foreground/50" />
            </div>
            <h4 className="font-medium text-foreground mb-1">Nessuna fattura</h4>
            <p className="text-sm text-muted-foreground mb-4">
              Non ci sono fatture emesse per questo cliente
            </p>
            <Button 
              variant="outline" 
              onClick={() => navigate("/fatturazione")}
            >
              Vai alla fatturazione
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {invoices.map((invoice) => {
            const effectiveStatus = getEffectiveStatus(invoice);
            const config = statusConfig[effectiveStatus] || statusConfig.bozza;
            const StatusIcon = config.icon;
            const daysUntilDue = differenceInDays(new Date(invoice.due_date), new Date());
            const isOverdue = daysUntilDue < 0 && ["emessa", "inviata"].includes(invoice.status);
            const isPaid = invoice.status === "pagata";

            return (
              <Card 
                key={invoice.id} 
                className={cn(
                  "cursor-pointer hover:shadow-lg transition-all duration-200 border-l-4 overflow-hidden group",
                  config.border,
                  isOverdue && "ring-2 ring-red-500/20"
                )}
                onClick={() => navigate(`/fatturazione`)}
              >
                <CardContent className="p-0">
                  {/* Header */}
                  <div className={cn(
                    "px-4 py-3 flex items-center justify-between",
                    "bg-gradient-to-r from-muted/50 to-transparent"
                  )}>
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        "w-10 h-10 rounded-full flex items-center justify-center",
                        isPaid ? "bg-status-active/20" : isOverdue ? "bg-red-500/20" : "bg-primary/10"
                      )}>
                        <StatusIcon className={cn(
                          "w-5 h-5",
                          isPaid ? "text-status-active" : isOverdue ? "text-red-600" : "text-primary"
                        )} />
                      </div>
                      <div>
                        <p className="font-bold text-foreground">
                          {(invoice as any).erp_document?.document_number || invoice.invoice_number}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {format(new Date(invoice.invoice_date), "dd MMMM yyyy", { locale: it })}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge 
                        variant="outline"
                        className={cn("text-[10px] font-medium", config.bg, config.text)}
                      >
                        {config.label}
                      </Badge>
                      {isOverdue && (
                        <Badge variant="outline" className="text-[10px] bg-red-500/10 text-red-600 animate-pulse">
                          Scaduta da {Math.abs(daysUntilDue)}gg
                        </Badge>
                      )}
                      {!isPaid && !isOverdue && daysUntilDue <= 7 && daysUntilDue > 0 && (
                        <Badge variant="outline" className="text-[10px] bg-amber-500/10 text-amber-600">
                          Scade tra {daysUntilDue}gg
                        </Badge>
                      )}
                    </div>
                  </div>

                  {/* Main Content */}
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-4">
                      {/* Period Info */}
                      <div className="flex-1">
                        {invoice.period_start && invoice.period_end && (
                          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
                            <Calendar className="w-4 h-4" />
                            <span>
                              Periodo: {format(new Date(invoice.period_start), "dd/MM/yyyy")} - {format(new Date(invoice.period_end), "dd/MM/yyyy")}
                            </span>
                          </div>
                        )}
                        {invoice.contract && (
                          <div className="flex items-center gap-2 text-sm">
                            <span className="text-xs bg-muted px-2 py-1 rounded">
                              📄 Contratto: {invoice.contract.contract_number}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Amount */}
                      <div className="text-right shrink-0">
                        <p className="text-2xl font-bold text-foreground">
                          €{invoice.total_amount?.toLocaleString()}
                        </p>
                        <div className="flex items-center gap-2 justify-end text-xs text-muted-foreground mt-1">
                          <span>IVA: €{invoice.vat_amount?.toLocaleString()}</span>
                        </div>
                      </div>
                    </div>

                    {/* Footer */}
                    <div className="flex items-center justify-between mt-4 pt-3 border-t">
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Clock className="w-4 h-4" />
                        <span>
                          Scadenza: {format(new Date(invoice.due_date), "dd/MM/yyyy")}
                        </span>
                      </div>
                      
                      {/* Quick Action */}
                      <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <span className="text-xs text-primary flex items-center gap-1">
                          Visualizza dettagli <ArrowRight className="w-3 h-3" />
                        </span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
