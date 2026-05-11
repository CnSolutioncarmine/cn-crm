import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useExpiringContracts } from "@/hooks/useCashFlowAnalytics";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { format, addDays, isWithinInterval, startOfDay, endOfDay } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { Calendar, FileText, Receipt, RefreshCw } from "lucide-react";

interface TimelineEvent {
  id: string;
  date: Date;
  type: "invoice_due" | "contract_expiry" | "contract_renewal";
  title: string;
  subtitle: string;
  amount: number;
}

export function CashFlowTimeline() {
  const { currentCompany } = useCompanyContext();
  const { data: expiringContracts, isLoading: contractsLoading } = useExpiringContracts(90);

  const { data: pendingInvoices, isLoading: invoicesLoading } = useQuery({
    queryKey: ["pending-invoices-timeline", currentCompany?.id],
    queryFn: async () => {
      let query = supabase
        .from("invoices")
        .select(`
          id,
          invoice_number,
          due_date,
          total_amount,
          erp_document:erp_documents(document_number),
          clients!invoices_client_id_fkey(company_name)
        `)
        .neq("status", "pagata")
        .not("due_date", "is", null)
        .order("due_date", { ascending: true })
        .limit(20);

      if (currentCompany?.id) {
        query = query.eq("company_id", currentCompany.id);
      }

      const { data } = await query;
      return data || [];
    },
  });

  const isLoading = contractsLoading || invoicesLoading;

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[120px] w-full" />
        </CardContent>
      </Card>
    );
  }

  // Build timeline events
  const events: TimelineEvent[] = [];

  // Add invoice due dates
  pendingInvoices?.forEach((invoice) => {
    if (invoice.due_date) {
      events.push({
        id: `inv-${invoice.id}`,
        date: new Date(invoice.due_date),
        type: "invoice_due",
        title: `Fattura ${(invoice as any).erp_document?.document_number || invoice.invoice_number}`,
        subtitle: (invoice.clients as { company_name: string })?.company_name || "N/A",
        amount: invoice.total_amount,
      });
    }
  });

  // Add contract expirations
  expiringContracts?.forEach((contract) => {
    events.push({
      id: `exp-${contract.id}`,
      date: new Date(contract.endDate),
      type: "contract_expiry",
      title: `Scadenza ${contract.contractNumber}`,
      subtitle: contract.clientName,
      amount: contract.monthlyFee,
    });
  });

  // Sort by date
  events.sort((a, b) => a.date.getTime() - b.date.getTime());

  // Group events by week for display
  const now = new Date();
  const weeks: { label: string; events: TimelineEvent[] }[] = [];
  
  for (let i = 0; i < 12; i++) {
    const weekStart = addDays(now, i * 7);
    const weekEnd = addDays(weekStart, 6);
    const weekLabel = i === 0 
      ? "Questa settimana" 
      : i === 1 
      ? "Prossima settimana" 
      : `${format(weekStart, "d MMM", { locale: it })} - ${format(weekEnd, "d MMM", { locale: it })}`;

    const weekEvents = events.filter((e) =>
      isWithinInterval(e.date, {
        start: startOfDay(weekStart),
        end: endOfDay(weekEnd),
      })
    );

    if (weekEvents.length > 0) {
      weeks.push({ label: weekLabel, events: weekEvents });
    }
  }

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("it-IT", {
      style: "currency",
      currency: "EUR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  const getEventIcon = (type: TimelineEvent["type"]) => {
    switch (type) {
      case "invoice_due":
        return <Receipt className="w-4 h-4" />;
      case "contract_expiry":
        return <FileText className="w-4 h-4" />;
      case "contract_renewal":
        return <RefreshCw className="w-4 h-4" />;
    }
  };

  const getEventStyles = (type: TimelineEvent["type"]) => {
    switch (type) {
      case "invoice_due":
        return "bg-orange-500/10 text-orange-600 border-orange-500/20";
      case "contract_expiry":
        return "bg-red-500/10 text-red-600 border-red-500/20";
      case "contract_renewal":
        return "bg-green-500/10 text-green-600 border-green-500/20";
    }
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          <Calendar className="w-5 h-5 text-muted-foreground" />
          Timeline Cash Flow
        </CardTitle>
      </CardHeader>
      <CardContent>
        {weeks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
            <Calendar className="w-10 h-10 mb-2 opacity-50" />
            <p className="text-sm">Nessun evento nei prossimi 3 mesi</p>
          </div>
        ) : (
          <div className="flex gap-4 overflow-x-auto pb-2">
            {weeks.map((week, weekIndex) => (
              <div key={weekIndex} className="flex-shrink-0 min-w-[200px]">
                <p className="text-xs font-medium text-muted-foreground mb-2">{week.label}</p>
                <div className="space-y-2">
                  {week.events.slice(0, 3).map((event) => (
                    <div
                      key={event.id}
                      className={cn(
                        "p-2 rounded-lg border",
                        getEventStyles(event.type)
                      )}
                    >
                      <div className="flex items-start gap-2">
                        {getEventIcon(event.type)}
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium truncate">{event.title}</p>
                          <p className="text-xs opacity-70 truncate">{event.subtitle}</p>
                          <div className="flex items-center justify-between mt-1">
                            <span className="text-xs opacity-70">
                              {format(event.date, "d MMM", { locale: it })}
                            </span>
                            <span className="text-xs font-semibold">
                              {formatCurrency(event.amount)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                  {week.events.length > 3 && (
                    <p className="text-xs text-muted-foreground text-center">
                      +{week.events.length - 3} altri
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
