import { useMemo } from "react";
import { FileText, Eye, Edit, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useRentalQuotes } from "@/hooks/useRentalQuotes";
import { useSalesQuotes } from "@/hooks/useSalesQuotes";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";
import { useNavigate } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";

interface Quote {
  id: string;
  client: string;
  type: "noleggio" | "vendita";
  machine: string;
  value: string;
  status: string;
  date: string;
  originalId: string;
}

const statusStyles: Record<string, string> = {
  bozza: "bg-muted text-muted-foreground",
  inviato: "bg-info/10 text-info",
  accettato: "bg-success/10 text-success",
  rifiutato: "bg-destructive/10 text-destructive",
  draft: "bg-muted text-muted-foreground",
  sent: "bg-info/10 text-info",
  accepted: "bg-success/10 text-success",
  rejected: "bg-destructive/10 text-destructive",
};

const statusLabels: Record<string, string> = {
  bozza: "Bozza",
  inviato: "Inviato",
  accettato: "Accettato",
  rifiutato: "Rifiutato",
  draft: "Bozza",
  sent: "Inviato",
  accepted: "Accettato",
  rejected: "Rifiutato",
};

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat("it-IT", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
};

interface RecentQuotesProps {
  maxItems?: number;
}

export function RecentQuotes({ maxItems = 5 }: RecentQuotesProps) {
  const navigate = useNavigate();
  const { data: rentalQuotes, isLoading: loadingRental } = useRentalQuotes();
  const { data: salesQuotes, isLoading: loadingSales } = useSalesQuotes();
  
  const isLoading = loadingRental || loadingSales;
  
  const quotes = useMemo<Quote[]>(() => {
    const rental = (rentalQuotes || []).map(q => ({
      id: q.quote_number || q.id,
      client: q.client_name || "N/D",
      type: "noleggio" as const,
      machine: q.brand && q.model ? `${q.brand} ${q.model}` : "N/D",
      value: `${formatCurrency(q.monthly_fee || 0)}/mese`,
      status: q.status || "bozza",
      date: q.created_at,
      originalId: q.id,
    }));
    
    const sales = (salesQuotes || []).map(q => ({
      id: q.quote_number || q.id,
      client: q.client_name || "N/D",
      type: "vendita" as const,
      machine: q.brand && q.model ? `${q.brand} ${q.model}` : "N/D",
      value: formatCurrency(q.final_price || 0),
      status: q.status || "bozza",
      date: q.created_at,
      originalId: q.id,
    }));
    
    return [...rental, ...sales]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, maxItems);
  }, [rentalQuotes, salesQuotes]);
  
  const formatDate = (dateString: string) => {
    try {
      return formatDistanceToNow(new Date(dateString), { addSuffix: true, locale: it });
    } catch {
      return "N/D";
    }
  };

  return (
    <div className="bg-card rounded-xl shadow-card overflow-hidden animate-slide-up">
      <div className="flex items-center justify-between p-6 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-muted">
            <FileText className="w-5 h-5 text-muted-foreground" />
          </div>
          <div>
            <h3 className="font-heading font-semibold text-foreground">Preventivi Recenti</h3>
            <p className="text-sm text-muted-foreground">Ultimi preventivi creati</p>
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={() => navigate("/preventivi")}>
          Vedi tutti
        </Button>
      </div>
      
      <div className="divide-y divide-border">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between p-4">
              <div className="flex items-center gap-4">
                <Skeleton className="w-10 h-10 rounded-lg" />
                <div>
                  <Skeleton className="w-32 h-4 mb-2" />
                  <Skeleton className="w-24 h-3" />
                </div>
              </div>
              <div className="flex items-center gap-4">
                <Skeleton className="w-20 h-4" />
                <Skeleton className="w-16 h-6 rounded-full" />
              </div>
            </div>
          ))
        ) : quotes.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground">
            <FileText className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p>Nessun preventivo presente</p>
            <Button 
              variant="outline" 
              size="sm" 
              className="mt-3"
              onClick={() => navigate("/preventivi/nuovo")}
            >
              Crea il primo preventivo
            </Button>
          </div>
        ) : (
          quotes.map((quote) => (
            <div 
              key={quote.id}
              className="flex items-center justify-between p-4 hover:bg-muted/50 transition-colors group cursor-pointer"
              onClick={() => navigate(`/preventivi/${quote.type === "noleggio" ? "noleggio" : "vendita"}/${quote.originalId}`)}
            >
              <div className="flex items-center gap-4">
                <div className={cn(
                  "w-10 h-10 rounded-lg flex items-center justify-center text-xs font-semibold",
                  quote.type === "noleggio" 
                    ? "bg-primary/10 text-primary" 
                    : "bg-secondary/20 text-secondary-foreground"
                )}>
                  {quote.type === "noleggio" ? "NL" : "VN"}
                </div>
                <div>
                  <p className="font-medium text-foreground">{quote.client}</p>
                  <p className="text-sm text-muted-foreground">{quote.machine}</p>
                </div>
              </div>
              
              <div className="flex items-center gap-6">
                <div className="text-right">
                  <p className="font-semibold text-foreground">{quote.value}</p>
                  <p className="text-xs text-muted-foreground">{formatDate(quote.date)}</p>
                </div>
                
                <span className={cn(
                  "px-2.5 py-1 rounded-full text-xs font-medium",
                  statusStyles[quote.status] || statusStyles.bozza
                )}>
                  {statusLabels[quote.status] || quote.status}
                </span>
                
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Button variant="ghost" size="icon" className="h-8 w-8">
                    <Eye className="w-4 h-4" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8">
                    <Edit className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
