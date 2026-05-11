import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Calendar } from '@/components/ui/calendar';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { 
  CalendarIcon, 
  Clock, 
  Printer, 
  AlertCircle, 
  CheckCircle2,
  Loader2,
  Plus
} from 'lucide-react';
import { format, addDays, isBefore, isWeekend, startOfDay } from 'date-fns';
import { it } from 'date-fns/locale';
import { cn } from '@/lib/utils';

interface Machine {
  id: string;
  brand: string;
  model: string;
  serial_number: string;
}

interface Appointment {
  id: string;
  appointment_date: string;
  time_slot: string;
  problem_type: string;
  problem_description: string;
  urgency: string;
  status: string;
  machine_id: string;
  machines?: { brand: string; model: string };
  created_at: string;
}

interface CustomerAppointmentBookingProps {
  clientId: string;
  customerUserId: string;
  companyId?: string;
  machines: Machine[];
}

const PROBLEM_TYPES = [
  { value: 'guasto', label: 'Guasto/Malfunzionamento' },
  { value: 'manutenzione', label: 'Manutenzione Programmata' },
  { value: 'installazione', label: 'Installazione/Configurazione' },
  { value: 'formazione', label: 'Formazione Utilizzo' },
  { value: 'altro', label: 'Altro' },
];

const TIME_SLOTS = [
  { value: 'morning', label: 'Mattina (9:00-12:00)' },
  { value: 'afternoon', label: 'Pomeriggio (14:00-18:00)' },
];

export function CustomerAppointmentBooking({ 
  clientId, 
  customerUserId,
  companyId,
  machines 
}: CustomerAppointmentBookingProps) {
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingAppointments, setLoadingAppointments] = useState(true);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  
  // Form state
  const [selectedMachine, setSelectedMachine] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [timeSlot, setTimeSlot] = useState<string>('morning');
  const [problemType, setProblemType] = useState<string>('');
  const [problemDescription, setProblemDescription] = useState('');
  const [urgency, setUrgency] = useState<string>('normal');

  // Load existing appointments
  useEffect(() => {
    loadAppointments();
  }, [clientId]);

  const loadAppointments = async () => {
    try {
      const { data, error } = await (supabase as any)
        .from('customer_appointments')
        .select('*, machines(brand, model)')
        .eq('client_id', clientId)
        .order('appointment_date', { ascending: true });

      if (error) throw error;
      setAppointments((data as unknown as Appointment[]) || []);
    } catch (error) {
      console.error('Error loading appointments:', error);
    } finally {
      setLoadingAppointments(false);
    }
  };

  const handleSubmit = async () => {
    if (!selectedMachine || !selectedDate || !problemType) {
      toast.error('Compila tutti i campi obbligatori');
      return;
    }

    setLoading(true);
    try {
      // Get company_id from machines if not provided
      let finalCompanyId = companyId;
      if (!finalCompanyId) {
        const { data: machineData } = await supabase
          .from('machines')
          .select('company_id')
          .eq('id', selectedMachine)
          .single();
        finalCompanyId = machineData?.company_id;
      }

      // Create appointment - using type assertion for new table
      const appointmentData = {
        client_id: clientId,
        customer_user_id: customerUserId,
        machine_id: selectedMachine,
        company_id: finalCompanyId,
        appointment_date: format(selectedDate, 'yyyy-MM-dd'),
        time_slot: timeSlot,
        problem_type: problemType,
        problem_description: problemDescription,
        urgency,
        estimated_duration_hours: urgency === 'urgent' ? 2 : 1,
      };

      const { data: appointment, error: appointmentError } = await (supabase as any)
        .from('customer_appointments')
        .insert(appointmentData)
        .select()
        .single();

      if (appointmentError) throw appointmentError;

      // Create associated ticket - generate ticket number
      const ticketNumber = `TKT-${Date.now().toString(36).toUpperCase()}`;
      
      const { data: ticket, error: ticketError } = await supabase
        .from('tickets')
        .insert([{
          ticket_number: ticketNumber,
          client_id: clientId,
          machine_id: selectedMachine,
          company_id: finalCompanyId,
          subject: `Appuntamento: ${PROBLEM_TYPES.find(p => p.value === problemType)?.label}`,
          description: `${problemDescription}\n\nData richiesta: ${format(selectedDate, 'dd/MM/yyyy', { locale: it })}\nFascia oraria: ${TIME_SLOTS.find(t => t.value === timeSlot)?.label}`,
          priority: urgency === 'urgent' ? 'alta' : urgency === 'high' ? 'normale' : 'bassa',
          ticket_type: 'manutenzione',
          status: 'aperto',
        }])
        .select()
        .single();

      if (ticketError) {
        console.error('Error creating ticket:', ticketError);
      } else if (ticket && appointment) {
        // Link ticket to appointment
        await (supabase as any)
          .from('customer_appointments')
          .update({ ticket_id: ticket.id })
          .eq('id', appointment.id);
      }

      toast.success('Appuntamento richiesto con successo!');
      setShowForm(false);
      resetForm();
      loadAppointments();
    } catch (error) {
      console.error('Error creating appointment:', error);
      toast.error('Errore nella richiesta appuntamento');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setSelectedMachine('');
    setSelectedDate(undefined);
    setTimeSlot('morning');
    setProblemType('');
    setProblemDescription('');
    setUrgency('normal');
  };

  const cancelAppointment = async (appointmentId: string) => {
    try {
      const { error } = await (supabase as any)
        .from('customer_appointments')
        .update({ 
          status: 'cancelled',
          cancelled_at: new Date().toISOString(),
          cancellation_reason: 'Annullato dal cliente'
        })
        .eq('id', appointmentId);

      if (error) throw error;
      toast.success('Appuntamento annullato');
      loadAppointments();
    } catch (error) {
      console.error('Error cancelling appointment:', error);
      toast.error('Errore nell\'annullamento');
    }
  };

  const getStatusBadge = (status: string) => {
    const config: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
      pending: { label: 'In attesa', variant: 'secondary' },
      confirmed: { label: 'Confermato', variant: 'default' },
      assigned: { label: 'Tecnico assegnato', variant: 'default' },
      completed: { label: 'Completato', variant: 'outline' },
      cancelled: { label: 'Annullato', variant: 'destructive' },
    };
    const c = config[status] || { label: status, variant: 'outline' as const };
    return <Badge variant={c.variant}>{c.label}</Badge>;
  };

  const disabledDays = (date: Date) => {
    const today = startOfDay(new Date());
    const minDate = addDays(today, 1); // Minimum 1 day advance
    return isBefore(date, minDate) || isWeekend(date);
  };

  // Upcoming appointments
  const upcomingAppointments = appointments.filter(
    a => a.status !== 'cancelled' && a.status !== 'completed'
  );

  // Past/completed appointments
  const pastAppointments = appointments.filter(
    a => a.status === 'cancelled' || a.status === 'completed'
  );

  if (loadingAppointments) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header with New Appointment button */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-sm sm:text-base">Prenota Intervento</h3>
          <p className="text-xs text-muted-foreground">
            Richiedi un appuntamento per assistenza tecnica
          </p>
        </div>
        <Button size="sm" onClick={() => setShowForm(true)} className="gap-1.5">
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Nuovo</span>
        </Button>
      </div>

      {/* Booking Form */}
      {showForm && (
        <Card className="border-primary/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <CalendarIcon className="h-4 w-4 text-primary" />
              Nuovo Appuntamento
            </CardTitle>
            <CardDescription className="text-xs">
              Compila i dettagli per richiedere un intervento
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Machine Selection */}
            <div className="space-y-2">
              <Label className="text-xs">Macchina *</Label>
              <Select value={selectedMachine} onValueChange={setSelectedMachine}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleziona macchina" />
                </SelectTrigger>
                <SelectContent>
                  {machines.map(m => (
                    <SelectItem key={m.id} value={m.id}>
                      <div className="flex items-center gap-2">
                        <Printer className="h-3.5 w-3.5" />
                        <span>{m.brand} {m.model}</span>
                        <span className="text-muted-foreground text-xs">({m.serial_number})</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Problem Type */}
            <div className="space-y-2">
              <Label className="text-xs">Tipo Problema *</Label>
              <Select value={problemType} onValueChange={setProblemType}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleziona tipo problema" />
                </SelectTrigger>
                <SelectContent>
                  {PROBLEM_TYPES.map(p => (
                    <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Urgency */}
            <div className="space-y-2">
              <Label className="text-xs">Urgenza</Label>
              <RadioGroup value={urgency} onValueChange={setUrgency} className="flex gap-4">
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="normal" id="normal" />
                  <Label htmlFor="normal" className="text-xs font-normal cursor-pointer">Normale</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="high" id="high" />
                  <Label htmlFor="high" className="text-xs font-normal cursor-pointer">Alta</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="urgent" id="urgent" />
                  <Label htmlFor="urgent" className="text-xs font-normal cursor-pointer text-destructive">Urgente</Label>
                </div>
              </RadioGroup>
            </div>

            {/* Date Selection */}
            <div className="space-y-2">
              <Label className="text-xs">Data Preferita *</Label>
              <div className="border rounded-lg p-2 flex justify-center">
                <Calendar
                  mode="single"
                  selected={selectedDate}
                  onSelect={setSelectedDate}
                  disabled={disabledDays}
                  locale={it}
                  className="rounded-md"
                />
              </div>
              {selectedDate && (
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <CalendarIcon className="h-3 w-3" />
                  {format(selectedDate, "EEEE d MMMM yyyy", { locale: it })}
                </p>
              )}
            </div>

            {/* Time Slot */}
            <div className="space-y-2">
              <Label className="text-xs">Fascia Oraria *</Label>
              <RadioGroup value={timeSlot} onValueChange={setTimeSlot} className="grid grid-cols-2 gap-2">
                {TIME_SLOTS.map(slot => (
                  <div key={slot.value} className="flex items-center space-x-2">
                    <RadioGroupItem value={slot.value} id={slot.value} />
                    <Label htmlFor={slot.value} className="text-xs font-normal cursor-pointer flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {slot.label}
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label className="text-xs">Descrizione Problema</Label>
              <Textarea
                value={problemDescription}
                onChange={(e) => setProblemDescription(e.target.value)}
                placeholder="Descrivi brevemente il problema..."
                rows={3}
                className="text-sm"
              />
            </div>

            {/* Actions */}
            <div className="flex gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => { setShowForm(false); resetForm(); }}
                className="flex-1"
              >
                Annulla
              </Button>
              <Button
                size="sm"
                onClick={handleSubmit}
                disabled={loading || !selectedMachine || !selectedDate || !problemType}
                className="flex-1"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Richiedi Appuntamento'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Upcoming Appointments */}
      {upcomingAppointments.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" />
              Appuntamenti in Programma
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {upcomingAppointments.map(apt => (
              <div 
                key={apt.id} 
                className={cn(
                  "p-3 rounded-lg border space-y-2",
                  apt.status === 'confirmed' && "border-primary/30 bg-primary/5"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium text-sm truncate">
                      {PROBLEM_TYPES.find(p => p.value === apt.problem_type)?.label}
                    </p>
                    {apt.machines && (
                      <p className="text-xs text-muted-foreground">
                        {apt.machines.brand} {apt.machines.model}
                      </p>
                    )}
                  </div>
                  {getStatusBadge(apt.status)}
                </div>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <CalendarIcon className="h-3 w-3" />
                    {format(new Date(apt.appointment_date), 'dd/MM/yyyy')}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {TIME_SLOTS.find(t => t.value === apt.time_slot)?.label}
                  </span>
                </div>
                {apt.status === 'pending' && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive text-xs h-7"
                    onClick={() => cancelAppointment(apt.id)}
                  >
                    Annulla appuntamento
                  </Button>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Past Appointments */}
      {pastAppointments.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs flex items-center gap-2 text-muted-foreground">
              <CheckCircle2 className="h-4 w-4" />
              Storico Appuntamenti
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {pastAppointments.slice(0, 5).map(apt => (
              <div key={apt.id} className="p-2 rounded-lg bg-muted/50 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-medium truncate">
                    {PROBLEM_TYPES.find(p => p.value === apt.problem_type)?.label}
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    {format(new Date(apt.appointment_date), 'dd/MM/yyyy')}
                  </p>
                </div>
                {getStatusBadge(apt.status)}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Empty State */}
      {!showForm && appointments.length === 0 && (
        <Card className="border-dashed">
          <CardContent className="py-8 text-center">
            <CalendarIcon className="h-10 w-10 mx-auto text-muted-foreground/50 mb-3" />
            <p className="text-sm font-medium">Nessun appuntamento</p>
            <p className="text-xs text-muted-foreground mb-4">
              Prenota un intervento tecnico per le tue macchine
            </p>
            <Button size="sm" onClick={() => setShowForm(true)}>
              <Plus className="h-4 w-4 mr-1.5" />
              Prenota Intervento
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
