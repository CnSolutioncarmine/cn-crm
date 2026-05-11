import { Card, CardContent } from '@/components/ui/card';
import { 
  FileText, 
  Printer, 
  Wrench, 
  Euro, 
  Calendar,
  AlertTriangle
} from 'lucide-react';
import { format, differenceInDays } from 'date-fns';
import { it } from 'date-fns/locale';

interface Contract {
  id: string;
  status: string;
  end_date: string;
}

interface Machine {
  id: string;
}

interface Ticket {
  id: string;
  status: string;
}

interface Invoice {
  id: string;
  status: string;
  total_amount: number;
}

interface MPSData {
  machine_id: string;
  toner_black: number | null;
  toner_cyan: number | null;
  toner_magenta: number | null;
  toner_yellow: number | null;
}

interface CustomerHomeStatsProps {
  contracts: Contract[];
  machines: Machine[];
  tickets: Ticket[];
  invoices: Invoice[];
  mpsData?: MPSData[];
}

export function CustomerHomeStats({ 
  contracts, 
  machines, 
  tickets, 
  invoices,
  mpsData = []
}: CustomerHomeStatsProps) {
  const activeContracts = contracts.filter(c => c.status === 'attivo').length;
  const openTickets = tickets.filter(t => 
    ['aperto', 'assegnato', 'in_lavorazione', 'in_attesa_ricambi'].includes(t.status)
  ).length;
  
  // Fatture da pagare (non pagate)
  const unpaidInvoices = invoices.filter(i => 
    i.status !== 'pagata' && i.status !== 'annullata' && i.status !== 'bozza'
  );
  const unpaidTotal = unpaidInvoices.reduce((sum, i) => sum + i.total_amount, 0);
  
  // Prossima scadenza contratto
  const activeContractsList = contracts.filter(c => c.status === 'attivo');
  const sortedByEndDate = activeContractsList.sort(
    (a, b) => new Date(a.end_date).getTime() - new Date(b.end_date).getTime()
  );
  const nextExpiring = sortedByEndDate[0];
  const daysToExpiry = nextExpiring 
    ? differenceInDays(new Date(nextExpiring.end_date), new Date())
    : null;
  
  // Toner critico (sotto 20%)
  const criticalTonerCount = mpsData.filter(m => {
    const levels = [m.toner_black, m.toner_cyan, m.toner_magenta, m.toner_yellow].filter(l => l !== null);
    return levels.some(level => (level ?? 100) < 20);
  }).length;

  const stats = [
    {
      label: 'Contratti Attivi',
      value: activeContracts,
      subtext: `su ${contracts.length} totali`,
      icon: FileText,
      color: 'text-primary'
    },
    {
      label: 'Macchine',
      value: machines.length,
      subtext: 'dispositivi',
      icon: Printer,
      color: 'text-blue-500'
    },
    {
      label: 'Ticket Aperti',
      value: openTickets,
      subtext: 'richieste',
      icon: Wrench,
      color: openTickets > 0 ? 'text-warning' : 'text-primary'
    },
    {
      label: 'Da Pagare',
      value: unpaidInvoices.length,
      subtext: unpaidTotal > 0 ? `€${unpaidTotal.toFixed(0)}` : 'tutto ok',
      icon: Euro,
      color: unpaidInvoices.length > 0 ? 'text-destructive' : 'text-primary'
    },
    {
      label: 'Scadenza',
      value: daysToExpiry !== null ? `${daysToExpiry}g` : '-',
      subtext: nextExpiring 
        ? format(new Date(nextExpiring.end_date), 'dd MMM', { locale: it })
        : 'nessuna',
      icon: Calendar,
      color: daysToExpiry !== null && daysToExpiry < 30 ? 'text-warning' : 'text-muted-foreground'
    },
    {
      label: 'Toner Critico',
      value: criticalTonerCount,
      subtext: 'macchine < 20%',
      icon: AlertTriangle,
      color: criticalTonerCount > 0 ? 'text-destructive' : 'text-primary'
    }
  ];

  return (
    <div className="grid grid-cols-3 sm:grid-cols-3 lg:grid-cols-6 gap-2">
      {stats.map((stat, idx) => (
        <Card key={idx} className="overflow-hidden">
          <CardContent className="p-2.5 sm:p-4">
            <div className="flex items-center justify-between mb-0.5 sm:mb-1">
              <span className="text-[9px] sm:text-xs text-muted-foreground font-medium truncate">
                {stat.label}
              </span>
              <stat.icon className={`h-3 w-3 sm:h-4 sm:w-4 ${stat.color} shrink-0`} />
            </div>
            <div className={`text-base sm:text-2xl font-bold ${stat.color}`}>
              {stat.value}
            </div>
            <p className="text-[9px] sm:text-xs text-muted-foreground truncate">
              {stat.subtext}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
