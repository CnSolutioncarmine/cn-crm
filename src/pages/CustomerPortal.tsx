import { useState, useEffect, useCallback } from 'react'; // v2
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { forceLocalSignOut } from '@/lib/authSession';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { 
  Loader2, 
  FileText, 
  Printer, 
  Wrench, 
  LogOut,
  Plus,
  Calendar,
  CalendarCheck,
  Clock,
  AlertCircle,
  CheckCircle,
  User,
  TrendingUp,
  Receipt,
  Download,
  Euro,
  GraduationCap, 
  Globe,
  Home,
  BookOpen,
  Bot,
  Activity,
  FolderOpen,
  Star,
  Settings
} from 'lucide-react';
import logoImage from '@/assets/logo-cn-solution.png';
import { CustomerMaterialsSection } from '@/components/customer/CustomerMaterialsSection';
import { CustomerContractsSection } from '@/components/customer/CustomerContractsSection';
import { PublicChatWidget } from '@/components/chat/PublicChatWidget';
import { CustomerTicketFormDialog } from '@/components/customer/CustomerTicketFormDialog';
import { CustomerTicketDetailDialog } from '@/components/customer/CustomerTicketDetailDialog';
import { MeterReadingsDialog } from '@/components/meter/MeterReadingsDialog';
import { CustomerTrainingSection } from '@/components/customer/CustomerTrainingSection';
import { CustomerMachineMPSCard } from '@/components/customer/CustomerMachineMPSCard';
import { CustomerWelcomeBanner } from '@/components/customer/CustomerWelcomeBanner';
import { CustomerHomeStats } from '@/components/customer/CustomerHomeStats';
import { CustomerMachinesQuickView } from '@/components/customer/CustomerMachinesQuickView';
import { CustomerAnnouncements } from '@/components/customer/CustomerAnnouncements';
import { CustomerDeadlines } from '@/components/customer/CustomerDeadlines';
import { CustomerQuickActions } from '@/components/customer/CustomerQuickActions';
import { CustomerRecentInvoices } from '@/components/customer/CustomerRecentInvoices';
import { CustomerOnboardingTour } from '@/components/customer/CustomerOnboardingTour';
import { CustomerGuideSection } from '@/components/customer/CustomerGuideSection';
import { CustomerAppointmentBooking } from '@/components/customer-portal/CustomerAppointmentBooking';
import { CustomerConsumptionHistory } from '@/components/customer/CustomerConsumptionHistory';
import { CustomerCounterHistory } from '@/components/customer/CustomerCounterHistory';
import { CustomerProfileSection } from '@/components/customer/CustomerProfileSection';
import { CustomerServiceRating } from '@/components/customer/CustomerServiceRating';
import { CustomerDocumentsSection } from '@/components/customer/CustomerDocumentsSection';
import { CustomerPortalBottomNav } from '@/components/customer/CustomerPortalBottomNav';
import { CustomerPortalFAB } from '@/components/customer/CustomerPortalFAB';
import { CustomerPullToRefresh } from '@/components/customer/CustomerPullToRefresh';
import { useCustomerMachinesMPS } from '@/hooks/useMPSCacheForCustomer';
import { useCustomerOnboarding } from '@/hooks/useCustomerOnboarding';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { useIsMobile } from '@/hooks/use-mobile';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import { it } from 'date-fns/locale';

interface CustomerUser {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  client_id: string;
  clients?: { company_name: string };
}

interface Contract {
  id: string;
  contract_number: string;
  contract_type: string;
  start_date: string;
  end_date: string;
  duration_months: number;
  status: string;
  monthly_fee: number;
  machine_id: string | null;
  included_copies_bw: number | null;
  included_copies_color: number | null;
  extra_copy_cost_bw: number | null;
  extra_copy_cost_color: number | null;
  toner_included: boolean | null;
  assistance_included: boolean | null;
  parts_included: boolean | null;
  sla: string | null;
  istat_indexed: boolean | null;
  istat_percentage: number | null;
  auto_renewal: boolean | null;
  renewal_months: number | null;
  notice_period_client_months: number | null;
  notice_period_company_months: number | null;
  early_termination_penalty: number | null;
  billing_day: number | null;
  fee_billing_frequency: string | null;
  copies_billing_frequency_mono: string | null;
  copies_billing_frequency_color: string | null;
  excess_copies_billing_frequency: string | null;
  payment_method: string | null;
  iban: string | null;
  notes: string | null;
  signature_status: string | null;
  signed_at: string | null;
  signed_by_name: string | null;
  threshold_type: string | null;
  absolute_threshold_mono: number | null;
  absolute_threshold_color: number | null;
  carnet_hours: number | null;
  carnet_hours_remaining: number | null;
  carnet_alert_threshold: number | null;
  carnet_hourly_rate: number | null;
  carnet_is_gift: boolean | null;
  is_gift: boolean | null;
  annotation_1: string | null;
  annotation_2: string | null;
  annotation_3: string | null;
  machines?: { brand: string; model: string; serial_number: string };
}

interface ContractExcess {
  contractId: string;
  periodStart: string;
  periodEnd: string;
  totalCopiesBw: number;
  totalCopiesColor: number;
  includedBw: number;
  includedColor: number;
  excessBw: number;
  excessColor: number;
  excessCostBw: number;
  excessCostColor: number;
  totalExcessCost: number;
}

interface Machine {
  id: string;
  brand: string;
  model: string;
  serial_number: string;
  status: string;
  installation_date: string;
  current_counter_bw?: number | null;
  current_counter_color?: number | null;
  machine_type?: string;
}

interface Ticket {
  id: string;
  ticket_number: string;
  subject: string;
  description: string | null;
  status: string;
  priority: string;
  created_at: string;
  machines?: { brand: string; model: string } | null;
}

interface Invoice {
  id: string;
  invoice_number: string;
  invoice_date: string;
  due_date: string | null;
  status: string;
  subtotal: number;
  vat_rate: number;
  vat_amount: number;
  total_amount: number;
  payment_method: string | null;
  payment_date: string | null;
  notes: string | null;
  pdf_url: string | null;
  contract?: { contract_number: string } | null;
  erp_document?: { document_number: string } | null;
  invoice_items?: {
    id: string;
    description: string;
    quantity: number;
    unit_price: number;
    total_price: number;
    item_type: string;
    period_start: string | null;
    period_end: string | null;
  }[];
}

export default function CustomerPortal() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [customer, setCustomer] = useState<CustomerUser | null>(null);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [machines, setMachines] = useState<Machine[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [contractExcesses, setContractExcesses] = useState<Record<string, ContractExcess>>({});
  const [activeTab, setActiveTab] = useState('dashboard');
  const [ticketDialogOpen, setTicketDialogOpen] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [ticketDetailOpen, setTicketDetailOpen] = useState(false);
  const [selectedMachine, setSelectedMachine] = useState<Machine | null>(null);
  const [meterDialogOpen, setMeterDialogOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const isMobile = useIsMobile();
  
  // Fetch MPS data for machines
  const machineIds = machines.map(m => m.id);
  const { data: mpsData = [] } = useCustomerMachinesMPS(machineIds);
  
  // Onboarding tour
  const { 
    showTour, 
    startTour, 
    closeTour, 
    completeOnboarding 
  } = useCustomerOnboarding(customer?.id);

  useEffect(() => {
    let ticketsChannel: ReturnType<typeof supabase.channel> | null = null;
    
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session?.user) {
        navigate('/cliente/auth');
        return;
      }

      const { data: customerData, error } = await supabase
        .from('customer_users')
        .select(`*, clients (company_name)`)
        .eq('user_id', session.user.id)
        .single();

      if (error || !customerData) {
        toast.error('Account non trovato');
        await supabase.auth.signOut({ scope: 'local' });
        navigate('/cliente/auth', { replace: true });
        return;
      }

      setCustomer(customerData as CustomerUser);
      await loadData(customerData.client_id);
      setLoading(false);

      // Subscribe to realtime ticket updates for this client
      ticketsChannel = supabase
        .channel('customer-tickets-realtime')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'tickets',
            filter: `client_id=eq.${customerData.client_id}`
          },
          () => {
            // Reload tickets when any change occurs
            loadData(customerData.client_id);
          }
        )
        .subscribe();
    };

    checkAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (!session) navigate('/cliente/auth');
      }
    );

    return () => {
      subscription.unsubscribe();
      if (ticketsChannel) {
        ticketsChannel.unsubscribe();
      }
    };
  }, [navigate]);

  const loadData = async (clientId: string) => {
    const { data: contractsData } = await supabase
      .from('contracts')
      .select(`*, machines (brand, model, serial_number)`)
      .eq('client_id', clientId)
      .order('created_at', { ascending: false });

    const loadedContracts = (contractsData as Contract[]) || [];
    setContracts(loadedContracts);

    const { data: machinesData } = await supabase
      .from('machines')
      .select('*')
      .eq('client_id', clientId)
      .order('installation_date', { ascending: false });

    setMachines(machinesData as Machine[] || []);

    const { data: ticketsData } = await supabase
      .from('tickets')
      .select(`*, machines (brand, model)`)
      .eq('client_id', clientId)
      .order('created_at', { ascending: false });

    setTickets(ticketsData as Ticket[] || []);

    const now = new Date();
    const periodStart = format(startOfMonth(now), 'yyyy-MM-dd');
    const periodEnd = format(endOfMonth(now), 'yyyy-MM-dd');

    const excesses: Record<string, ContractExcess> = {};

    for (const contract of loadedContracts) {
      if (!contract.machine_id) continue;

      const { data: readings } = await supabase
        .from('meter_readings')
        .select('delta_bw, delta_color, reading_date')
        .eq('machine_id', contract.machine_id)
        .gte('reading_date', periodStart)
        .lte('reading_date', periodEnd);

      if (!readings || readings.length === 0) continue;

      const totalCopiesBw = readings.reduce((sum, r) => sum + (r.delta_bw || 0), 0);
      const totalCopiesColor = readings.reduce((sum, r) => sum + (r.delta_color || 0), 0);
      
      const includedBw = contract.included_copies_bw || 0;
      const includedColor = contract.included_copies_color || 0;
      
      const excessBw = Math.max(0, totalCopiesBw - includedBw);
      const excessColor = Math.max(0, totalCopiesColor - includedColor);

      excesses[contract.id] = {
        contractId: contract.id,
        periodStart,
        periodEnd,
        totalCopiesBw,
        totalCopiesColor,
        includedBw,
        includedColor,
        excessBw,
        excessColor,
        excessCostBw: excessBw * (contract.extra_copy_cost_bw || 0),
        excessCostColor: excessColor * (contract.extra_copy_cost_color || 0),
        totalExcessCost: excessBw * (contract.extra_copy_cost_bw || 0) + excessColor * (contract.extra_copy_cost_color || 0),
      };
    }

    setContractExcesses(excesses);

    const { data: invoicesData } = await supabase
      .from('invoices')
      .select(`*, contract:contracts(contract_number), erp_document:erp_documents(document_number), invoice_items(*)`)
      .eq('client_id', clientId)
      .order('invoice_date', { ascending: false });

    setInvoices(invoicesData as Invoice[] || []);
  };

  const handleSignOut = async () => {
    await forceLocalSignOut();
    window.location.replace('/auth');
  };

  const getStatusBadge = (status: string) => {
    const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
      active: { label: 'Attivo', variant: 'default' },
      expired: { label: 'Scaduto', variant: 'destructive' },
      pending: { label: 'In attesa', variant: 'secondary' },
      open: { label: 'Aperto', variant: 'destructive' },
      in_progress: { label: 'In lavorazione', variant: 'secondary' },
      resolved: { label: 'Risolto', variant: 'default' },
      closed: { label: 'Chiuso', variant: 'outline' },
      installed: { label: 'Installata', variant: 'default' },
      maintenance: { label: 'Manutenzione', variant: 'secondary' },
    };
    const config = statusConfig[status] || { label: status, variant: 'outline' as const };
    return <Badge variant={config.variant} className="text-[10px] sm:text-xs">{config.label}</Badge>;
  };

  const getPriorityBadge = (priority: string) => {
    const priorityConfig: Record<string, { label: string; className: string }> = {
      low: { label: 'Bassa', className: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300' },
      medium: { label: 'Media', className: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300' },
      high: { label: 'Alta', className: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300' },
      urgent: { label: 'Urgente', className: 'bg-destructive/20 text-destructive' },
    };
    const config = priorityConfig[priority] || { label: priority, className: '' };
    return <Badge className={`${config.className} text-[10px] sm:text-xs`}>{config.label}</Badge>;
  };

  const getInvoiceStatusBadge = (status: string) => {
    const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
      bozza: { label: 'Bozza', variant: 'outline' },
      emessa: { label: 'Emessa', variant: 'secondary' },
      inviata: { label: 'Inviata', variant: 'secondary' },
      pagata: { label: 'Pagata', variant: 'default' },
      scaduta: { label: 'Scaduta', variant: 'destructive' },
      annullata: { label: 'Annullata', variant: 'outline' },
    };
    const config = statusConfig[status] || { label: status, variant: 'outline' as const };
    return <Badge variant={config.variant} className="text-[10px] sm:text-xs">{config.label}</Badge>;
  };

  // Pull to refresh
  const handleRefresh = useCallback(async () => {
    if (customer) {
      await loadData(customer.client_id);
      toast.success('Dati aggiornati');
    }
  }, [customer]);

  const { containerRef, pullDistance, isRefreshing } = usePullToRefresh({ onRefresh: handleRefresh });

  const openTicketsCount = tickets.filter(t => !['risolto', 'chiuso', 'resolved', 'closed'].includes(t.status)).length;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="h-dvh bg-background flex flex-col overflow-hidden">
      {/* Header - Mobile optimized with safe area */}
      <header className="sticky top-0 z-40 bg-background/95 backdrop-blur border-b safe-area-top">
        <div className="px-3 sm:px-4 lg:container lg:mx-auto py-2.5 sm:py-3 flex items-center justify-between">
          <div className="flex items-center gap-2 sm:gap-4 min-w-0">
            <img src={logoImage} alt="Logo" className="h-7 sm:h-8 shrink-0" />
            <div className="min-w-0 hidden xs:block">
              <p className="font-semibold text-sm sm:text-base truncate max-w-[120px] sm:max-w-none">
                {customer?.clients?.company_name}
              </p>
              <p className="text-[10px] sm:text-xs text-muted-foreground">Area Clienti</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-3">
            <div className="hidden lg:flex items-center gap-2 text-sm text-muted-foreground">
              <User className="h-4 w-4" />
              {customer?.first_name} {customer?.last_name}
            </div>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => navigate('/cliente/chat')}
              className="hidden lg:flex gap-2 h-8"
            >
              <Bot className="h-4 w-4" />
              <span>Chat AI</span>
            </Button>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleSignOut} 
              className="h-8 w-8 sm:w-auto p-0 sm:px-3"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline ml-2">Esci</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content with bottom padding for mobile nav */}
      <main 
        ref={containerRef}
        className="flex-1 min-h-0 px-3 sm:px-4 lg:container lg:mx-auto py-3 sm:py-6 pb-24 sm:pb-6 overflow-y-auto touch-pan-y"
      >
        {/* Pull to refresh indicator */}
        {isMobile && <CustomerPullToRefresh pullDistance={pullDistance} isRefreshing={isRefreshing} />}
        
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          {/* Mobile: New bottom nav component */}
          <CustomerPortalBottomNav 
            activeTab={activeTab} 
            onTabChange={setActiveTab} 
            openTickets={openTicketsCount}
          />
          
          {/* Desktop: Top tabs */}
          <TabsList className="hidden sm:inline-flex mb-6">
            <TabsTrigger value="dashboard" className="gap-2">
              <FileText className="h-4 w-4" />
              Dashboard
            </TabsTrigger>
            <TabsTrigger value="contracts" className="gap-2">
              <FileText className="h-4 w-4" />
              Contratti
            </TabsTrigger>
            <TabsTrigger value="invoices" className="gap-2">
              <Receipt className="h-4 w-4" />
              Fatture
            </TabsTrigger>
            <TabsTrigger value="machines" className="gap-2">
              <Printer className="h-4 w-4" />
              Macchine
            </TabsTrigger>
            <TabsTrigger value="tickets" className="gap-2">
              <Wrench className="h-4 w-4" />
              Ticket
            </TabsTrigger>
            <TabsTrigger value="appointments" className="gap-2">
              <CalendarCheck className="h-4 w-4" />
              Appuntamenti
            </TabsTrigger>
            <TabsTrigger value="consumption" className="gap-2">
              <TrendingUp className="h-4 w-4" />
              Consumi
            </TabsTrigger>
            <TabsTrigger value="documents" className="gap-2">
              <FolderOpen className="h-4 w-4" />
              Documenti
            </TabsTrigger>
            <TabsTrigger value="ratings" className="gap-2">
              <Star className="h-4 w-4" />
              Valutazioni
            </TabsTrigger>
            <TabsTrigger value="training" className="gap-2">
              <GraduationCap className="h-4 w-4" />
              Corsi
            </TabsTrigger>
            <TabsTrigger value="profile" className="gap-2">
              <Settings className="h-4 w-4" />
              Profilo
            </TabsTrigger>
            <TabsTrigger value="guide" className="gap-2">
              <BookOpen className="h-4 w-4" />
              Guida
            </TabsTrigger>
            <TabsTrigger value="website" className="gap-2">
              <Globe className="h-4 w-4" />
              Sito Web
            </TabsTrigger>
          </TabsList>

          {/* Dashboard */}
          <TabsContent value="dashboard" className="space-y-4">
            {/* Welcome Banner */}
            <CustomerWelcomeBanner 
              firstName={customer?.first_name || ''} 
              companyName={customer?.clients?.company_name || ''} 
            />
            
            {/* Quick Actions */}
            <CustomerQuickActions 
              onNewTicket={() => window.dispatchEvent(new Event('open-sara-chat'))}
              onMeterReading={() => {
                if (machines.length > 0) {
                  setSelectedMachine(machines[0]);
                  setMeterDialogOpen(true);
                } else {
                  toast.info('Nessuna macchina disponibile');
                }
              }}
              onContactSupport={() => {
                window.location.href = 'tel:+390123456789';
              }}
            />
            
            {/* Stats Grid */}
            <CustomerHomeStats 
              contracts={contracts}
              machines={machines}
              tickets={tickets}
              invoices={invoices}
              mpsData={mpsData}
            />
            
            {/* Machines Quick View */}
            <CustomerMachinesQuickView 
              machines={machines}
              mpsData={mpsData}
              onViewAll={() => setActiveTab('machines')}
              onMachineClick={(machine) => {
                setSelectedMachine(machine);
                setActiveTab('machines');
              }}
            />
            
            {/* Two Column Layout for Desktop */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Left Column */}
              <div className="space-y-4">
                {/* Announcements */}
                <CustomerAnnouncements />
                
                {/* Recent Invoices */}
                <CustomerRecentInvoices 
                  invoices={invoices}
                  onViewAll={() => setActiveTab('invoices')}
                  onDownload={(invoice) => {
                    if (invoice.pdf_url) {
                      window.open(invoice.pdf_url, '_blank');
                    }
                  }}
                />
              </div>
              
              {/* Right Column */}
              <div className="space-y-4">
                {/* Deadlines */}
                <CustomerDeadlines 
                  contracts={contracts}
                  invoices={invoices}
                />
                
                {/* Recent Tickets */}
                <Card>
                  <CardHeader className="p-3 pb-2">
                    <CardTitle className="text-xs sm:text-base flex items-center gap-2">
                      <Wrench className="h-4 w-4 text-primary" />
                      Attività
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-3 pt-0">
                    <div className="space-y-1.5">
                      {tickets.slice(0, 4).map(ticket => (
                        <div 
                          key={ticket.id} 
                          className="flex items-start justify-between p-2 rounded-lg bg-muted/50 gap-1.5 cursor-pointer hover:bg-muted active:bg-muted/80 transition-colors"
                          onClick={() => { setSelectedTicket(ticket); setTicketDetailOpen(true); }}
                        >
                          <div className="flex items-start gap-1.5 flex-1 min-w-0">
                            {ticket.status === 'resolved' ? (
                              <CheckCircle className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
                            ) : (
                              <AlertCircle className="h-3.5 w-3.5 text-warning shrink-0 mt-0.5" />
                            )}
                            <div className="min-w-0">
                              <p className="font-medium text-[11px] sm:text-sm truncate">{ticket.description?.slice(0, 25) || 'Ticket'}...</p>
                              <p className="text-[9px] sm:text-xs text-muted-foreground">
                                {ticket.ticket_number} • {format(new Date(ticket.created_at), 'dd MMM', { locale: it })}
                              </p>
                            </div>
                          </div>
                          {getStatusBadge(ticket.status)}
                        </div>
                      ))}
                      {tickets.length === 0 && (
                        <p className="text-[10px] sm:text-xs text-muted-foreground text-center py-4">Nessun ticket</p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          {/* Contracts */}
          <TabsContent value="contracts">
            <CustomerContractsSection
              contracts={contracts}
              contractExcesses={contractExcesses}
              getStatusBadge={getStatusBadge}
            />
          </TabsContent>

          {/* Invoices */}
          <TabsContent value="invoices">
            <Card>
              <CardHeader className="p-3 pb-2">
                <CardTitle className="text-sm">Le Tue Fatture</CardTitle>
                <CardDescription className="text-[10px] sm:text-xs">Visualizza e scarica</CardDescription>
              </CardHeader>
              <CardContent className="p-3 pt-0">
                <div className="space-y-2 max-h-[calc(100vh-200px)] overflow-y-auto">
                  {invoices.map(invoice => (
                    <div key={invoice.id} className={`p-2.5 rounded-lg border ${selectedInvoice?.id === invoice.id ? 'ring-2 ring-primary' : ''}`}>
                      <div className="flex items-start justify-between mb-1.5 gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-xs sm:text-sm truncate">{invoice.erp_document?.document_number || invoice.invoice_number}</p>
                          <p className="text-[9px] text-muted-foreground truncate">{invoice.contract?.contract_number}</p>
                        </div>
                        {getInvoiceStatusBadge(invoice.status)}
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 text-[10px] mb-1.5">
                        <div>
                          <p className="text-muted-foreground text-[9px]">Emissione</p>
                          <p className="font-medium">{format(new Date(invoice.invoice_date), 'dd/MM/yy')}</p>
                        </div>
                        {invoice.due_date && (
                          <div>
                            <p className="text-muted-foreground text-[9px]">Scadenza</p>
                            <p className={`font-medium ${new Date(invoice.due_date) < new Date() && invoice.status !== 'pagata' ? 'text-destructive' : ''}`}>
                              {format(new Date(invoice.due_date), 'dd/MM/yy')}
                            </p>
                          </div>
                        )}
                      </div>

                      {selectedInvoice?.id === invoice.id && invoice.invoice_items && invoice.invoice_items.length > 0 && (
                        <div className="bg-muted/50 p-1.5 rounded mb-1.5 space-y-0.5 text-[10px]">
                          {invoice.invoice_items.map(item => (
                            <div key={item.id} className="flex justify-between">
                              <span className="truncate flex-1">{item.description}</span>
                              <span className="font-mono ml-2">€{item.total_price.toFixed(2)}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-1.5 border-t">
                        <div className="text-[10px]">
                          <span className="text-muted-foreground">Imp: </span>
                          <span>€{invoice.subtotal.toFixed(0)}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <div className="text-right">
                            <p className="text-sm sm:text-base font-bold flex items-center">
                              <Euro className="h-2.5 w-2.5" />
                              {invoice.total_amount.toFixed(2)}
                            </p>
                          </div>
                          <div className="flex gap-1">
                            <Button size="sm" variant="outline" className="h-6 px-2 text-[10px]" onClick={() => setSelectedInvoice(selectedInvoice?.id === invoice.id ? null : invoice)}>
                              {selectedInvoice?.id === invoice.id ? 'Chiudi' : 'Dett.'}
                            </Button>
                            {invoice.pdf_url && (
                              <Button size="sm" className="h-6 w-6 p-0" onClick={() => window.open(invoice.pdf_url!, '_blank')}>
                                <Download className="h-3 w-3" />
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                  {invoices.length === 0 && (
                    <div className="text-center py-8">
                      <Receipt className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                      <p className="text-xs text-muted-foreground">Nessuna fattura</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Machines - Con dati MPS completi */}
          <TabsContent value="machines">
            <div className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-sm font-semibold">Le Tue Macchine</h2>
                <Badge variant="outline" className="text-[9px]">
                  {machines.length} disp.
                </Badge>
              </div>
              
              <div className="grid gap-2.5 sm:grid-cols-2 max-h-[calc(100vh-160px)] overflow-y-auto pb-2">
                {machines.map(machine => (
                  <CustomerMachineMPSCard 
                    key={machine.id}
                    machine={machine}
                    onViewReadings={() => { setSelectedMachine(machine); setMeterDialogOpen(true); }}
                  />
                ))}
                {machines.length === 0 && (
                  <div className="col-span-2 text-center py-10">
                    <Printer className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                    <p className="text-xs text-muted-foreground">Nessuna macchina</p>
                  </div>
                )}
              </div>
            </div>
          </TabsContent>

          {/* Tickets */}
          <TabsContent value="tickets">
            <Card>
              <CardHeader className="p-3 pb-2 flex flex-row items-center justify-between gap-2">
                <div className="min-w-0">
                  <CardTitle className="text-sm">Ticket Assistenza</CardTitle>
                  <CardDescription className="text-[10px]">Le tue richieste</CardDescription>
                </div>
                <Button size="sm" className="h-7 shrink-0" onClick={() => window.dispatchEvent(new Event('open-sara-chat'))}>
                  <Bot className="h-3.5 w-3.5" />
                  <span className="hidden xs:inline ml-1 text-xs">Chiedi a Sara</span>
                </Button>
              </CardHeader>
              <CardContent className="p-3 pt-0">
                <div className="space-y-1.5 max-h-[calc(100vh-200px)] overflow-y-auto">
                  {tickets.map(ticket => (
                    <div 
                      key={ticket.id} 
                      className="p-2.5 rounded-lg border cursor-pointer hover:bg-muted/50 active:bg-muted transition-colors"
                      onClick={() => { setSelectedTicket(ticket); setTicketDetailOpen(true); }}
                    >
                      <div className="flex items-start justify-between mb-0.5 gap-1.5">
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-xs sm:text-sm truncate">{ticket.subject || ticket.description?.slice(0, 40) || 'Ticket'}</p>
                          <p className="text-[9px] text-muted-foreground truncate">
                            {ticket.ticket_number}
                            {ticket.machines && ` • ${ticket.machines.brand}`}
                          </p>
                        </div>
                        <div className="flex gap-0.5 shrink-0">
                          {getPriorityBadge(ticket.priority)}
                          {getStatusBadge(ticket.status)}
                        </div>
                      </div>
                      <p className="text-[9px] text-muted-foreground">
                        {format(new Date(ticket.created_at), 'dd MMM HH:mm', { locale: it })}
                      </p>
                    </div>
                  ))}
                  {tickets.length === 0 && <p className="text-center text-muted-foreground py-8 text-xs">Nessun ticket</p>}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Training - Corsi prodotto */}
          <TabsContent value="training">
            <Card>
              <CardHeader className="p-3 sm:p-4">
                <CardTitle className="text-sm sm:text-base">Corsi e Tutorial Prodotto</CardTitle>
                <CardDescription className="text-xs sm:text-sm">Video e guide per i tuoi prodotti</CardDescription>
              </CardHeader>
              <CardContent className="p-3 sm:p-4 pt-0">
                {customer && <CustomerTrainingSection customerId={customer.id} clientId={customer.client_id} />}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Appointments - Prenotazione interventi */}
          <TabsContent value="appointments">
            <Card>
              <CardHeader className="p-3 sm:p-4">
                <CardTitle className="text-sm sm:text-base flex items-center gap-2">
                  <CalendarCheck className="h-5 w-5 text-primary" />
                  Prenota Intervento
                </CardTitle>
                <CardDescription className="text-xs sm:text-sm">
                  Richiedi un appuntamento per assistenza tecnica
                </CardDescription>
              </CardHeader>
              <CardContent className="p-3 sm:p-4 pt-0">
                {customer && (
                  <CustomerAppointmentBooking
                    clientId={customer.client_id}
                    customerUserId={customer.id}
                    machines={machines}
                  />
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Guide - Come usare il portale */}
          <TabsContent value="guide">
            <CustomerGuideSection onStartTour={startTour} />
          </TabsContent>

          {/* Website */}
          <TabsContent value="website">
            <Card>
              <CardHeader className="p-3 sm:p-4">
                <CardTitle className="text-sm sm:text-base">Materiali Sito Web</CardTitle>
                <CardDescription className="text-xs sm:text-sm">Carica contenuti per il tuo sito</CardDescription>
              </CardHeader>
              <CardContent className="p-3 sm:p-4 pt-0">
                {customer && <CustomerMaterialsSection clientId={customer.client_id} />}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Consumption History */}
          <TabsContent value="consumption">
            <div className="space-y-4">
              <CustomerConsumptionHistory 
                clientId={customer?.client_id || ''} 
                contracts={contracts} 
              />
              <CustomerCounterHistory machines={machines} />
            </div>
          </TabsContent>

          {/* Documents */}
          <TabsContent value="documents">
            {customer && <CustomerDocumentsSection clientId={customer.client_id} />}
          </TabsContent>

          {/* Ratings */}
          <TabsContent value="ratings">
            {customer && (
              <CustomerServiceRating 
                clientId={customer.client_id}
                customerUserId={customer.id}
                tickets={tickets}
              />
            )}
          </TabsContent>

          {/* Profile */}
          <TabsContent value="profile">
            {customer && <CustomerProfileSection customer={customer} />}
          </TabsContent>
        </Tabs>
      </main>

      {/* Chat Widget */}
      <PublicChatWidget 
        companyName="Assistenza Clienti"
        loggedInCustomer={customer ? {
          firstName: customer.first_name,
          lastName: customer.last_name,
          email: customer.email,
          clientId: customer.client_id,
          clientName: customer.clients?.company_name,
        } : undefined}
        customerMachines={machines.map(m => ({
          id: m.id,
          brand: m.brand,
          model: m.model,
          serialNumber: m.serial_number,
        }))}
      />

      {/* Mobile FAB */}
      <CustomerPortalFAB 
        onNewTicket={() => window.dispatchEvent(new Event('open-sara-chat'))}
        onRequestToner={() => {
          toast.info('Funzionalità in arrivo: richiesta toner automatica');
        }}
        onMeterReading={() => {
          if (machines.length > 0) {
            setSelectedMachine(machines[0]);
            setMeterDialogOpen(true);
          } else {
            toast.info('Nessuna macchina disponibile');
          }
        }}
        onCallSupport={() => {
          window.location.href = 'tel:+390123456789';
        }}
      />

      {/* Dialogs */}
      {customer && (
        <CustomerTicketFormDialog
          open={ticketDialogOpen}
          onOpenChange={setTicketDialogOpen}
          clientId={customer.client_id}
          machines={machines}
          onTicketCreated={() => loadData(customer.client_id)}
        />
      )}

      <CustomerTicketDetailDialog
        open={ticketDetailOpen}
        onOpenChange={setTicketDetailOpen}
        ticket={selectedTicket}
        onTicketUpdated={() => customer && loadData(customer.client_id)}
      />

      <MeterReadingsDialog
        open={meterDialogOpen}
        onOpenChange={setMeterDialogOpen}
        machine={selectedMachine}
        isCustomerPortal={true}
      />

      {/* Onboarding Tour */}
      <CustomerOnboardingTour
        open={showTour}
        onOpenChange={closeTour}
        onComplete={completeOnboarding}
      />
    </div>
  );
}
