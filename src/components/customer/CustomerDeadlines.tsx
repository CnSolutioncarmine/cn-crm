import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Calendar, FileText, Euro, Wrench } from 'lucide-react';
import { format, differenceInDays, addDays, isBefore } from 'date-fns';
import { it } from 'date-fns/locale';

interface Contract {
  id: string;
  contract_number: string;
  end_date: string;
  status: string;
}

interface Invoice {
  id: string;
  invoice_number: string;
  due_date: string | null;
  status: string;
  total_amount: number;
  erp_document?: { document_number: string } | null;
}

interface CustomerDeadlinesProps {
  contracts: Contract[];
  invoices: Invoice[];
}

interface Deadline {
  id: string;
  type: 'contract' | 'invoice';
  title: string;
  date: Date;
  daysUntil: number;
  icon: React.ElementType;
  amount?: number;
}

export function CustomerDeadlines({ contracts, invoices }: CustomerDeadlinesProps) {
  const now = new Date();
  const sixtyDaysFromNow = addDays(now, 60);
  
  const deadlines: Deadline[] = [];
  
  // Contratti in scadenza nei prossimi 60 giorni
  contracts
    .filter(c => c.status === 'active')
    .forEach(contract => {
      const endDate = new Date(contract.end_date);
      if (isBefore(endDate, sixtyDaysFromNow) && isBefore(now, endDate)) {
        deadlines.push({
          id: contract.id,
          type: 'contract',
          title: `Contratto ${contract.contract_number}`,
          date: endDate,
          daysUntil: differenceInDays(endDate, now),
          icon: FileText
        });
      }
    });
  
  // Fatture in scadenza
  invoices
    .filter(i => i.status !== 'pagata' && i.status !== 'annullata' && i.due_date)
    .forEach(invoice => {
      const dueDate = new Date(invoice.due_date!);
      const daysUntil = differenceInDays(dueDate, now);
      if (daysUntil <= 30) {
        deadlines.push({
          id: invoice.id,
          type: 'invoice',
          title: `Fattura ${invoice.erp_document?.document_number || invoice.invoice_number}`,
          date: dueDate,
          daysUntil,
          icon: Euro,
          amount: invoice.total_amount
        });
      }
    });
  
  // Ordina per data
  deadlines.sort((a, b) => a.date.getTime() - b.date.getTime());

  const getUrgencyBadge = (daysUntil: number) => {
    if (daysUntil < 0) {
      return <Badge variant="destructive" className="text-[10px]">Scaduto</Badge>;
    }
    if (daysUntil <= 7) {
      return <Badge variant="destructive" className="text-[10px]">{daysUntil}g</Badge>;
    }
    if (daysUntil <= 14) {
      return <Badge className="bg-warning text-warning-foreground text-[10px]">{daysUntil}g</Badge>;
    }
    return <Badge variant="secondary" className="text-[10px]">{daysUntil}g</Badge>;
  };

  if (deadlines.length === 0) {
    return (
      <Card>
        <CardHeader className="p-3 sm:p-4 pb-2">
          <CardTitle className="text-sm sm:text-base flex items-center gap-2">
            <Calendar className="h-4 w-4 text-primary" />
            Scadenze Importanti
          </CardTitle>
        </CardHeader>
        <CardContent className="p-3 sm:p-4 pt-0">
          <div className="text-center py-6 text-muted-foreground">
            <Calendar className="h-8 w-8 mx-auto mb-2 opacity-30" />
            <p className="text-sm">Nessuna scadenza nei prossimi 60 giorni</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="p-3 pb-2">
        <CardTitle className="text-xs sm:text-base flex items-center gap-2">
          <Calendar className="h-4 w-4 text-primary" />
          Scadenze
          <Badge variant="outline" className="text-[9px] ml-auto">
            {deadlines.length}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-3 pt-0">
        <div className="relative">
          {/* Timeline line */}
          <div className="absolute left-2.5 top-2 bottom-2 w-px bg-border" />
          
          <div className="space-y-2.5">
            {deadlines.slice(0, 5).map((deadline, idx) => (
              <div key={deadline.id} className="relative flex gap-2.5 pl-6">
                {/* Timeline dot */}
                <div className={`absolute left-1 top-1.5 w-3 h-3 rounded-full border-2 ${
                  deadline.daysUntil < 0 ? 'bg-destructive border-destructive' :
                  deadline.daysUntil <= 7 ? 'bg-warning border-warning' :
                  'bg-background border-primary'
                }`} />
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <deadline.icon className="h-3 w-3 text-muted-foreground shrink-0" />
                      <span className="text-[10px] sm:text-xs font-medium truncate">{deadline.title}</span>
                    </div>
                    {getUrgencyBadge(deadline.daysUntil)}
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-[9px] sm:text-[10px] text-muted-foreground">
                      {format(deadline.date, 'd MMM', { locale: it })}
                    </span>
                    {deadline.amount && (
                      <span className="text-[9px] sm:text-[10px] font-medium text-primary">
                        €{deadline.amount.toFixed(0)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
