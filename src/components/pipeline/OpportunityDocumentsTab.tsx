import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useOpportunityQuotes, useUnlinkQuoteFromOpportunity } from "@/hooks/useOpportunityQuotes";
import { LinkQuoteDialog } from "./LinkQuoteDialog";
import { FileText, Plus, Link2, Unlink, ChevronDown, ExternalLink, Package, ShoppingCart } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useNavigate } from "react-router-dom";

interface OpportunityDocumentsTabProps {
  opportunityId: string;
  clientId?: string | null;
}

export function OpportunityDocumentsTab({ opportunityId, clientId }: OpportunityDocumentsTabProps) {
  const navigate = useNavigate();
  const { data: linkedQuotes, isLoading } = useOpportunityQuotes(opportunityId);
  const unlinkQuote = useUnlinkQuoteFromOpportunity();
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [linkQuoteType, setLinkQuoteType] = useState<'rental' | 'sales'>('rental');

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
        return 'bg-green-500/10 text-green-700 border-green-200';
      case 'inviato':
        return 'bg-blue-500/10 text-blue-700 border-blue-200';
      case 'rifiutato':
        return 'bg-red-500/10 text-red-700 border-red-200';
      default:
        return 'bg-muted text-muted-foreground';
    }
  };

  const handleOpenLinkDialog = (type: 'rental' | 'sales') => {
    setLinkQuoteType(type);
    setLinkDialogOpen(true);
  };

  const handleUnlink = (linkId: string) => {
    unlinkQuote.mutate(linkId);
  };

  const handleNavigateToQuote = (type: 'rental' | 'sales', quoteId: string) => {
    if (type === 'rental') {
      navigate(`/preventivi/noleggio?id=${quoteId}`);
    } else {
      navigate(`/preventivi/vendita?id=${quoteId}`);
    }
  };

  const handleCreateNew = (type: 'rental' | 'sales') => {
    if (type === 'rental') {
      navigate('/preventivi/noleggio?new=true' + (clientId ? `&client=${clientId}` : ''));
    } else {
      navigate('/preventivi/vendita?new=true' + (clientId ? `&client=${clientId}` : ''));
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="animate-pulse text-muted-foreground">Caricamento...</div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Action Buttons */}
      <div className="flex gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm">
              <Plus className="w-4 h-4 mr-1" />
              Nuovo Preventivo
              <ChevronDown className="w-4 h-4 ml-1" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuItem onClick={() => handleCreateNew('rental')}>
              <Package className="w-4 h-4 mr-2" />
              Noleggio
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleCreateNew('sales')}>
              <ShoppingCart className="w-4 h-4 mr-2" />
              Vendita
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm">
              <Link2 className="w-4 h-4 mr-1" />
              Collega Esistente
              <ChevronDown className="w-4 h-4 ml-1" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuItem onClick={() => handleOpenLinkDialog('rental')}>
              <Package className="w-4 h-4 mr-2" />
              Preventivo Noleggio
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleOpenLinkDialog('sales')}>
              <ShoppingCart className="w-4 h-4 mr-2" />
              Preventivo Vendita
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Linked Quotes List */}
      <div className="space-y-2">
        <h4 className="text-sm font-medium flex items-center gap-2">
          <FileText className="w-4 h-4" />
          Preventivi Collegati ({linkedQuotes?.length || 0})
        </h4>

        {linkedQuotes && linkedQuotes.length > 0 ? (
          <div className="space-y-2">
            {linkedQuotes.map((link) => {
              const isRental = link.quote_type === 'rental';
              const quote = isRental ? link.rental_quotes : link.sales_quotes;
              
              if (!quote) return null;

              return (
                <Card key={link.id} className="overflow-hidden">
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="p-2 rounded-lg bg-muted">
                          {isRental ? (
                            <Package className="w-4 h-4 text-muted-foreground" />
                          ) : (
                            <ShoppingCart className="w-4 h-4 text-muted-foreground" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium truncate">
                              {quote.quote_number}
                            </p>
                            <Badge variant="outline" className="text-[10px]">
                              {isRental ? 'Noleggio' : 'Vendita'}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span>
                              {isRental && 'monthly_fee' in quote
                                ? `${formatCurrency(quote.monthly_fee)}/mese`
                                : 'final_price' in quote
                                ? formatCurrency(quote.final_price)
                                : '-'}
                            </span>
                            <span>•</span>
                            <span>
                              {format(new Date(quote.created_at), "d MMM yy", { locale: it })}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Badge 
                          variant="outline" 
                          className={getStatusColor(quote.status)}
                        >
                          {quote.status}
                        </Badge>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => handleNavigateToQuote(link.quote_type, quote.id)}
                        >
                          <ExternalLink className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          onClick={() => handleUnlink(link.id)}
                        >
                          <Unlink className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            <FileText className="w-12 h-12 mx-auto mb-2 opacity-20" />
            <p className="text-sm">Nessun preventivo collegato</p>
            <p className="text-xs mt-1">
              Crea un nuovo preventivo o collega uno esistente
            </p>
          </div>
        )}
      </div>

      {/* Link Quote Dialog */}
      <LinkQuoteDialog
        open={linkDialogOpen}
        onOpenChange={setLinkDialogOpen}
        opportunityId={opportunityId}
        quoteType={linkQuoteType}
        existingQuoteIds={
          linkedQuotes?.map(q => 
            q.quote_type === 'rental' ? q.rental_quote_id : q.sales_quote_id
          ).filter(Boolean) as string[] || []
        }
      />
    </div>
  );
}
