import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Receipt, Download, ChevronRight, ExternalLink } from 'lucide-react';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';

interface Invoice {
  id: string;
  invoice_number: string;
  invoice_date: string;
  due_date: string | null;
  status: string;
  total_amount: number;
  pdf_url: string | null;
  erp_document?: { document_number: string } | null;
}

interface CustomerRecentInvoicesProps {
  invoices: Invoice[];
  onViewAll: () => void;
  onDownload?: (invoice: Invoice) => void;
}

export function CustomerRecentInvoices({ 
  invoices, 
  onViewAll,
  onDownload 
}: CustomerRecentInvoicesProps) {
  const getStatusConfig = (status: string) => {
    switch (status) {
      case 'pagata':
        return { label: 'Pagata', variant: 'default' as const, className: '' };
      case 'scaduta':
        return { label: 'Scaduta', variant: 'destructive' as const, className: '' };
      case 'emessa':
      case 'inviata':
        return { label: 'Da pagare', variant: 'secondary' as const, className: 'bg-warning/20 text-warning-foreground' };
      default:
        return { label: status, variant: 'outline' as const, className: '' };
    }
  };

  const recentInvoices = invoices.slice(0, 4);

  if (recentInvoices.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader className="p-3 pb-2 flex flex-row items-center justify-between">
        <CardTitle className="text-xs sm:text-base flex items-center gap-2">
          <Receipt className="h-4 w-4 text-primary" />
          Fatture
        </CardTitle>
        <Button variant="ghost" size="sm" onClick={onViewAll} className="h-7 text-[10px] sm:text-xs gap-1 px-2">
          Tutte
          <ChevronRight className="h-3 w-3" />
        </Button>
      </CardHeader>
      <CardContent className="p-3 pt-0 space-y-1.5">
        {recentInvoices.map(invoice => {
          const statusConfig = getStatusConfig(invoice.status);
          
          return (
            <div 
              key={invoice.id} 
              className="flex items-center justify-between p-2 sm:p-2.5 rounded-lg border hover:bg-accent/50 active:bg-accent transition-colors"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-medium text-[11px] sm:text-sm">{invoice.erp_document?.document_number || invoice.invoice_number}</span>
                  <Badge 
                    variant={statusConfig.variant} 
                    className={`text-[8px] sm:text-[10px] ${statusConfig.className}`}
                  >
                    {statusConfig.label}
                  </Badge>
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-[9px] sm:text-xs text-muted-foreground">
                    {format(new Date(invoice.invoice_date), 'd MMM', { locale: it })}
                  </span>
                  <span className="text-[10px] sm:text-xs font-medium text-primary">
                    €{invoice.total_amount.toFixed(0)}
                  </span>
                </div>
              </div>
              
              {invoice.pdf_url && onDownload && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 shrink-0"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDownload(invoice);
                  }}
                >
                  <Download className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
