import { useState, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useRentalQuotes } from "@/hooks/useRentalQuotes";
import { useSalesQuotes } from "@/hooks/useSalesQuotes";
import { useLinkQuoteToOpportunity } from "@/hooks/useOpportunityQuotes";
import { Search, Package, ShoppingCart, Check } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";

interface LinkQuoteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  opportunityId: string;
  quoteType: 'rental' | 'sales';
  existingQuoteIds: string[];
}

export function LinkQuoteDialog({
  open,
  onOpenChange,
  opportunityId,
  quoteType,
  existingQuoteIds,
}: LinkQuoteDialogProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedQuoteId, setSelectedQuoteId] = useState<string | null>(null);
  
  const { data: rentalQuotes } = useRentalQuotes();
  const { data: salesQuotes } = useSalesQuotes();
  const linkQuote = useLinkQuoteToOpportunity();

  const quotes = quoteType === 'rental' ? rentalQuotes : salesQuotes;
  const isRental = quoteType === 'rental';

  const filteredQuotes = useMemo(() => {
    if (!quotes) return [];
    
    return quotes.filter(quote => {
      // Exclude already linked quotes
      if (existingQuoteIds.includes(quote.id)) return false;
      
      // Filter by search query
      if (searchQuery) {
        const search = searchQuery.toLowerCase();
        return (
          quote.quote_number.toLowerCase().includes(search) ||
          quote.client_name.toLowerCase().includes(search)
        );
      }
      return true;
    });
  }, [quotes, searchQuery, existingQuoteIds]);

  const handleLink = () => {
    if (!selectedQuoteId) return;
    
    linkQuote.mutate(
      { opportunityId, quoteId: selectedQuoteId, quoteType },
      {
        onSuccess: () => {
          onOpenChange(false);
          setSelectedQuoteId(null);
          setSearchQuery("");
        },
      }
    );
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('it-IT', {
      style: 'currency',
      currency: 'EUR',
      maximumFractionDigits: 0,
    }).format(value);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'accettato':
        return 'bg-green-500/10 text-green-700';
      case 'inviato':
        return 'bg-blue-500/10 text-blue-700';
      case 'rifiutato':
        return 'bg-red-500/10 text-red-700';
      default:
        return 'bg-muted text-muted-foreground';
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {isRental ? (
              <Package className="w-5 h-5" />
            ) : (
              <ShoppingCart className="w-5 h-5" />
            )}
            Collega Preventivo {isRental ? 'Noleggio' : 'Vendita'}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Cerca per numero o cliente..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>

          {/* Quotes List */}
          <ScrollArea className="h-[300px]">
            {filteredQuotes.length > 0 ? (
              <div className="space-y-2 pr-4">
                {filteredQuotes.map((quote) => {
                  const isSelected = selectedQuoteId === quote.id;
                  const value = isRental && 'monthly_fee' in quote 
                    ? quote.monthly_fee 
                    : 'final_price' in quote 
                    ? quote.final_price 
                    : 0;

                  return (
                    <button
                      key={quote.id}
                      onClick={() => setSelectedQuoteId(quote.id)}
                      className={`w-full text-left p-3 rounded-lg border transition-all ${
                        isSelected
                          ? 'border-primary bg-primary/5'
                          : 'border-border hover:border-primary/50 hover:bg-muted/50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-sm">
                              {quote.quote_number}
                            </span>
                            <Badge 
                              variant="outline" 
                              className={`text-[10px] ${getStatusColor(quote.status)}`}
                            >
                              {quote.status}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {quote.client_name}
                          </p>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span className="font-medium text-foreground">
                              {formatCurrency(value)}
                              {isRental && '/mese'}
                            </span>
                            <span>•</span>
                            <span>
                              {format(new Date(quote.created_at), "d MMM yyyy", { locale: it })}
                            </span>
                          </div>
                        </div>
                        {isSelected && (
                          <div className="p-1 rounded-full bg-primary text-primary-foreground">
                            <Check className="w-4 h-4" />
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                <p className="text-sm">Nessun preventivo trovato</p>
                <p className="text-xs mt-1">
                  {existingQuoteIds.length > 0 
                    ? "Tutti i preventivi sono già collegati"
                    : "Crea prima un preventivo"
                  }
                </p>
              </div>
            )}
          </ScrollArea>

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-2 border-t">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Annulla
            </Button>
            <Button 
              onClick={handleLink} 
              disabled={!selectedQuoteId || linkQuote.isPending}
            >
              {linkQuote.isPending ? 'Collegamento...' : 'Collega Preventivo'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
