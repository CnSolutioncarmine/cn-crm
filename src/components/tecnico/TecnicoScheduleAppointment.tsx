import { useState, useEffect } from "react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { Calendar, Clock, MapPin, Phone, Loader2, Check } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { useScheduleTicket } from "@/hooks/useDayPlanning";
import { useTechnicianTicket, TechnicianTicket } from "@/hooks/useTechnicianTickets";
import { useToast } from "@/hooks/use-toast";

interface TecnicoScheduleAppointmentProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ticketId?: string;
  ticket?: TechnicianTicket;
  onSuccess?: () => void;
}

const DURATION_OPTIONS = [
  { value: 30, label: "30 min" },
  { value: 60, label: "1h" },
  { value: 90, label: "1h 30min" },
  { value: 120, label: "2h" },
  { value: 180, label: "3h" },
];

export function TecnicoScheduleAppointment({
  open,
  onOpenChange,
  ticketId,
  ticket: passedTicket,
  onSuccess,
}: TecnicoScheduleAppointmentProps) {
  const [interventionType, setInterventionType] = useState<"on_site" | "hotline">("on_site");
  const [scheduledDate, setScheduledDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [scheduledTime, setScheduledTime] = useState("09:00");
  const [estimatedDuration, setEstimatedDuration] = useState(60);
  const [customDuration, setCustomDuration] = useState("");
  const [appointmentConfirmed, setAppointmentConfirmed] = useState(false);
  const [appointmentNotes, setAppointmentNotes] = useState("");

  const resolvedTicketId = ticketId || passedTicket?.id;
  const { data: fetchedTicket, isLoading: loadingTicket } = useTechnicianTicket(passedTicket ? undefined : resolvedTicketId);
  const ticket = passedTicket || fetchedTicket;
  
  const scheduleTicket = useScheduleTicket();
  const { toast } = useToast();

  // Set initial values from existing ticket data
  useEffect(() => {
    if (ticket) {
      // Set intervention type from ticket
      if (ticket.ticket_type) {
        const isOnSite = ticket.ticket_type === "riparazione" || ticket.ticket_type === "installazione";
        setInterventionType(isOnSite ? "on_site" : "hotline");
      }
      // Pre-fill existing scheduling data
      if (ticket.scheduled_date) {
        setScheduledDate(ticket.scheduled_date);
      }
      if (ticket.scheduled_time) {
        setScheduledTime(ticket.scheduled_time.slice(0, 5));
      }
      if (ticket.estimated_duration_minutes) {
        const presetDuration = DURATION_OPTIONS.find(o => o.value === ticket.estimated_duration_minutes);
        if (presetDuration) {
          setEstimatedDuration(ticket.estimated_duration_minutes);
        } else {
          setCustomDuration(String(ticket.estimated_duration_minutes));
        }
      }
      if (ticket.appointment_confirmed) {
        setAppointmentConfirmed(ticket.appointment_confirmed);
      }
      if (ticket.appointment_notes) {
        setAppointmentNotes(ticket.appointment_notes);
      }
    }
  }, [ticket]);

  const handleSubmit = async () => {
    if (!resolvedTicketId) return;
    
    const duration = customDuration ? parseInt(customDuration) : estimatedDuration;
    
    if (!scheduledDate || !duration) {
      toast({
        title: "Dati mancanti",
        description: "Seleziona una data e una durata",
        variant: "destructive",
      });
      return;
    }

    try {
      await scheduleTicket.mutateAsync({
        ticketId: resolvedTicketId,
        scheduledDate,
        scheduledTime: scheduledTime || undefined,
        interventionType,
        estimatedDuration: duration,
        appointmentConfirmed,
        appointmentNotes: appointmentNotes.trim() || undefined,
      });

      toast({
        title: "Appuntamento salvato",
        description: `Intervento pianificato per ${format(new Date(scheduledDate), "d MMMM", { locale: it })}`,
      });

      onOpenChange(false);
      onSuccess?.();
    } catch (error) {
      toast({
        title: "Errore",
        description: "Impossibile salvare l'appuntamento",
        variant: "destructive",
      });
    }
  };

  if (loadingTicket) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Pianifica Appuntamento
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Ticket Info */}
          <div className="bg-muted p-3 rounded-lg text-sm">
            <p className="font-medium">{ticket?.ticket_number}</p>
            <p className="text-muted-foreground">{ticket?.client?.company_name}</p>
            <p className="text-muted-foreground line-clamp-1">{ticket?.subject}</p>
          </div>

          {/* Intervention Type */}
          <div>
            <Label className="text-sm font-medium mb-2 block">Tipo Intervento</Label>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={interventionType === "on_site" ? "default" : "outline"}
                className={cn(
                  "h-auto py-3 flex flex-col items-center gap-1",
                  interventionType === "on_site" && "bg-blue-600 hover:bg-blue-700"
                )}
                onClick={() => setInterventionType("on_site")}
              >
                <MapPin className="h-5 w-5" />
                <span className="text-sm font-medium">In-Site</span>
                <span className="text-xs opacity-80">(sul posto)</span>
              </Button>
              <Button
                type="button"
                variant={interventionType === "hotline" ? "default" : "outline"}
                className={cn(
                  "h-auto py-3 flex flex-col items-center gap-1",
                  interventionType === "hotline" && "bg-purple-600 hover:bg-purple-700"
                )}
                onClick={() => setInterventionType("hotline")}
              >
                <Phone className="h-5 w-5" />
                <span className="text-sm font-medium">Hotline</span>
                <span className="text-xs opacity-80">(remoto)</span>
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {interventionType === "on_site" 
                ? "Intervento fisico presso il cliente, incluso nell'ottimizzazione percorso" 
                : "Supporto telefonico/remoto, non contribuisce ai km"}
            </p>
          </div>

          {/* Date & Time */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="date" className="text-sm font-medium mb-2 block">
                Data
              </Label>
              <Input
                id="date"
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                min={format(new Date(), "yyyy-MM-dd")}
              />
            </div>
            <div>
              <Label htmlFor="time" className="text-sm font-medium mb-2 block">
                Ora
              </Label>
              <Input
                id="time"
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
              />
            </div>
          </div>

          {/* Duration */}
          <div>
            <Label className="text-sm font-medium mb-2 block">
              <Clock className="h-4 w-4 inline mr-1" />
              Durata stimata
            </Label>
            <div className="flex flex-wrap gap-2 mb-2">
              {DURATION_OPTIONS.map((opt) => (
                <Button
                  key={opt.value}
                  type="button"
                  variant={estimatedDuration === opt.value && !customDuration ? "default" : "outline"}
                  size="sm"
                  onClick={() => {
                    setEstimatedDuration(opt.value);
                    setCustomDuration("");
                  }}
                >
                  {opt.label}
                </Button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Altro:</span>
              <Input
                type="number"
                placeholder="min"
                value={customDuration}
                onChange={(e) => setCustomDuration(e.target.value)}
                className="w-20"
                min={15}
                step={15}
              />
              <span className="text-sm text-muted-foreground">minuti</span>
            </div>
          </div>

          {/* Notes */}
          <div>
            <Label htmlFor="notes" className="text-sm font-medium mb-2 block">
              Note appuntamento
            </Label>
            <Textarea
              id="notes"
              value={appointmentNotes}
              onChange={(e) => setAppointmentNotes(e.target.value)}
              placeholder="Es: Il cliente preferisce il mattino..."
              rows={2}
            />
          </div>

          {/* Confirmed checkbox */}
          <div className="flex items-center space-x-2">
            <Checkbox
              id="confirmed"
              checked={appointmentConfirmed}
              onCheckedChange={(checked) => setAppointmentConfirmed(checked === true)}
            />
            <Label htmlFor="confirmed" className="text-sm font-normal cursor-pointer">
              Appuntamento confermato dal cliente
            </Label>
          </div>

          {/* Actions */}
          <div className="flex gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="flex-1"
            >
              Annulla
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={scheduleTicket.isPending}
              className="flex-1"
            >
              {scheduleTicket.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Check className="h-4 w-4 mr-2" />
              )}
              Salva Appuntamento
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
