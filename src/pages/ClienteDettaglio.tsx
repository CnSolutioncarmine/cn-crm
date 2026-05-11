import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useParams, useNavigate } from "react-router-dom";
import { 
  ArrowLeft, 
  Building2, 
  Users, 
  Printer, 
  FileText, 
  Plus,
  Mail,
  Phone,
  Trash2,
  Edit,
  Loader2,
  UserPlus,
  Settings,
  MoreVertical,
  CheckCircle,
  XCircle,
  History,
  Contact,
  Target,
  Tag,
  ClipboardList,
  Receipt,
  Ticket,
  Paperclip,
  Ban,
  MapPin,
  ShoppingCart,
  CreditCard,
  Star
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import type { Client } from "@/hooks/useClients";
import { useMachinesByClient } from "@/hooks/useMachines";
import { useCustomerUsers, useDeleteCustomerUser } from "@/hooks/useCustomerUsers";
import { MachineFormDialog } from "@/components/macchine/MachineFormDialog";
import { ClientFormDialog } from "@/components/clienti/ClientFormDialog";
import { CustomerUserFormDialog } from "@/components/clienti/CustomerUserFormDialog";
import { ClientContactsTab } from "@/components/clienti/ClientContactsTab";
import { ClientTimelineTab } from "@/components/clienti/ClientTimelineTab";
import { ClientTagsManager } from "@/components/clienti/ClientTagsManager";
import { ClientOpportunitiesTab } from "@/components/clienti/ClientOpportunitiesTab";
import { ClientContractsTab } from "@/components/clienti/ClientContractsTab";
import { ClientInvoicesTab } from "@/components/clienti/ClientInvoicesTab";
import { ClientTicketsTab } from "@/components/clienti/ClientTicketsTab";
import { AuditTimeline } from "@/components/audit/AuditTimeline";
import { useClientAuditLogs } from "@/hooks/useAuditLogs";
import { ClientAttachmentsTab } from "@/components/clienti/ClientAttachmentsTab";
import { ClientErpDocumentsTab } from "@/components/clients/ClientErpDocumentsTab";
import { ClientLocationsTab } from "@/components/clienti/ClientLocationsTab";
import { ClientPriceListTab } from "@/components/clienti/ClientPriceListTab";
import { ClientEcommerceOrdersTab } from "@/components/clienti/ClientEcommerceOrdersTab";
import { ClientDashboardTab } from "@/components/clienti/ClientDashboardTab";
import { ClientLoyaltyTab } from "@/components/clienti/ClientLoyaltyTab";
import { ClientPaymentMethodsTab } from "@/components/clienti/ClientPaymentMethodsTab";
import { ClientBlockAlert } from "@/components/clienti/ClientBlockAlert";
import { ClientBlockDialog } from "@/components/clienti/ClientBlockDialog";
import { useContractsByClient } from "@/hooks/useContracts";
import { useInvoicesByClient } from "@/hooks/useInvoices";
import { useTicketsByClient } from "@/hooks/useTickets";
import { useIsMobile } from "@/hooks/use-mobile";
import { useIsCompact } from "@/hooks/use-tablet";
import { useAuthContext } from "@/contexts/AuthContext";
import type { Machine } from "@/hooks/useMachines";
import { ClientVirtuosityBadge } from "@/components/agent/ClientVirtuosityBadge";

const statusConfig = {
  lead: { bg: "bg-status-lead/10", text: "text-status-lead", label: "Lead" },
  prospect: { bg: "bg-status-prospect/10", text: "text-status-prospect", label: "Prospect" },
  attivo: { bg: "bg-status-active/10", text: "text-status-active", label: "Attivo" },
  sospeso: { bg: "bg-status-suspended/10", text: "text-status-suspended", label: "Sospeso" },
  cessato: { bg: "bg-status-ceased/10", text: "text-status-ceased", label: "Cessato" },
};

const machineStatusConfig = {
  attiva: { bg: "bg-status-active/10", text: "text-status-active", label: "Attiva" },
  sospesa: { bg: "bg-status-suspended/10", text: "text-status-suspended", label: "Sospesa" },
  dismessa: { bg: "bg-status-ceased/10", text: "text-status-ceased", label: "Dismessa" },
  in_magazzino: { bg: "bg-muted", text: "text-muted-foreground", label: "Magazzino" },
};

const ClienteDettaglio = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const isCompact = useIsCompact();
  const { employee } = useAuthContext();
  const isCommerciale = employee?.company_role === 'commerciale';
  
  const [isMachineFormOpen, setIsMachineFormOpen] = useState(false);
  const [isUserFormOpen, setIsUserFormOpen] = useState(false);
  const [userPrefill, setUserPrefill] = useState<import("@/components/clienti/CustomerUserFormDialog").CustomerUserPrefill | null>(null);
  const [isClientFormOpen, setIsClientFormOpen] = useState(false);
  const [isBlockDialogOpen, setIsBlockDialogOpen] = useState(false);
  const [editingMachine, setEditingMachine] = useState<Machine | null>(null);
  const [deleteUserId, setDeleteUserId] = useState<string | null>(null);
  
  const { data: client, isLoading: clientLoading } = useQuery({
    queryKey: ["client-detail", id],
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase
        .from("clients")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data as Client | null;
    },
    enabled: !!id,
  });
  const { data: machines = [], isLoading: machinesLoading } = useMachinesByClient(id || null);
  const { data: customerUsers = [], isLoading: usersLoading } = useCustomerUsers(id || null);
  const { data: auditLogs = [], isLoading: auditLoading } = useClientAuditLogs(id || null);
  const { data: contracts = [] } = useContractsByClient(id || null);
  const { data: invoices = [] } = useInvoicesByClient(id || null);
  const { data: tickets = [] } = useTicketsByClient(id || null);
  const deleteCustomerUser = useDeleteCustomerUser();

  // Fetch agent name
  const agentId = client?.agent_id;
  const { data: agentData } = useQuery({
    queryKey: ['client-agent', agentId],
    queryFn: async () => {
      const { data } = await supabase
        .from('employees')
        .select('first_name, last_name')
        .eq('id', agentId!)
        .single();
      return data;
    },
    enabled: !!agentId,
  });

  // Fetch ecommerce orders revenue for Fatturato card
  const clientVat = client?.vat_number;
  const clientEmail = client?.email;
  const { data: ecommerceRevenue = 0 } = useQuery({
    queryKey: ['client-ecommerce-revenue', id, clientVat, clientEmail],
    queryFn: async () => {
      if (!client) return 0;
      const orConditions: string[] = [];
      if (clientVat) orConditions.push(`customer_vat.eq.${clientVat}`);
      if (clientEmail) orConditions.push(`customer_email.eq.${clientEmail}`);
      if (orConditions.length === 0) return 0;

      let query = supabase
        .from('ecommerce_orders')
        .select('subtotal_ex_vat')
        .neq('order_status', 'cancelled');

      query = query.or(orConditions.join(','));
      const { data, error } = await query;
      if (error) return 0;
      return (data || []).reduce((sum, o) => sum + ((o as any).subtotal_ex_vat || 0), 0);
    },
    enabled: !!client && !!(clientVat || clientEmail),
  });

  const activeContracts = contracts.filter(c => c.status === "attivo");
  const openTickets = tickets.filter(t => !["risolto", "chiuso"].includes(t.status));
  const invoicedTotal = invoices.reduce((sum, i) => sum + (i.total_amount || 0), 0);
  const totalFatturato = invoicedTotal + ecommerceRevenue;

  const handleDeleteUser = async () => {
    if (deleteUserId) {
      await deleteCustomerUser.mutateAsync(deleteUserId);
      setDeleteUserId(null);
    }
  };

  if (clientLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!client) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Cliente non trovato</p>
        <Button variant="link" onClick={() => navigate("/clienti")}>
          Torna ai clienti
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Header */}
      <div className="flex items-start gap-4">
        <Button 
          variant="ghost" 
          size="icon" 
          onClick={() => navigate("/clienti")}
          className="shrink-0"
        >
          <ArrowLeft className="w-5 h-5" />
        </Button>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-xl md:text-2xl font-bold text-foreground truncate">
              {client.company_name}
            </h1>
            <Badge 
              variant="outline"
              className={cn(
                "shrink-0",
                statusConfig[client.status].bg,
                statusConfig[client.status].text
              )}
            >
              {statusConfig[client.status].label}
            </Badge>
            <ClientVirtuosityBadge clientName={client.company_name} />
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            {client.sector || "Nessun settore"} • P.IVA: {client.vat_number || "N/D"}
            {agentData && <> • Agente: {agentData.first_name} {agentData.last_name}</>}
          </p>
          {client.erp_external_id && (
            <p className="text-sm text-muted-foreground mt-1 flex items-center gap-1.5">
              <span className="inline-block w-2 h-2 rounded-full bg-status-active" />
              <span className="font-mono font-semibold text-foreground">{client.erp_external_id}</span>
              {client.erp_last_sync_at && (
                <span className="text-xs"> • Sync: {new Date(client.erp_last_sync_at).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
              )}
            </p>
          )}
          <div className="mt-2">
            <ClientTagsManager clientId={client.id} />
          </div>
        </div>
        
        <div className="flex gap-2">
          {!isCommerciale && (
            <Button 
              variant={client.block_type && client.block_type !== 'none' ? "destructive" : "outline"} 
              size="sm" 
              onClick={() => setIsBlockDialogOpen(true)}
            >
              <Ban className="w-4 h-4 mr-2" />
              {!isMobile && (client.block_type && client.block_type !== 'none' ? "Bloccato" : "Blocca")}
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => setIsClientFormOpen(true)}>
            <Edit className="w-4 h-4 mr-2" />
            {!isMobile && "Modifica"}
          </Button>
        </div>
      </div>

      {/* Client Block Alert */}
      {client.block_type && client.block_type !== 'none' && (
        <ClientBlockAlert 
          blockInfo={{
            block_type: client.block_type,
            block_reason: client.block_reason,
            block_amount: client.block_amount,
            blocked_at: client.blocked_at,
          }}
        />
      )}

      {/* Quick Info Cards - Ridotte a 4 essenziali */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className="bg-gradient-to-br from-primary/5 to-primary/10 border-primary/20">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center">
                <Printer className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold text-primary">{machines.length}</p>
                <p className="text-xs text-muted-foreground">
                  Macchine <span className="text-primary">({machines.filter(m => m.status === "attiva").length} att.)</span>
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card className="bg-gradient-to-br from-status-active/5 to-status-active/10 border-status-active/20">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-status-active/20 flex items-center justify-center">
                <FileText className="w-5 h-5 text-status-active" />
              </div>
              <div>
                <p className="text-2xl font-bold text-status-active">{activeContracts.length}</p>
                <p className="text-xs text-muted-foreground">Contratti Attivi</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-amber-500/5 to-amber-500/10 border-amber-500/20">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-500/20 flex items-center justify-center">
                <Receipt className="w-5 h-5 text-amber-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-amber-600">
                  €{totalFatturato.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
                </p>
                <p className="text-xs text-muted-foreground">Fatturato</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className={cn(
          "border-blue-500/20",
          openTickets.length > 0 
            ? "bg-gradient-to-br from-blue-500/5 to-blue-500/10" 
            : "bg-gradient-to-br from-muted/50 to-muted"
        )}>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className={cn(
                "w-10 h-10 rounded-lg flex items-center justify-center",
                openTickets.length > 0 ? "bg-blue-500/20" : "bg-muted"
              )}>
                <Ticket className={cn(
                  "w-5 h-5",
                  openTickets.length > 0 ? "text-blue-600" : "text-muted-foreground"
                )} />
              </div>
              <div>
                <p className={cn(
                  "text-2xl font-bold",
                  openTickets.length > 0 ? "text-blue-600" : "text-muted-foreground"
                )}>
                  {openTickets.length}
                </p>
                <p className="text-xs text-muted-foreground">Ticket Aperti</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs - 10 Tab */}
      <Tabs defaultValue="dashboard" className="space-y-4">
        <div className="overflow-x-auto -mx-1 px-1">
          <TabsList className="inline-flex w-max gap-1">
            {/* ANAGRAFICA */}
            <TabsTrigger value="dashboard" className="gap-1.5">
              <Building2 className="w-4 h-4" />
              <span className={isCompact ? "hidden" : ""}>Dashboard</span>
            </TabsTrigger>
            <TabsTrigger value="sedi" className="gap-1.5">
              <MapPin className="w-4 h-4" />
              <span className={isCompact ? "hidden" : ""}>Sedi</span>
            </TabsTrigger>
            <TabsTrigger value="contatti" className="gap-1.5">
              <Contact className="w-4 h-4" />
              <span className={isCompact ? "hidden" : ""}>Contatti</span>
            </TabsTrigger>
            <TabsTrigger value="utenti" className="gap-1.5">
              <Users className="w-4 h-4" />
              <span className={isCompact ? "hidden" : ""}>Utenti</span>
            </TabsTrigger>
            
            {/* PARCO INSTALLATO */}
            <TabsTrigger value="mif" className="gap-1.5">
              <Printer className="w-4 h-4" />
              <span className={isCompact ? "hidden" : ""}>MIF</span>
            </TabsTrigger>
            <TabsTrigger value="contratti" className="gap-1.5">
              <FileText className="w-4 h-4" />
              <span className={isCompact ? "hidden" : ""}>Contratti</span>
            </TabsTrigger>
            
            {/* OPERATIVO */}
            <TabsTrigger value="fatture" className="gap-1.5">
              <Receipt className="w-4 h-4" />
              <span className={isCompact ? "hidden" : ""}>Fatture</span>
            </TabsTrigger>
            <TabsTrigger value="ticket" className="gap-1.5">
              <Ticket className="w-4 h-4" />
              <span className={isCompact ? "hidden" : ""}>Ticket</span>
            </TabsTrigger>
            
            {/* COMMERCIALE */}
            <TabsTrigger value="opportunita" className="gap-1.5">
              <Target className="w-4 h-4" />
              <span className={isCompact ? "hidden" : ""}>Opportunità</span>
            </TabsTrigger>
            <TabsTrigger value="timeline" className="gap-1.5">
              <ClipboardList className="w-4 h-4" />
              <span className={isCompact ? "hidden" : ""}>Timeline</span>
            </TabsTrigger>
            
            {/* E-COMMERCE */}
            <TabsTrigger value="pagamenti" className="gap-1.5">
              <CreditCard className="w-4 h-4" />
              <span className={isCompact ? "hidden" : ""}>Pagamenti</span>
            </TabsTrigger>
            <TabsTrigger value="listino" className="gap-1.5">
              <Tag className="w-4 h-4" />
              <span className={isCompact ? "hidden" : ""}>Listino</span>
            </TabsTrigger>
            <TabsTrigger value="ordini-ecommerce" className="gap-1.5">
              <ShoppingCart className="w-4 h-4" />
              <span className={isCompact ? "hidden" : ""}>Ordini</span>
            </TabsTrigger>
            <TabsTrigger value="fedelta" className="gap-1.5">
              <Star className="w-4 h-4" />
              <span className={isCompact ? "hidden" : ""}>Fedeltà</span>
            </TabsTrigger>
            
            {/* DOCUMENTALE */}
            <TabsTrigger value="documenti-erp" className="gap-1.5">
              <FileText className="w-4 h-4" />
              <span className={isCompact ? "hidden" : ""}>Doc. ERP</span>
            </TabsTrigger>
            <TabsTrigger value="documenti" className="gap-1.5">
              <Paperclip className="w-4 h-4" />
              <span className={isCompact ? "hidden" : ""}>Documenti</span>
            </TabsTrigger>
            <TabsTrigger value="cronologia" className="gap-1.5">
              <History className="w-4 h-4" />
              <span className={isCompact ? "hidden" : ""}>Cronologia</span>
            </TabsTrigger>
          </TabsList>
        </div>

        {/* MIF - Macchine Installate */}
        <TabsContent value="mif" className="space-y-6">

          {/* Header Actions */}
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-lg">Macchine Installate (MIF)</h3>
              <p className="text-sm text-muted-foreground">
                Parco macchine del cliente
              </p>
            </div>
            {!isCommerciale && (
              <Button 
                size="sm" 
                onClick={() => {
                  setEditingMachine(null);
                  setIsMachineFormOpen(true);
                }}
                className="gap-2"
              >
                <Plus className="w-4 h-4" />
                Nuova Macchina
              </Button>
            )}
          </div>

          {machinesLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : machines.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-12 text-center">
                <div className="w-16 h-16 rounded-full bg-muted mx-auto mb-4 flex items-center justify-center">
                  <Printer className="w-8 h-8 text-muted-foreground/50" />
                </div>
                <h4 className="font-medium text-foreground mb-1">Nessuna macchina installata</h4>
                <p className="text-sm text-muted-foreground mb-4">
                  Inizia aggiungendo la prima macchina per questo cliente
                </p>
                {!isCommerciale && (
                  <Button 
                    variant="outline" 
                    onClick={() => setIsMachineFormOpen(true)}
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Aggiungi macchina
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {machines.map((machine) => {
                const statusInfo = machineStatusConfig[machine.status];
                const isActive = machine.status === "attiva";
                
                return (
                  <Card 
                    key={machine.id} 
                    className={cn(
                      "overflow-hidden border-l-4 hover:shadow-lg transition-all duration-200 group cursor-pointer",
                      isActive ? "border-l-status-active" : 
                      machine.status === "sospesa" ? "border-l-amber-500" : 
                      "border-l-muted-foreground"
                    )}
                    onClick={() => navigate(`/macchine/${machine.id}`)}
                  >
                    <CardContent className="p-0">
                      {/* Header */}
                      <div className={cn(
                        "px-4 py-3 flex items-center justify-between",
                        "bg-gradient-to-r from-muted/50 to-transparent"
                      )}>
                        <div className="flex items-center gap-3">
                          <div className={cn(
                            "w-12 h-12 rounded-xl flex items-center justify-center",
                            isActive ? "bg-status-active/10" : "bg-muted"
                          )}>
                            <Printer className={cn(
                              "w-6 h-6",
                              isActive ? "text-status-active" : "text-muted-foreground"
                            )} />
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="font-bold text-foreground">
                                {machine.brand} {machine.model}
                              </p>
                              <Badge 
                                variant="outline"
                                className={cn(
                                  "text-[10px] font-medium",
                                  statusInfo.bg,
                                  statusInfo.text
                                )}
                              >
                                {statusInfo.label}
                              </Badge>
                            </div>
                            <p className="text-sm text-muted-foreground">
                              S/N: <span className="font-mono">{machine.serial_number}</span>
                            </p>
                          </div>
                        </div>
                        
                        {!isCommerciale && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MoreVertical className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={(e) => {
                                e.stopPropagation();
                                setEditingMachine(machine);
                                setIsMachineFormOpen(true);
                              }}>
                                <Edit className="w-4 h-4 mr-2" />
                                Modifica
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={(e) => e.stopPropagation()}>
                                <Settings className="w-4 h-4 mr-2" />
                                Contatori
                              </DropdownMenuItem>
                              <DropdownMenuItem className="text-destructive" onClick={(e) => e.stopPropagation()}>
                                <Trash2 className="w-4 h-4 mr-2" />
                                Elimina
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </div>

                      {/* Main Content */}
                      <div className="p-4 space-y-4">
                        {/* Location */}
                        {machine.installation_address && (
                          <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <span>📍</span>
                            <span>
                              {machine.installation_city && `${machine.installation_city}, `}
                              {machine.installation_address}
                            </span>
                          </div>
                        )}

                        {/* Counters */}
                        <div className="grid grid-cols-2 gap-3">
                          <div className="bg-muted/50 rounded-lg p-3">
                            <p className="text-xs text-muted-foreground mb-1">Contatore B/N</p>
                            <p className="font-bold text-lg">{machine.current_counter_bw?.toLocaleString() || 0}</p>
                          </div>
                          <div className="bg-cyan-500/10 rounded-lg p-3">
                            <p className="text-xs text-cyan-600 mb-1">Contatore Colore</p>
                            <p className="font-bold text-lg text-cyan-700">{machine.current_counter_color?.toLocaleString() || 0}</p>
                          </div>
                        </div>

                        {/* Quick Action */}
                        <div className="flex items-center justify-end pt-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <span className="text-xs text-primary flex items-center gap-1">
                            Visualizza dettagli
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* Contatti */}
        <TabsContent value="contatti" className="space-y-4">
          <ClientContactsTab 
            clientId={client.id} 
            onCreatePortalUser={(contact) => {
              setUserPrefill({
                first_name: contact.first_name,
                last_name: contact.last_name,
                email: contact.email || undefined,
                phone: contact.phone || contact.mobile || undefined,
              });
              setIsUserFormOpen(true);
            }}
          />
        </TabsContent>

        {/* Utenti Portale */}
        <TabsContent value="utenti" className="space-y-4">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold text-lg">Utenti Portale Cliente</h3>
              <p className="text-sm text-muted-foreground">
                Utenti con accesso al portale clienti
              </p>
            </div>
            <Button size="sm" onClick={() => setIsUserFormOpen(true)}>
              <UserPlus className="w-4 h-4 mr-2" />
              Nuovo Utente
            </Button>
          </div>

          {usersLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : customerUsers.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-12 text-center">
                <Users className="w-12 h-12 mx-auto text-muted-foreground/50 mb-3" />
                <h4 className="font-medium mb-1">Nessun utente registrato</h4>
                <p className="text-muted-foreground text-sm mb-4">
                  Crea un account per permettere al cliente di accedere al portale
                </p>
                <Button onClick={() => setIsUserFormOpen(true)}>
                  <UserPlus className="w-4 h-4 mr-2" />
                  Aggiungi il primo utente
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3">
              {customerUsers.map((user) => (
                <Card key={user.id} className="hover:shadow-md transition-shadow">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                          <span className="text-sm font-semibold text-primary">
                            {user.first_name[0]}{user.last_name[0]}
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="font-medium text-foreground truncate">
                              {user.first_name} {user.last_name}
                            </p>
                            {user.is_primary_contact && (
                              <Badge variant="secondary" className="text-xs">
                                Principale
                              </Badge>
                            )}
                            {!user.is_active && (
                              <Badge variant="outline" className="text-xs text-destructive">
                                Disattivo
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground truncate">
                            {user.email}
                          </p>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-1">
                        {user.phone && (
                          <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                            <a href={`tel:${user.phone}`}>
                              <Phone className="w-4 h-4" />
                            </a>
                          </Button>
                        )}
                        <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                          <a href={`mailto:${user.email}`}>
                            <Mail className="w-4 h-4" />
                          </a>
                        </Button>
                        {!isCommerciale && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MoreVertical className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem>
                                <Edit className="w-4 h-4 mr-2" />
                                Modifica
                              </DropdownMenuItem>
                              <DropdownMenuItem 
                                className="text-destructive"
                                onClick={() => setDeleteUserId(user.id)}
                              >
                                <Trash2 className="w-4 h-4 mr-2" />
                                Elimina
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Sedi */}
        <TabsContent value="sedi" className="space-y-4">
          <ClientLocationsTab clientId={client.id} />
        </TabsContent>

        {/* Dashboard */}
        <TabsContent value="dashboard" className="space-y-4">
          <ClientDashboardTab client={client} />
        </TabsContent>

        {/* Opportunità */}
        <TabsContent value="opportunita" className="space-y-4">
          <ClientOpportunitiesTab clientId={client.id} clientName={client.company_name} />
        </TabsContent>

        {/* Timeline */}
        <TabsContent value="timeline" className="space-y-4">
          <ClientTimelineTab clientId={client.id} />
        </TabsContent>

        {/* Cronologia */}
        <TabsContent value="cronologia" className="space-y-4">
          <AuditTimeline 
            logs={auditLogs} 
            isLoading={auditLoading}
            title="Cronologia Modifiche"
            maxHeight="600px"
          />
        </TabsContent>

        {/* Contratti */}
        <TabsContent value="contratti" className="space-y-4">
          <ClientContractsTab clientId={client.id} />
        </TabsContent>

        {/* Fatture */}
        <TabsContent value="fatture" className="space-y-4">
          <ClientInvoicesTab clientId={client.id} />
        </TabsContent>

        {/* Ticket */}
        <TabsContent value="ticket" className="space-y-4">
          <ClientTicketsTab clientId={client.id} />
        </TabsContent>

        <TabsContent value="documenti-erp" className="space-y-6">
          <ClientErpDocumentsTab clientId={client.id} />
        </TabsContent>

        <TabsContent value="documenti" className="space-y-6">
          <ClientAttachmentsTab clientId={client.id} />
        </TabsContent>

        {/* Metodi di Pagamento */}
        <TabsContent value="pagamenti" className="space-y-4">
          <ClientPaymentMethodsTab clientId={client.id} companyId={client.company_id || undefined} />
        </TabsContent>

        {/* Listino Vendita */}
        <TabsContent value="listino" className="space-y-4">
          <ClientPriceListTab clientId={client.id} />
        </TabsContent>

        {/* Storico Ordini E-commerce */}
        <TabsContent value="ordini-ecommerce" className="space-y-4">
          <ClientEcommerceOrdersTab 
            clientId={client.id} 
            clientVat={client.vat_number || undefined}
            clientEmail={client.email || undefined}
          />
        </TabsContent>

        {/* Programma Fedeltà */}
        <TabsContent value="fedelta" className="space-y-4">
          <ClientLoyaltyTab clientId={client.id} />
        </TabsContent>
      </Tabs>

      {/* Dialogs */}
      <ClientFormDialog
        open={isClientFormOpen}
        onOpenChange={setIsClientFormOpen}
        client={client}
      />

      <MachineFormDialog 
        open={isMachineFormOpen} 
        onOpenChange={setIsMachineFormOpen}
        machine={editingMachine}
        defaultClientId={id}
      />

      <CustomerUserFormDialog
        open={isUserFormOpen}
        onOpenChange={(open) => {
          setIsUserFormOpen(open);
          if (!open) setUserPrefill(null);
        }}
        clientId={id || ""}
        prefill={userPrefill}
      />

      <AlertDialog open={!!deleteUserId} onOpenChange={() => setDeleteUserId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Conferma eliminazione</AlertDialogTitle>
            <AlertDialogDescription>
              Sei sicuro di voler eliminare questo utente? L'azione non può essere annullata.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleDeleteUser}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ClientBlockDialog
        open={isBlockDialogOpen}
        onOpenChange={setIsBlockDialogOpen}
        client={client}
      />
    </div>
  );
};

export default ClienteDettaglio;
