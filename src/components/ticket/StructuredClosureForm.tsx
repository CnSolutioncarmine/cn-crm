import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import {
  CheckCircle, FileCheck, AlertCircle, Loader2,
  Wrench, RefreshCcw, HelpCircle, User, Calendar,
  TrendingUp, Euro, Shield, Mail, Clock, ShieldCheck, Package
} from "lucide-react";
import { useTicketClosure, useCreateTicketClosure, TicketClosure } from "@/hooks/useTicketContext";
import { useTicketMaterials, useTicketLabor } from "@/hooks/useTicketContext";
import { useCloseTicketOTP } from "@/hooks/useCloseTicketOTP";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";

interface StructuredClosureFormProps {
  ticketId: string;
  companyId: string;
  machineId?: string;
  onClose?: () => void;
}

const resolutionTypes = [
  { value: 'fixed', label: 'Riparato', icon: Wrench, color: 'text-green-600' },
  { value: 'replaced_part', label: 'Sostituita parte', icon: RefreshCcw, color: 'text-blue-600' },
  { value: 'replaced_machine', label: 'Sostituita macchina', icon: RefreshCcw, color: 'text-purple-600' },
  { value: 'installation', label: 'Installazione', icon: Package, color: 'text-teal-600' },
  { value: 'not_reproducible', label: 'Non riproducibile', icon: HelpCircle, color: 'text-yellow-600' },
  { value: 'user_error', label: 'Errore utente', icon: User, color: 'text-orange-600' },
  { value: 'deferred', label: 'Rimandato', icon: Calendar, color: 'text-gray-600' },
  { value: 'external', label: 'Intervento esterno', icon: AlertCircle, color: 'text-red-600' }
];

export function StructuredClosureForm({ 
  ticketId, 
  companyId, 
  machineId,
  onClose 
}: StructuredClosureFormProps) {
  const { data: existingClosure, isLoading: isLoadingClosure } = useTicketClosure(ticketId);
  const { data: materials = [] } = useTicketMaterials(ticketId);
  const { data: laborEntries = [] } = useTicketLabor(ticketId);
  const createClosure = useCreateTicketClosure();
  const closeOtp = useCloseTicketOTP();
  const [otpValue, setOtpValue] = useState("");
  const [ticketBillable, setTicketBillable] = useState(false);
  const [ticketInfo, setTicketInfo] = useState<any>(null);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);
  const [adminName, setAdminName] = useState<string | null>(null);
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [newAdminName, setNewAdminName] = useState("");
  const [sessionNotes, setSessionNotes] = useState<string[]>([]);
  const [otpCountdown, setOtpCountdown] = useState(0);

  // Fetch ticket info including tech closure data
  useEffect(() => {
    const fetchTicketInfo = async () => {
      const { data: ticket } = await supabase
        .from("tickets")
        .select("billable, client_id, status, closed_at, labor_hours, intervention_type, payment_method, contract_id, is_forfait, forfait_amount, close_otp_verified_at, notes, intervention_notes, suggested_cause, suggested_solution, subject")
        .eq("id", ticketId)
        .single();
      
      if (ticket) {
        setTicketInfo(ticket);
        setTicketBillable(ticket.billable || false);
        if (ticket.client_id) {
          const { data: client } = await supabase
            .from("clients")
            .select("admin_contact_email, admin_contact_name")
            .eq("id", ticket.client_id)
            .single();
          setAdminEmail(client?.admin_contact_email || null);
          setAdminName(client?.admin_contact_name || null);
        }
      }
    };
    fetchTicketInfo();
  }, [ticketId]);

  // OTP countdown
  useEffect(() => {
    if (!closeOtp.otpExpiresAt) { setOtpCountdown(0); return; }
    const tick = () => {
      const remaining = Math.max(0, Math.floor((closeOtp.otpExpiresAt!.getTime() - Date.now()) / 1000));
      setOtpCountdown(remaining);
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [closeOtp.otpExpiresAt]);

  const [formData, setFormData] = useState<Partial<TicketClosure>>({
    resolution_type: 'fixed',
    root_cause: '',
    solution_applied: '',
    preventive_action: '',
    customer_trained: false,
    follow_up_required: false,
    follow_up_date: null,
    satisfaction_confirmed: null,
    bw_counter_before: null,
    bw_counter_after: null,
    color_counter_before: null,
    color_counter_after: null,
    contract_impact: ''
  });

  // Calculate costs
  const totalMaterialsCost = materials.reduce((sum, m) => sum + (m.total_cost || 0), 0);
  const totalLaborCost = laborEntries.reduce((sum, l) => sum + (l.total_cost || 0), 0);
  const travelCost = laborEntries
    .filter(l => l.labor_type === 'travel')
    .reduce((sum, l) => sum + (l.total_cost || 0), 0);
  const totalCost = totalMaterialsCost + totalLaborCost;

  useEffect(() => {
    if (existingClosure) {
      setFormData(existingClosure);
    }
  }, [existingClosure]);

  // Pre-populate from tech intervention sessions (includes in_progress)
  const fetchSessions = async () => {
    const { data: sessions } = await supabase
      .from("intervention_sessions")
      .select("started_at, ended_at, notes, actual_distance_km, travel_duration_minutes, status")
      .eq("ticket_id", ticketId)
      .in("status", ["completed", "in_progress"])
      .order("started_at", { ascending: false });
    
    if (sessions?.length) {
      const notesArr = sessions.map(s => s.notes).filter(Boolean) as string[];
      setSessionNotes(notesArr);
      const techNotes = notesArr.join("\n");
      if (techNotes && !existingClosure) {
        setFormData(prev => ({
          ...prev,
          solution_applied: prev.solution_applied || techNotes,
        }));
      }
    } else {
      setSessionNotes([]);
    }
  };

  useEffect(() => {
    if (!ticketInfo) return;
    fetchSessions();
  }, [ticketInfo, existingClosure, ticketId]);

  // Polling every 10s to keep notes in sync with technician
  useEffect(() => {
    if (!ticketInfo || existingClosure) return;
    const interval = setInterval(fetchSessions, 10000);
    return () => clearInterval(interval);
  }, [ticketInfo, existingClosure, ticketId]);

  const handleSubmit = async () => {
    if (!formData.resolution_type) {
      toast.error("Seleziona il tipo di risoluzione");
      return;
    }

    try {
      await createClosure.mutateAsync({
        ticket_id: ticketId,
        company_id: companyId,
        resolution_type: formData.resolution_type as TicketClosure['resolution_type'],
        root_cause: formData.root_cause || null,
        solution_applied: formData.solution_applied || null,
        preventive_action: formData.preventive_action || null,
        customer_trained: formData.customer_trained || false,
        follow_up_required: formData.follow_up_required || false,
        follow_up_date: formData.follow_up_date || null,
        satisfaction_confirmed: formData.satisfaction_confirmed,
        bw_counter_before: formData.bw_counter_before,
        bw_counter_after: formData.bw_counter_after,
        color_counter_before: formData.color_counter_before,
        color_counter_after: formData.color_counter_after,
        total_labor_cost: totalLaborCost,
        total_materials_cost: totalMaterialsCost,
        total_travel_cost: travelCost,
        total_cost: totalCost,
        contract_impact: formData.contract_impact || null
      });
      toast.success("Chiusura registrata con successo");
      onClose?.();
    } catch (error) {
      toast.error("Errore nella chiusura del ticket");
    }
  };

  if (isLoadingClosure) {
    return (
      <Card>
        <CardContent className="py-8">
          <div className="flex items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        </CardContent>
      </Card>
    );
  }

  // Check if ticket was already closed by technician
  const isClosedByTech = ticketInfo && (ticketInfo.status === 'chiuso' || ticketInfo.status === 'risolto') && ticketInfo.closed_at;
  const otpAlreadyVerified = ticketInfo?.close_otp_verified_at;

  // Show read-only summary if already closed by technician OR existing closure record
  if (existingClosure || isClosedByTech) {
    const resType = existingClosure 
      ? resolutionTypes.find(r => r.value === existingClosure.resolution_type)
      : null;
    const Icon = resType?.icon || CheckCircle;

    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2 text-green-600">
            <FileCheck className="h-5 w-5" />
            Ticket Chiuso
            {isClosedByTech && !existingClosure && (
              <Badge variant="secondary" className="text-xs ml-2">Chiuso dal tecnico</Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {existingClosure && resType && (
            <div className="flex items-center gap-2">
              <Icon className={`h-5 w-5 ${resType?.color}`} />
              <span className="font-medium">{resType?.label}</span>
            </div>
          )}

          {/* Show tech data */}
          {ticketInfo && (
            <div className="space-y-2 text-sm">
              {ticketInfo.labor_hours != null && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Ore lavoro:</span>
                  <span>{ticketInfo.labor_hours}h</span>
                </div>
              )}
              {ticketInfo.intervention_type && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tipo intervento:</span>
                  <span>{ticketInfo.intervention_type === 'on_site' ? 'On-site' : 'Da Remoto'}</span>
                </div>
              )}
              {ticketInfo.payment_method && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Metodo pagamento:</span>
                  <span className="capitalize">{ticketInfo.payment_method}</span>
                </div>
              )}
              {ticketInfo.is_forfait && ticketInfo.forfait_amount && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Forfait:</span>
                  <span>€{ticketInfo.forfait_amount.toFixed(2)}</span>
                </div>
              )}
              {otpAlreadyVerified && (
                <div className="flex items-center gap-1.5 text-green-600">
                  <Shield className="h-3.5 w-3.5" />
                  <span className="text-xs">OTP verificato il {format(new Date(otpAlreadyVerified), 'dd/MM/yyyy HH:mm')}</span>
                </div>
              )}
            </div>
          )}

          {existingClosure?.root_cause && (
            <div>
              <p className="text-sm text-muted-foreground">Causa radice</p>
              <p className="text-sm">{existingClosure.root_cause}</p>
            </div>
          )}

          {existingClosure?.solution_applied && (
            <div>
              <p className="text-sm text-muted-foreground">Soluzione applicata</p>
              <p className="text-sm">{existingClosure.solution_applied}</p>
            </div>
          )}

          {ticketInfo?.closed_at && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Clock className="h-3.5 w-3.5" />
              Chiuso il {format(new Date(ticketInfo.closed_at), 'dd/MM/yyyy HH:mm')}
            </div>
          )}

          <Separator />

          <div className="grid grid-cols-2 gap-4 text-sm">
            {existingClosure?.total_cost != null && (
              <div className="flex items-center gap-2">
                <Euro className="h-4 w-4 text-muted-foreground" />
                <span>Costo totale: <strong>€{existingClosure.total_cost?.toFixed(2)}</strong></span>
              </div>
            )}
            {existingClosure?.customer_trained && (
              <Badge variant="outline">Cliente formato</Badge>
            )}
            {existingClosure?.follow_up_required && (
              <Badge variant="secondary">Follow-up richiesto</Badge>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <FileCheck className="h-5 w-5" />
          Chiusura Strutturata
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Auto-fill banner */}
        {ticketInfo?.close_otp_verified_at && (
          <div className="p-3 rounded-lg text-sm flex items-center gap-2 bg-green-50 border border-green-200 text-green-700 dark:bg-green-950/30 dark:border-green-800 dark:text-green-400">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            Intervento completato dal tecnico. I dati sotto sono pre-compilati dalle sessioni di intervento.
          </div>
        )}

        {/* Tech Notes Section - always visible */}
        <div className="p-4 rounded-lg border border-border bg-muted/50 space-y-3">
          <h4 className="text-sm font-semibold flex items-center gap-2 text-foreground">
            <Wrench className="h-4 w-4" />
            Riepilogo Ticket & Note Tecnico
          </h4>
          {/* Ticket description */}
          {ticketInfo?.subject && (
            <div>
              <p className="text-xs text-muted-foreground mb-0.5">Oggetto ticket</p>
              <p className="text-sm whitespace-pre-wrap">{ticketInfo.subject}</p>
            </div>
          )}
          {ticketInfo?.intervention_notes && (
            <div>
              <p className="text-xs text-muted-foreground mb-0.5">Note intervento</p>
              <p className="text-sm whitespace-pre-wrap">{ticketInfo.intervention_notes}</p>
            </div>
          )}
          {ticketInfo?.suggested_solution && (
            <div>
              <p className="text-xs text-muted-foreground mb-0.5">Soluzione suggerita</p>
              <p className="text-sm whitespace-pre-wrap">{ticketInfo.suggested_solution}</p>
            </div>
          )}
          {ticketInfo?.suggested_cause && (
            <div>
              <p className="text-xs text-muted-foreground mb-0.5">Causa suggerita</p>
              <p className="text-sm whitespace-pre-wrap">{ticketInfo.suggested_cause}</p>
            </div>
          )}
          {ticketInfo?.notes && (
            <div>
              <p className="text-xs text-muted-foreground mb-0.5">Note ticket</p>
              <p className="text-sm whitespace-pre-wrap">{ticketInfo.notes}</p>
            </div>
          )}
          {sessionNotes.length > 0 && (
            <div>
              <p className="text-xs text-muted-foreground mb-0.5">Note sessioni ({sessionNotes.length})</p>
              {sessionNotes.map((note, i) => (
                <p key={i} className="text-sm whitespace-pre-wrap">{note}</p>
              ))}
            </div>
          )}
          {/* Fallback when no notes at all */}
          {!ticketInfo?.subject && !ticketInfo?.intervention_notes && !ticketInfo?.suggested_solution && !ticketInfo?.suggested_cause && !ticketInfo?.notes && sessionNotes.length === 0 && (
            <p className="text-sm text-muted-foreground italic">Nessuna nota tecnico disponibile per questo ticket.</p>
          )}
        </div>

        {/* Resolution Type */}
        <div className="space-y-2">
          <Label>Tipo di Risoluzione *</Label>
          <Select
            value={formData.resolution_type}
            onValueChange={(value) => setFormData({ ...formData, resolution_type: value as any })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {resolutionTypes.map(type => {
                const Icon = type.icon;
                return (
                  <SelectItem key={type.value} value={type.value}>
                    <div className="flex items-center gap-2">
                      <Icon className={`h-4 w-4 ${type.color}`} />
                      {type.label}
                    </div>
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        </div>

        {/* Root Cause */}
        {formData.resolution_type !== 'installation' && (
          <div className="space-y-2">
            <Label>Causa Radice</Label>
            <Textarea
              value={formData.root_cause || ''}
              onChange={(e) => setFormData({ ...formData, root_cause: e.target.value })}
              placeholder="Descrivere la causa del problema..."
              rows={2}
            />
          </div>
        )}

        {/* Solution Applied */}
        <div className="space-y-2">
          <Label>Soluzione Applicata *</Label>
          <Textarea
            value={formData.solution_applied || ''}
            onChange={(e) => setFormData({ ...formData, solution_applied: e.target.value })}
            placeholder="Descrivere la soluzione applicata..."
            rows={3}
          />
        </div>

        {/* Preventive Action */}
        <div className="space-y-2">
          <Label>Azione Preventiva</Label>
          <Textarea
            value={formData.preventive_action || ''}
            onChange={(e) => setFormData({ ...formData, preventive_action: e.target.value })}
            placeholder="Suggerimenti per prevenire il problema in futuro..."
            rows={2}
          />
        </div>

        <Separator />

        {/* Counters */}
        <div className="space-y-3">
          <Label className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            Letture Contatori
          </Label>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-sm text-muted-foreground">BN Prima</Label>
              <Input
                type="number"
                value={formData.bw_counter_before || ''}
                onChange={(e) => setFormData({ ...formData, bw_counter_before: parseInt(e.target.value) || null })}
              />
            </div>
            <div className="space-y-2">
              <Label className="text-sm text-muted-foreground">BN Dopo</Label>
              <Input
                type="number"
                value={formData.bw_counter_after || ''}
                onChange={(e) => setFormData({ ...formData, bw_counter_after: parseInt(e.target.value) || null })}
              />
            </div>
            <div className="space-y-2">
              <Label className="text-sm text-muted-foreground">Colore Prima</Label>
              <Input
                type="number"
                value={formData.color_counter_before || ''}
                onChange={(e) => setFormData({ ...formData, color_counter_before: parseInt(e.target.value) || null })}
              />
            </div>
            <div className="space-y-2">
              <Label className="text-sm text-muted-foreground">Colore Dopo</Label>
              <Input
                type="number"
                value={formData.color_counter_after || ''}
                onChange={(e) => setFormData({ ...formData, color_counter_after: parseInt(e.target.value) || null })}
              />
            </div>
          </div>
        </div>

        <Separator />

        {/* Options */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <Label>Cliente formato sull'utilizzo</Label>
            <Switch
              checked={formData.customer_trained || false}
              onCheckedChange={(checked) => setFormData({ ...formData, customer_trained: checked })}
            />
          </div>

          <div className="flex items-center justify-between">
            <Label>Richiede follow-up</Label>
            <Switch
              checked={formData.follow_up_required || false}
              onCheckedChange={(checked) => setFormData({ ...formData, follow_up_required: checked })}
            />
          </div>

          {formData.follow_up_required && (
            <div className="space-y-2">
              <Label>Data follow-up</Label>
              <Input
                type="date"
                value={formData.follow_up_date || ''}
                onChange={(e) => setFormData({ ...formData, follow_up_date: e.target.value })}
              />
            </div>
          )}

          <div className="flex items-center justify-between">
            <Label>Cliente soddisfatto</Label>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant={formData.satisfaction_confirmed === true ? 'default' : 'outline'}
                onClick={() => setFormData({ ...formData, satisfaction_confirmed: true })}
              >
                Sì
              </Button>
              <Button
                type="button"
                size="sm"
                variant={formData.satisfaction_confirmed === false ? 'destructive' : 'outline'}
                onClick={() => setFormData({ ...formData, satisfaction_confirmed: false })}
              >
                No
              </Button>
            </div>
          </div>
        </div>

        <Separator />

        {/* Cost Summary */}
        <div className="p-4 bg-muted/50 rounded-lg space-y-2">
          <h4 className="font-medium flex items-center gap-2">
            <Euro className="h-4 w-4" />
            Riepilogo Costi
          </h4>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div>Manodopera:</div>
            <div className="text-right">€{totalLaborCost.toFixed(2)}</div>
            <div>Materiali:</div>
            <div className="text-right">€{totalMaterialsCost.toFixed(2)}</div>
            <div>Trasferta:</div>
            <div className="text-right">€{travelCost.toFixed(2)}</div>
            <Separator className="col-span-2 my-1" />
            <div className="font-medium">Totale:</div>
            <div className="text-right font-medium">€{totalCost.toFixed(2)}</div>
          </div>
        </div>

        {/* Contract Impact */}
        <div className="space-y-2">
          <Label>Note impatto contratto</Label>
          <Textarea
            value={formData.contract_impact || ''}
            onChange={(e) => setFormData({ ...formData, contract_impact: e.target.value })}
            placeholder="Eventuali note sull'impatto economico del contratto..."
            rows={2}
          />
        </div>

        {/* OTP Section for Billable Tickets */}
        {ticketBillable && (
          <>
            {otpAlreadyVerified ? (
              <div className="flex items-center gap-2 p-4 bg-green-50 dark:bg-green-950/30 rounded-lg border border-green-200 dark:border-green-900">
                <Shield className="h-5 w-5 text-green-600 dark:text-green-400" />
                <div>
                  <p className="font-medium text-green-700 dark:text-green-300 text-sm">OTP già verificato dal tecnico</p>
                  <p className="text-xs text-green-600 dark:text-green-400">
                    Verificato il {format(new Date(otpAlreadyVerified), 'dd/MM/yyyy HH:mm')}
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-3 border-2 border-primary/20 rounded-lg p-4">
                <div className="flex items-center gap-2">
                  <Shield className="h-5 w-5 text-primary" />
                  <h4 className="font-medium">OTP Chiusura Obbligatorio</h4>
                  <Badge variant="secondary" className="text-xs"><Euro className="h-3 w-3 mr-1" />A pagamento</Badge>
                </div>
                <p className="text-xs text-muted-foreground">Per chiudere un ticket a pagamento è necessario il codice OTP dall'amministratore del cliente.</p>

                {adminEmail ? (
                  <div className="text-sm text-muted-foreground">
                    <span>OTP a: <strong>{adminName || "Amministratore"}</strong> ({adminEmail.replace(/(.{2})(.*)(@.*)/, '$1***$3')})</span>
                  </div>
                ) : !closeOtp.otpExpiresAt ? (
                  <div className="space-y-2">
                    <p className="text-xs text-amber-600">Nessun contatto amministrativo. Inserisci email:</p>
                    <Input placeholder="Nome admin" value={newAdminName} onChange={e => setNewAdminName(e.target.value)} className="h-8" />
                    <Input type="email" placeholder="email@azienda.it" value={newAdminEmail} onChange={e => setNewAdminEmail(e.target.value)} className="h-8" />
                  </div>
                ) : null}

                {!closeOtp.otpExpiresAt && !closeOtp.otpVerified && (
                  <Button size="sm" onClick={() => {
                    if (adminEmail) closeOtp.sendOTP.mutate({ ticketId });
                    else if (newAdminEmail.includes("@")) closeOtp.sendOTP.mutate({ ticketId, adminEmail: newAdminEmail, adminName: newAdminName });
                  }} disabled={closeOtp.sendOTP.isPending || (!adminEmail && !newAdminEmail.includes("@"))}>
                    {closeOtp.sendOTP.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Mail className="h-4 w-4 mr-1" />}
                    Invia OTP
                  </Button>
                )}

                {closeOtp.otpExpiresAt && !closeOtp.otpVerified && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-sm">Codice OTP</Label>
                      {otpCountdown > 0 && <span className="text-xs text-muted-foreground flex items-center gap-1"><Clock className="h-3 w-3" />{Math.floor(otpCountdown/60)}:{(otpCountdown%60).toString().padStart(2,'0')}</span>}
                    </div>
                    <div className="flex justify-center">
                      <InputOTP maxLength={6} value={otpValue} onChange={setOtpValue}>
                        <InputOTPGroup>
                          <InputOTPSlot index={0} /><InputOTPSlot index={1} /><InputOTPSlot index={2} />
                          <InputOTPSlot index={3} /><InputOTPSlot index={4} /><InputOTPSlot index={5} />
                        </InputOTPGroup>
                      </InputOTP>
                    </div>
                    <Button size="sm" onClick={() => closeOtp.verifyOTP.mutate({ ticketId, otpCode: otpValue })} disabled={otpValue.length !== 6 || closeOtp.verifyOTP.isPending}>
                      {closeOtp.verifyOTP.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Shield className="h-4 w-4 mr-1" />}
                      Verifica
                    </Button>
                  </div>
                )}

                {closeOtp.otpVerified && (
                  <div className="flex items-center gap-2 text-green-600 text-sm"><CheckCircle className="h-4 w-4" /> OTP verificato</div>
                )}
              </div>
            )}
          </>
        )}

        {/* Submit */}
        <div className="flex justify-end gap-2 pt-4">
          <Button
            onClick={handleSubmit}
            disabled={createClosure.isPending || (ticketBillable && !closeOtp.otpVerified && !otpAlreadyVerified)}
            className="w-full sm:w-auto"
          >
            {createClosure.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            <CheckCircle className="h-4 w-4 mr-2" />
            Chiudi Ticket
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
