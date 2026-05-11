import { useState, useEffect } from 'react';
import { useUserRole } from '@/hooks/useUserRole';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { 
  ArrowLeft, Clock, User, Building2, Printer, Calendar, 
  MessageSquare, Paperclip, Tag, AlertTriangle, CheckCircle,
  Edit, Trash2, UserCheck, RotateCcw, Send, ChevronDown,
  Sparkles, ClipboardList, Package, FileCheck, Loader2, MoreVertical,
  Wrench, DollarSign, Phone, Mail, Users, Smartphone, MapPin, Truck, Download, Monitor
} from 'lucide-react';
import { useRouteDistance } from '@/hooks/useRouteDistance';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from '@/components/ui/alert-dialog';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SLAWidget } from '@/components/ticket/SLAWidget';
import { SLATimelineCard } from '@/components/ticket/SLATimelineCard';
import { TicketActivityTimeline } from '@/components/ticket/TicketActivityTimeline';
import { TicketSessionsHistory } from '@/components/ticket/TicketSessionsHistory';
import { TicketTagsInput } from '@/components/ticket/TicketTagsInput';
import { TicketWatchersManager } from '@/components/ticket/TicketWatchersManager';
import { TicketFeedbackWidget } from '@/components/ticket/TicketFeedbackWidget';
import { TicketContextPanel } from '@/components/ticket/TicketContextPanel';
import { TicketChecklist } from '@/components/ticket/TicketChecklist';
import { TicketMaterialsTracker } from '@/components/ticket/TicketMaterialsTracker';
import { StructuredClosureForm } from '@/components/ticket/StructuredClosureForm';
import { InterventionGuide } from '@/components/ticket/InterventionGuide';
import { TicketBillingPanel } from '@/components/ticket/TicketBillingPanel';
import { AnomaliesPanel } from '@/components/ticket/AnomaliesPanel';
import { TicketFormDialog } from '@/components/ticket/TicketFormDialog';
import { TicketCostsPanel } from '@/components/ticket/TicketCostsPanel';
import { InterventionCostsEditor } from '@/components/ticket/InterventionCostsEditor';
import { TicketQuoteVsActual } from '@/components/ticket/TicketQuoteVsActual';
import { CRMQuickActions } from '@/components/ticket/CRMQuickActions';
import { TicketLifecycleTimeline } from '@/components/ticket/TicketLifecycleTimeline';
import { TicketMaterialConsumption } from '@/components/ticket/TicketMaterialConsumption';
import { TicketPartsUsed } from '@/components/ticket/TicketPartsUsed';
import { SLAPauseButton } from '@/components/ticket/SLAPauseButton';
import { AIChatHistory } from '@/components/ticket/AIChatHistory';
import { CloseTicketOTPDialog } from '@/components/ticket/CloseTicketOTPDialog';
import { RTCloseTicketWizard } from '@/components/ticket/RTCloseTicketWizard';
import { EditableField } from '@/components/ui/EditableField';
import { TicketDeviceConfigs } from '@/components/ticket/TicketDeviceConfigs';
import { MachineAdminCredentialsCard } from '@/components/machine/MachineAdminCredentialsCard';
import { useTicket, useUpdateTicket, useAssignTicket, useCloseTicket } from '@/hooks/useTickets';
import { useEmployees } from '@/hooks/useEmployees';
import { useLogTicketActivity } from '@/hooks/useTicketActivityLog';
import { useContextualizeTicket, TicketContext, AISuggestions, useTicketClosure } from '@/hooks/useTicketContext';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { useClientLocations } from '@/hooks/useClientLocations';
import { useIsMobile } from '@/hooks/use-mobile';
import { useIsCompact } from '@/hooks/use-tablet';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

const statusConfig: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  aperto: { label: 'Aperto', color: 'bg-blue-500', icon: <Clock className="h-3 w-3" /> },
  assegnato: { label: 'Assegnato', color: 'bg-yellow-500', icon: <UserCheck className="h-3 w-3" /> },
  in_lavorazione: { label: 'In Lavorazione', color: 'bg-orange-500', icon: <Clock className="h-3 w-3" /> },
  in_attesa: { label: 'In Attesa', color: 'bg-purple-500', icon: <Clock className="h-3 w-3" /> },
  risolto: { label: 'Risolto', color: 'bg-green-500', icon: <CheckCircle className="h-3 w-3" /> },
  chiuso: { label: 'Chiuso', color: 'bg-gray-500', icon: <CheckCircle className="h-3 w-3" /> },
};

const priorityConfig: Record<string, { label: string; color: string }> = {
  bassa: { label: 'Bassa', color: 'bg-green-500' },
  normale: { label: 'Normale', color: 'bg-blue-500' },
  alta: { label: 'Alta', color: 'bg-orange-500' },
  fermo_macchina: { label: 'Fermo Macchina', color: 'bg-red-500' },
};

const channelLabels: Record<string, string> = {
  web: 'Portale Web',
  email: 'Email',
  phone: 'Telefono',
  whatsapp: 'WhatsApp',
  customer_portal: 'Portale Cliente',
  api: 'API',
  qr_code: 'QR Code',
  ai_chat: '💬 Chat AI',
};

export default function TicketDettaglio() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const isMobile = useIsMobile();
  const isCompact = useIsCompact();
  const { currentCompany } = useCompanyContext();
  const { data: ticket, isLoading, error } = useTicket(id);
  const { data: employees } = useEmployees();
  const updateTicket = useUpdateTicket();
  const assignTicket = useAssignTicket();
  const closeTicket = useCloseTicket();
  const logActivity = useLogTicketActivity();
  const contextualizeTicket = useContextualizeTicket();
  const { isAdmin } = useUserRole();
  const routeDistance = useRouteDistance({ clientId: ticket?.client_id, machineId: ticket?.machine_id, clientLocationId: ticket?.client_location_id });
  const { data: closureData } = useTicketClosure(ticket?.id || null);
  const isTicketOnSite = (ticket as any)?.intervention_type === 'on_site';
  const { data: clientLocationsForDetail = [] } = useClientLocations(isTicketOnSite ? ticket?.client_id : null);

  // Check if we're on the edit route
  const isEditRoute = location.pathname.endsWith('/modifica');
  const [editDialogOpen, setEditDialogOpen] = useState(isEditRoute);

  const [replyText, setReplyText] = useState('');
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);
  const [activeTab, setActiveTab] = useState('lifecycle');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [reopenDialogOpen, setReopenDialogOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [otpSignatureOpen, setOtpSignatureOpen] = useState(false);
  const [closeWizardOpen, setCloseWizardOpen] = useState(false);
  
  // Context state
  const [ticketContext, setTicketContext] = useState<TicketContext | null>(null);
  const [aiSuggestions, setAiSuggestions] = useState<AISuggestions | null>(null);
  const [calculatedPriority, setCalculatedPriority] = useState<string | null>(null);
  const [priorityFactors, setPriorityFactors] = useState<Record<string, any> | null>(null);
  const [isLoadingContext, setIsLoadingContext] = useState(false);

  // Open edit dialog when navigating to /modifica route
  useEffect(() => {
    if (isEditRoute && ticket) {
      setEditDialogOpen(true);
    }
  }, [isEditRoute, ticket]);

  // Handle dialog close - navigate back to ticket detail
  const handleEditDialogClose = (open: boolean) => {
    setEditDialogOpen(open);
    if (!open && isEditRoute) {
      navigate(`/ticket/${id}`, { replace: true });
    }
  };

  // Fetch context when ticket loads
  useEffect(() => {
    if (ticket?.id && ticket?.machine_id) {
      fetchContext();
    }
  }, [ticket?.id, ticket?.machine_id]);

  const fetchContext = async () => {
    if (!ticket) return;
    setIsLoadingContext(true);
    try {
      const result = await contextualizeTicket.mutateAsync({
        ticketId: ticket.id,
        machineId: ticket.machine_id || undefined,
        title: ticket.subject,
        description: ticket.description || undefined
      });
      
      if (result.success) {
        setTicketContext(result.context);
        setAiSuggestions(result.aiSuggestions);
        setCalculatedPriority(result.calculatedPriority);
        setPriorityFactors(result.priorityFactors);
      }
    } catch (error) {
      console.error('Error fetching context:', error);
    } finally {
      setIsLoadingContext(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (error || !ticket) {
    return (
      <div className="text-center py-12">
        <p className="text-destructive">Ticket non trovato</p>
        <Button variant="ghost" onClick={() => navigate('/ticket')} className="mt-4">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Torna ai Ticket
        </Button>
      </div>
    );
  }

  const handleStatusChange = async (newStatus: string) => {
    try {
      await updateTicket.mutateAsync({ id: ticket.id, status: newStatus as any });
      toast.success('Stato aggiornato');
    } catch (error) {
      toast.error('Errore nell\'aggiornamento dello stato');
    }
  };

  const handlePriorityChange = async (newPriority: string) => {
    try {
      await updateTicket.mutateAsync({ id: ticket.id, priority: newPriority as any });
      toast.success('Priorità aggiornata');
    } catch (error) {
      toast.error('Errore nell\'aggiornamento della priorità');
    }
  };

  const handleAssign = async (employeeId: string) => {
    try {
      await assignTicket.mutateAsync({ ticketId: ticket.id, employeeId });
      toast.success('Ticket assegnato');
    } catch (error) {
      toast.error('Errore nell\'assegnazione');
    }
  };

  const handleTagsChange = async (newTags: string[]) => {
    try {
      await updateTicket.mutateAsync({ id: ticket.id, tags: newTags } as any);
      toast.success('Tags aggiornati');
    } catch (error) {
      toast.error('Errore nell\'aggiornamento dei tags');
    }
  };

  const handleSendReply = async () => {
    if (!replyText.trim()) return;
    setIsSubmittingReply(true);
    try {
      await logActivity.mutateAsync({
        ticket_id: ticket.id,
        action: 'replied',
        metadata: { content: replyText },
      });
      setReplyText('');
      toast.success('Risposta inviata');
    } catch (error) {
      toast.error('Errore nell\'invio della risposta');
    } finally {
      setIsSubmittingReply(false);
    }
  };

  const handleViewSimilarTicket = (ticketId: string) => {
    navigate(`/ticket/${ticketId}`);
  };

  const handleApplySuggestedPriority = async () => {
    if (calculatedPriority) {
      await handlePriorityChange(calculatedPriority);
    }
  };

  const isResolved = ticket.status === 'risolto' || ticket.status === 'chiuso';
  const companyId = currentCompany?.id || ticket.company_id || '';

  // Access dynamic fields safely with type assertion
  const ticketData = ticket as any;
  const channel = ticketData.channel;
  const tags = ticketData.tags || [];
  const slaResponseDueAt = ticketData.sla_response_due_at;

  // Sidebar content - reused in both desktop column and mobile sheet
  const SidebarContent = () => (
    <div className="space-y-4">
      {/* SLA Widget */}
      <SLAWidget 
        responseDueAt={slaResponseDueAt}
        resolutionDueAt={ticketData.sla_resolution_due_at}
        responseMetAt={ticketData.first_response_at}
        resolvedAt={ticketData.resolved_at}
        createdAt={ticket.created_at}
      />
      <SLATimelineCard ticket={ticket as any} />
      {!isResolved && (slaResponseDueAt || ticketData.sla_due_at) && (
        <SLAPauseButton
          ticketId={ticket.id}
          isPaused={!!ticketData.sla_paused_at}
          pauseReason={ticketData.sla_pause_reason}
        />
      )}

      {/* Ticket Details */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Dettagli</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {ticket.client_id && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Building2 className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="truncate">{ticketData.client?.company_name || 'Cliente'}</span>
              </div>
              
              {/* Contatti cliente */}
              <div className="pl-6 space-y-2 text-xs text-muted-foreground">
                {ticketData.client?.tech_contact_name && (
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <Users className="h-3 w-3" />
                      <span className="font-medium">{ticketData.client.tech_contact_name}</span>
                      <span className="text-muted-foreground/70">(Tecnico)</span>
                    </div>
                    {ticketData.client.tech_contact_phone && (
                      <a href={`tel:${ticketData.client.tech_contact_phone}`} className="flex items-center gap-1.5 hover:text-primary">
                        <Phone className="h-3 w-3" />
                        <span>{ticketData.client.tech_contact_phone}</span>
                      </a>
                    )}
                    {ticketData.client.tech_contact_email && (
                      <a href={`mailto:${ticketData.client.tech_contact_email}`} className="flex items-center gap-1.5 hover:text-primary">
                        <Mail className="h-3 w-3" />
                        <span className="truncate">{ticketData.client.tech_contact_email}</span>
                      </a>
                    )}
                  </div>
                )}
                
                {ticketData.client?.admin_contact_name && (
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <Users className="h-3 w-3" />
                      <span className="font-medium">{ticketData.client.admin_contact_name}</span>
                      <span className="text-muted-foreground/70">(Ammin.)</span>
                    </div>
                    {ticketData.client.admin_contact_phone && (
                      <a href={`tel:${ticketData.client.admin_contact_phone}`} className="flex items-center gap-1.5 hover:text-primary">
                        <Phone className="h-3 w-3" />
                        <span>{ticketData.client.admin_contact_phone}</span>
                      </a>
                    )}
                  </div>
                )}
                
                {ticketData.client?.decision_maker_name && (
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <Users className="h-3 w-3" />
                      <span className="font-medium">{ticketData.client.decision_maker_name}</span>
                      <span className="text-muted-foreground/70">(Decision Maker)</span>
                    </div>
                    {ticketData.client.decision_maker_phone && (
                      <a href={`tel:${ticketData.client.decision_maker_phone}`} className="flex items-center gap-1.5 hover:text-primary">
                        <Phone className="h-3 w-3" />
                        <span>{ticketData.client.decision_maker_phone}</span>
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
          
          {ticket.machine_id && (
            <div className="flex items-center gap-2 text-sm">
              <Printer className="h-4 w-4 text-muted-foreground shrink-0" />
              <span className="truncate">{ticketData.machine?.model || 'Macchina'}</span>
            </div>
          )}
          {ticket.assigned_to && (
            <div className="flex items-center gap-2 text-sm">
              <User className="h-4 w-4 text-muted-foreground shrink-0" />
              <span className="truncate">
                {employees?.find(e => e.id === ticket.assigned_to)?.first_name || 'Assegnato'}
              </span>
            </div>
          )}
          <div className="flex items-center gap-2 text-sm">
            <Calendar className="h-4 w-4 text-muted-foreground shrink-0" />
            <span>{format(new Date(ticket.created_at), 'dd/MM/yyyy HH:mm', { locale: it })}</span>
          </div>

          {/* Ore intervento - editable by admin */}
          {isAdmin && (
            <div className="flex items-center gap-2 text-sm">
              <Clock className="h-4 w-4 text-muted-foreground shrink-0" />
              <div className="flex-1">
                <EditableField
                  label="Ore intervento"
                  value={ticketData.labor_hours ?? 0}
                  type="number"
                  onSave={async (val) => {
                    await updateTicket.mutateAsync({ id: ticket.id, labor_hours: val } as any);
                  }}
                />
              </div>
            </div>
          )}

          {/* Tipo intervento - editable by admin */}
          {isAdmin && (
            <div className="flex items-center gap-2 text-sm">
              <Truck className="h-4 w-4 text-muted-foreground shrink-0" />
              <div className="flex-1">
                <EditableField
                  label="Tipo intervento"
                  value={ticketData.intervention_type || ''}
                  type="select"
                  options={[
                    { value: 'on_site', label: 'On-site' },
                    { value: 'remote', label: 'Da Remoto' },
                  ]}
                  onSave={async (val) => {
                    await updateTicket.mutateAsync({ id: ticket.id, intervention_type: val } as any);
                  }}
                />
              </div>
            </div>
          )}

          {/* Sede intervento (on-site only) */}
          {isTicketOnSite && clientLocationsForDetail.length > 0 && (
            <div className="flex items-center gap-2 text-sm">
              <MapPin className="h-4 w-4 text-muted-foreground shrink-0" />
              <div className="flex-1">
                <Select
                  value={ticketData.client_location_id || "none"}
                  onValueChange={async (val) => {
                    try {
                      await updateTicket.mutateAsync({ id: ticket.id, client_location_id: val === "none" ? null : val } as any);
                      toast.success('Sede intervento aggiornata');
                    } catch { toast.error('Errore aggiornamento sede'); }
                  }}
                >
                  <SelectTrigger className="h-7 text-xs">
                    <SelectValue placeholder="Sede intervento..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">— Nessuna sede —</SelectItem>
                    {clientLocationsForDetail.map((loc) => (
                      <SelectItem key={loc.id} value={loc.id}>
                        {loc.location_name || loc.address || "Sede"}
                        {loc.city ? ` - ${loc.city}` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {/* Fatturabilità badge */}
          <div className="flex items-center gap-2 text-sm">
            <DollarSign className="h-4 w-4 text-muted-foreground shrink-0" />
            <div className="flex-1">
              {ticketData.contract_id ? (
                <Badge variant="secondary" className="text-xs bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                  In contratto
                </Badge>
              ) : ticketData.billable === false ? (
                <Badge variant="secondary" className="text-xs">Non a pagamento</Badge>
              ) : (
                <Badge variant="secondary" className="text-xs bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
                  A pagamento
                </Badge>
              )}
            </div>
          </div>

          {/* Metodo pagamento */}
          {ticketData.payment_method && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <DollarSign className="h-4 w-4 shrink-0" />
              <span className="capitalize">{ticketData.payment_method}</span>
            </div>
          )}

          {/* Forfait */}
          {ticketData.is_forfait && ticketData.forfait_amount && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <DollarSign className="h-4 w-4 shrink-0" />
              <span>Forfait: €{ticketData.forfait_amount?.toFixed(2)}</span>
            </div>
          )}
          
          {/* Distanza sede operativa → cliente */}
          {routeDistance.isLoading ? (
            <div className="flex items-center gap-2 text-sm">
              <MapPin className="h-4 w-4 text-muted-foreground shrink-0" />
              <span className="text-muted-foreground">Calcolo distanza...</span>
            </div>
          ) : routeDistance.distanceKm ? (
            <div className="flex items-center gap-2 text-sm">
              <MapPin className="h-4 w-4 text-muted-foreground shrink-0" />
              <span className="text-muted-foreground">
                ~{routeDistance.distanceKm.toFixed(1)} km dalla sede
                {routeDistance.durationFormatted && ` (${routeDistance.durationFormatted})`}
              </span>
            </div>
          ) : routeDistance.error ? (
            <div className="flex items-center gap-2 text-sm">
              <MapPin className="h-4 w-4 text-destructive shrink-0" />
              <span className="text-xs text-muted-foreground">{routeDistance.error}</span>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Riepilogo Chiusura */}
      {isResolved && closureData && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-green-600" />
              Riepilogo Chiusura
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {closureData.solution_applied && (
              <div>
                <span className="text-xs font-medium text-muted-foreground">Soluzione applicata</span>
                <p className="mt-0.5">{closureData.solution_applied}</p>
              </div>
            )}
            {closureData.root_cause && (
              <div>
                <span className="text-xs font-medium text-muted-foreground">Causa</span>
                <p className="mt-0.5">{closureData.root_cause}</p>
              </div>
            )}
            <Separator />
            <div className="grid grid-cols-2 gap-2 text-xs">
              {ticketData.labor_hours != null && (
                <div>
                  <span className="text-muted-foreground">Durata Intervento</span>
                  <p className="font-medium">{ticketData.labor_hours}h</p>
                </div>
              )}
              {ticketData.travel_km != null && (
                <div>
                  <span className="text-muted-foreground">Km Viaggio</span>
                  <p className="font-medium">{ticketData.travel_km} km</p>
                </div>
              )}
              {ticketData.travel_time_minutes != null && (
                <div>
                  <span className="text-muted-foreground">Tempo Viaggio</span>
                  <p className="font-medium">
                    {(() => {
                      const mins = ticketData.travel_time_minutes;
                      if (mins < 60) return `${mins} min`;
                      const h = Math.floor(mins / 60);
                      const m = mins % 60;
                      return m > 0 ? `${h}h ${m}min` : `${h}h`;
                    })()}
                  </p>
                </div>
              )}
              {closureData.total_cost != null && closureData.total_cost > 0 && (
                <div>
                  <span className="text-muted-foreground">Costo Totale</span>
                  <p className="font-medium">€{closureData.total_cost.toFixed(2)}</p>
                </div>
              )}
            </div>
            {closureData.customer_trained && (
              <Badge variant="secondary" className="text-xs">✓ Cliente formato</Badge>
            )}
            {closureData.preventive_action && (
              <div>
                <span className="text-xs font-medium text-muted-foreground">Azione preventiva</span>
                <p className="mt-0.5">{closureData.preventive_action}</p>
              </div>
            )}
            {ticket.closed_at && (
              <div className="text-xs text-muted-foreground">
                Chiuso il {format(new Date(ticket.closed_at), 'dd/MM/yyyy HH:mm', { locale: it })}
              </div>
            )}
          </CardContent>
        </Card>
      )}
      {/* Tags */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Tag className="h-4 w-4" />
            Tags
          </CardTitle>
        </CardHeader>
        <CardContent>
          <TicketTagsInput
            tags={tags}
            onChange={handleTagsChange}
            disabled={isResolved}
          />
        </CardContent>
      </Card>

      {/* Watchers */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Osservatori</CardTitle>
        </CardHeader>
        <CardContent>
          <TicketWatchersManager ticketId={ticket.id} />
        </CardContent>
      </Card>

      {/* Anomalies Panel - if machine has anomalies */}
      {ticket.machine_id && (
        <AnomaliesPanel machineId={ticket.machine_id} compact />
      )}

      {/* Feedback */}
      {isResolved && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Feedback</CardTitle>
          </CardHeader>
          <CardContent>
            <TicketFeedbackWidget ticketId={ticket.id} isResolved={isResolved} />
          </CardContent>
        </Card>
      )}
    </div>
  );

  return (
    <div className="space-y-4 md:space-y-6 pb-8">
      {/* Header - Mobile Optimized */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 md:gap-4 min-w-0 flex-1">
          <Button variant="ghost" size="icon" onClick={() => navigate('/ticket')} className="shrink-0">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="outline" className="font-mono text-xs">
                {ticket.ticket_number}
              </Badge>
              {channel && !isMobile && (
                <Badge variant="secondary" className="text-xs">
                  {channelLabels[channel] || channel}
                </Badge>
              )}
              {calculatedPriority && calculatedPriority !== ticket.priority && !isMobile && (
                <Badge 
                  variant="outline" 
                  className="text-xs border-yellow-500 text-yellow-600 cursor-pointer hover:bg-yellow-50"
                  onClick={handleApplySuggestedPriority}
                >
                  <Sparkles className="h-3 w-3 mr-1" />
                  Priorità suggerita: {priorityConfig[calculatedPriority]?.label}
                </Badge>
              )}
            </div>
            <h1 className="text-lg md:text-2xl font-bold mt-1 truncate">{ticket.subject}</h1>
          </div>
        </div>

        <div className="flex items-center gap-1 md:gap-2 shrink-0">
          {/* Mobile: Info Sheet Trigger */}
          {isCompact && (
            <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" size="icon">
                  <User className="h-4 w-4" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-[300px] overflow-y-auto">
                <SheetHeader>
                  <SheetTitle>Info Ticket</SheetTitle>
                </SheetHeader>
                <div className="mt-4">
                  <SidebarContent />
                </div>
              </SheetContent>
            </Sheet>
          )}

          {ticket.machine_id && !isCompact && (
            <Button
              variant="outline"
              size="sm"
              onClick={fetchContext}
              disabled={isLoadingContext}
            >
              {isLoadingContext ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4 mr-2" />
              )}
              Analizza AI
            </Button>
          )}
          {!isResolved && (
            <Button
              size={isCompact ? "sm" : "default"}
              onClick={() => setCloseWizardOpen(true)}
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              <FileCheck className="h-4 w-4 mr-1.5" />
              {!isCompact && 'Chiudi Ticket'}
            </Button>
          )}
          
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size={isCompact ? "icon" : "default"}>
                {isCompact ? (
                  <MoreVertical className="h-4 w-4" />
                ) : (
                  <>
                    Azioni
                    <ChevronDown className="h-4 w-4 ml-2" />
                  </>
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {ticket.machine_id && isCompact && (
                <DropdownMenuItem onClick={fetchContext} disabled={isLoadingContext}>
                  <Sparkles className="h-4 w-4 mr-2" />
                  Analizza AI
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => navigate(`/ticket/${ticket.id}/modifica`)}>
                <Edit className="h-4 w-4 mr-2" />
                Modifica
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate(`/tecnico/ticket/${ticket.id}`)}>
                <Smartphone className="h-4 w-4 mr-2" />
                Apri in App Tecnico
              </DropdownMenuItem>
              <DropdownMenuItem onClick={async () => {
                try {
                  const { downloadBlankRapportino } = await import('@/lib/blankRapportinoGenerator');
                  await downloadBlankRapportino(ticket.id);
                  toast.success('Rapportino scaricato');
                } catch {
                  toast.error('Errore nel download del rapportino');
                }
              }}>
                <Download className="h-4 w-4 mr-2" />
                Stampa Rapportino
              </DropdownMenuItem>
              {(ticket.status === 'chiuso' || ticket.status === 'risolto') && (
                <>
                  <DropdownMenuItem onClick={() => setOtpSignatureOpen(true)}>
                    <Mail className="h-4 w-4 mr-2" />
                    Richiedi Firma OTP
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setReopenDialogOpen(true)}>
                    <RotateCcw className="h-4 w-4 mr-2" />
                    Riapri Ticket
                  </DropdownMenuItem>
                </>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-destructive">
                <Trash2 className="h-4 w-4 mr-2" />
                Elimina
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Reopen Dialog */}
          <AlertDialog open={reopenDialogOpen} onOpenChange={setReopenDialogOpen}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Riapri Ticket</AlertDialogTitle>
                <AlertDialogDescription>
                  Inserisci il motivo per cui stai riaprendo questo ticket. Il motivo è obbligatorio e verrà registrato nello storico attività.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <Textarea
                placeholder="Motivo della riapertura..."
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                rows={3}
              />
              <AlertDialogFooter>
                <AlertDialogCancel onClick={() => { setReopenReason(''); }}>Annulla</AlertDialogCancel>
                <AlertDialogAction
                  disabled={!reopenReason.trim() || updateTicket.isPending}
                  onClick={async () => {
                    try {
                      await updateTicket.mutateAsync({ id: ticket.id, status: 'aperto' as any });
                      await logActivity.mutateAsync({
                        ticket_id: ticket.id,
                        action: 'reopened',
                        metadata: { reason: reopenReason },
                      });
                      toast.success('Ticket riaperto');
                      setReopenReason('');
                      setReopenDialogOpen(false);
                    } catch {
                      toast.error('Errore nella riapertura del ticket');
                    }
                  }}
                >
                  <RotateCcw className="h-4 w-4 mr-2" />
                  Riapri
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-4 md:space-y-6">
          {/* Status and Priority Bar - Mobile Optimized */}
          <Card>
            <CardContent className="py-3 md:py-4">
              <div className={cn(
                "flex gap-3 md:gap-4",
                isCompact ? "flex-col" : "flex-wrap items-center"
              )}>
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <span className="text-sm text-muted-foreground shrink-0">Stato:</span>
                  <Select value={ticket.status} onValueChange={handleStatusChange}>
                    <SelectTrigger className={cn("flex-1", isCompact ? "w-full" : "w-40")}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(statusConfig).map(([value, config]) => (
                        <SelectItem key={value} value={value}>
                          <div className="flex items-center gap-2">
                            <div className={cn("w-2 h-2 rounded-full", config.color)} />
                            {config.label}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <span className="text-sm text-muted-foreground shrink-0">Priorità:</span>
                  <Select value={ticket.priority} onValueChange={handlePriorityChange}>
                    <SelectTrigger className={cn("flex-1", isCompact ? "w-full" : "w-40")}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(priorityConfig).map(([value, config]) => (
                        <SelectItem key={value} value={value}>
                          <div className="flex items-center gap-2">
                            <div className={cn("w-2 h-2 rounded-full", config.color)} />
                            {config.label}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <span className="text-sm text-muted-foreground shrink-0">Assegnato:</span>
                  <Select 
                    value={ticket.assigned_to || ''} 
                    onValueChange={handleAssign}
                  >
                    <SelectTrigger className={cn("flex-1", isCompact ? "w-full" : "w-48")}>
                      <SelectValue placeholder="Non assegnato" />
                    </SelectTrigger>
                    <SelectContent>
                      {employees?.map(emp => (
                        <SelectItem key={emp.id} value={emp.id}>
                          {emp.first_name} {emp.last_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Quick Actions Bar */}
          <CRMQuickActions ticket={ticketData} onQuickClose={() => navigate('/ticket')} />

          {/* Description */}
          <Card>
            <CardHeader className="pb-2 md:pb-3">
              <CardTitle className="text-base">Descrizione</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm whitespace-pre-wrap">
                {ticket.description || 'Nessuna descrizione'}
              </p>
            </CardContent>
          </Card>

          {/* Material Consumption Status */}
          {ticket.machine_id && (
            <TicketMaterialConsumption
              machineId={ticket.machine_id}
              machineBrand={ticketData.machine?.brand}
              machineModel={ticketData.machine?.model}
              currentCounterBw={ticketData.machine?.current_counter_bw}
              currentCounterColor={ticketData.machine?.current_counter_color}
              lastReadingDate={ticketData.machine?.last_reading_date}
            />
          )}

          {/* Context Panel - AI Suggestions */}
          {(ticketContext || isLoadingContext) && (
            <TicketContextPanel
              context={ticketContext}
              aiSuggestions={aiSuggestions}
              calculatedPriority={calculatedPriority}
              priorityFactors={priorityFactors}
              isLoading={isLoadingContext}
              onViewSimilarTicket={handleViewSimilarTicket}
            />
          )}

          {/* AI Chat History - if ticket was created from AI chat */}
          {(ticketData as any).source_ai_conversation_id && (
            <AIChatHistory 
              conversationId={(ticketData as any).source_ai_conversation_id} 
              defaultOpen={false}
            />
          )}

          {/* Tabs - Mobile Optimized with horizontal scroll */}
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="flex w-full overflow-x-auto gap-1 pb-1 justify-start h-auto p-1">
              <TabsTrigger value="lifecycle" className="gap-1 px-1.5 md:px-3">
                <Clock className="h-4 w-4" />
                {!isCompact && <span>Ciclo</span>}
              </TabsTrigger>
              <TabsTrigger value="activity" className="gap-1 px-1.5 md:px-3">
                <Clock className="h-4 w-4" />
                {!isCompact && <span>Attività</span>}
              </TabsTrigger>
              <TabsTrigger value="guide" className="gap-1 px-1.5 md:px-3">
                <Wrench className="h-4 w-4" />
                {!isCompact && <span>Guida</span>}
              </TabsTrigger>
              <TabsTrigger value="checklist" className="gap-1 px-1.5 md:px-3">
                <ClipboardList className="h-4 w-4" />
                {!isCompact && <span>Checklist</span>}
              </TabsTrigger>
              <TabsTrigger value="materials" className="gap-1 px-1.5 md:px-3">
                <Package className="h-4 w-4" />
                {!isCompact && <span>Materiali</span>}
              </TabsTrigger>
              <TabsTrigger value="replies" className="gap-1 px-1.5 md:px-3">
                <MessageSquare className="h-4 w-4" />
                {!isCompact && <span>Chat</span>}
              </TabsTrigger>
              <TabsTrigger value="device_configs" className="gap-1 px-1.5 md:px-3">
                <Monitor className="h-4 w-4" />
                {!isCompact && <span>PC</span>}
              </TabsTrigger>
              <TabsTrigger value="billing_closure" className="gap-1 px-1.5 md:px-3">
                <FileCheck className="h-4 w-4" />
                {!isCompact && <span>Chiusura</span>}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="lifecycle" className="mt-4">
              <div className="space-y-4">
                <TicketLifecycleTimeline ticketId={ticket.id} />
                <TicketSessionsHistory ticketId={ticket.id} />
              </div>
            </TabsContent>

            <TabsContent value="activity" className="mt-4">
              <Card>
                <CardContent className="pt-4 md:pt-6">
                  <TicketActivityTimeline ticketId={ticket.id} includeInternal />
                </CardContent>
              </Card>
            </TabsContent>

              <TabsContent value="guide" className="mt-4">
                <InterventionGuide 
                  ticketId={ticket.id}
                  machineModel={ticketData.machine?.model}
                />
            </TabsContent>

            <TabsContent value="checklist" className="mt-4">
              <TicketChecklist 
                ticketId={ticket.id} 
                companyId={companyId}
                readOnly={isResolved}
              />
            </TabsContent>

            <TabsContent value="materials" className="mt-4 space-y-4">
              <TicketMaterialsTracker 
                ticketId={ticket.id} 
                companyId={companyId}
                readOnly={isResolved}
              />
              <TicketPartsUsed
                ticketId={ticket.id}
                companyId={companyId}
                readOnly={isResolved}
              />
            </TabsContent>

            <TabsContent value="replies" className="mt-4">
              <Card>
                <CardContent className="pt-4 md:pt-6 space-y-4">
                  {/* Reply input */}
                  {!isResolved && (
                    <div className="space-y-3">
                      <Textarea
                        value={replyText}
                        onChange={e => setReplyText(e.target.value)}
                        placeholder="Scrivi una risposta..."
                        className="min-h-[80px] md:min-h-[100px]"
                      />
                      <div className="flex justify-end">
                        <Button 
                          onClick={handleSendReply}
                          disabled={!replyText.trim() || isSubmittingReply}
                          size={isMobile ? "sm" : "default"}
                        >
                          <Send className="h-4 w-4 mr-2" />
                          Invia
                        </Button>
                      </div>
                    </div>
                  )}
                  
                  <Separator />
                  
                  <div className="text-center py-8 text-muted-foreground">
                    <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">Nessuna risposta</p>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="billing_closure" className="mt-4 space-y-4">
              {/* Quote vs Actual (C) */}
              <TicketQuoteVsActual
                ticketId={ticket.id}
                laborHours={ticketData.labor_hours}
                travelKm={ticketData.travel_km}
                travelTimeMinutes={ticketData.travel_time_minutes}
              />
              {/* Costs Panel */}
              <TicketCostsPanel
                ticketId={ticket.id}
                interventionType={(ticketData.intervention_type as 'on_site' | 'laboratory' | 'remote') || 'on_site'}
                assignedTechnicianId={ticket.assigned_to || undefined}
                clientId={ticket.client_id || undefined}
                contractId={ticketData.contract_id}
                contractType={ticketData.contract_type}
                billable={ticketData.billable}
                initialData={{
                  labor_hours: ticketData.labor_hours,
                  travel_time_minutes: ticketData.travel_time_minutes,
                  travel_km: ticketData.travel_km,
                  vehicle_id: ticketData.vehicle_id,
                }}
                readOnly={isResolved}
              />
              {/* Detailed Intervention Costs */}
              <InterventionCostsEditor
                ticketId={ticket.id}
                contractId={ticketData.contract_id}
                readOnly={isResolved}
              />
              <TicketBillingPanel ticket={ticket} />
              <StructuredClosureForm
                ticketId={ticket.id}
                companyId={companyId}
                machineId={ticket.machine_id || undefined}
                onClose={() => {
                  toast.success('Ticket chiuso');
                  navigate('/ticket');
                }}
              />
            </TabsContent>

            <TabsContent value="device_configs" className="mt-4 space-y-4">
              {ticket.machine_id && (
                <MachineAdminCredentialsCard
                  machineId={ticket.machine_id}
                  serialNumber={(ticketData as any)?.machine?.serial_number ?? null}
                  ipAddress={(ticketData as any)?.machine?.ip_address ?? null}
                  brand={(ticketData as any)?.machine?.brand ?? null}
                  model={(ticketData as any)?.machine?.model ?? null}
                />
              )}
              <TicketDeviceConfigs
                ticketId={ticket.id}
                machineId={ticket.machine_id}
                readOnly={isResolved}
              />
            </TabsContent>
          </Tabs>
        </div>

        {/* Sidebar - Desktop Only (Mobile uses Sheet) */}
        {!isCompact && (
          <div className="space-y-4">
            <SidebarContent />
          </div>
        )}
      </div>

      {/* Edit Dialog */}
      <TicketFormDialog 
        open={editDialogOpen} 
        onOpenChange={handleEditDialogClose}
        ticket={ticket}
      />

      {/* OTP Signature Dialog for closed tickets */}
      <CloseTicketOTPDialog
        open={otpSignatureOpen}
        onOpenChange={setOtpSignatureOpen}
        ticketId={ticket.id}
        clientName={(ticket as any)?.client?.company_name || "Cliente"}
        clientId={(ticket as any)?.client_id}
        adminContactEmail={(ticket as any)?.client?.admin_contact_email}
        adminContactName={(ticket as any)?.client?.admin_contact_name}
        closeNotes=""
        onCloseNotesChange={() => {}}
        onConfirmClose={() => {
          setOtpSignatureOpen(false);
          toast.success('Firma OTP completata');
        }}
        isClosing={false}
      />

      {/* RT Close Ticket Wizard */}
      <RTCloseTicketWizard
        ticketId={ticket.id}
        companyId={companyId}
        machineId={ticket.machine_id || undefined}
        clientId={ticket.client_id || undefined}
        clientLocationId={(ticket as any).client_location_id || undefined}
        open={closeWizardOpen}
        onOpenChange={setCloseWizardOpen}
        onClose={() => {
          toast.success('Ticket chiuso');
          navigate('/ticket');
        }}
      />
    </div>
  );
}
