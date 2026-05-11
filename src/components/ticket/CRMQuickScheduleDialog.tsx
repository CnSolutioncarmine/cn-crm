import { useState } from "react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { CalendarIcon, Clock, Loader2, UserCheck, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Calendar } from "@/components/ui/calendar";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useUpdateTicket, useAssignTicket } from "@/hooks/useTickets";
import { useEmployees } from "@/hooks/useEmployees";
import { useClientLocations } from "@/hooks/useClientLocations";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface CRMQuickScheduleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ticket: any;
}

export function CRMQuickScheduleDialog({ open, onOpenChange, ticket }: CRMQuickScheduleDialogProps) {
  const updateTicket = useUpdateTicket();
  const assignTicket = useAssignTicket();
  const { data: employees } = useEmployees();

  const [date, setDate] = useState<Date | undefined>(
    ticket.scheduled_date ? new Date(ticket.scheduled_date) : undefined
  );
  const [time, setTime] = useState(ticket.scheduled_time || "");
  const [duration, setDuration] = useState<number>(ticket.estimated_duration_minutes || 60);
  const [interventionType, setInterventionType] = useState(ticket.intervention_type || "on_site");
  const [assignedTo, setAssignedTo] = useState(ticket.assigned_to || "");
  const [notes, setNotes] = useState(ticket.appointment_notes || "");
  const [confirmed, setConfirmed] = useState(ticket.appointment_confirmed || false);
  const [saving, setSaving] = useState(false);
  const [clientLocationId, setClientLocationId] = useState(ticket.client_location_id || "");

  const isOnSite = interventionType === "on_site";
  const { data: clientLocations = [] } = useClientLocations(isOnSite ? ticket.client_id : null);

  const handleSave = async () => {
    setSaving(true);
    try {
      const updates: any = {
        id: ticket.id,
        intervention_type: interventionType,
        estimated_duration_minutes: duration,
        appointment_notes: notes,
        appointment_confirmed: confirmed,
        client_location_id: isOnSite && clientLocationId ? clientLocationId : null,
      };

      if (date) {
        updates.scheduled_date = format(date, "yyyy-MM-dd");
      }
      if (time) {
        updates.scheduled_time = time;
      }

      await updateTicket.mutateAsync(updates);

      if (assignedTo && assignedTo !== ticket.assigned_to) {
        await assignTicket.mutateAsync({ ticketId: ticket.id, employeeId: assignedTo });
      }

      toast.success("Intervento pianificato");
      onOpenChange(false);
    } catch {
      toast.error("Errore nella pianificazione");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarIcon className="h-5 w-5" />
            Pianifica Intervento
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Date + Time row */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Data</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal h-9 text-sm",
                      !date && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="h-3.5 w-3.5 mr-1.5" />
                    {date ? format(date, "dd/MM/yyyy") : "Seleziona"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={date}
                    onSelect={setDate}
                    locale={it}
                    className="p-3 pointer-events-auto"
                  />
                </PopoverContent>
              </Popover>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Ora</Label>
              <Input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="h-9"
              />
            </div>
          </div>

          {/* Duration + Type row */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Durata (min)</Label>
              <Input
                type="number"
                value={duration}
                onChange={(e) => setDuration(parseInt(e.target.value) || 0)}
                className="h-9"
                min={15}
                step={15}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Tipo</Label>
              <Select value={interventionType} onValueChange={setInterventionType}>
                <SelectTrigger className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="on_site">On-site</SelectItem>
                  <SelectItem value="remote">Da Remoto</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Client Location for on-site */}
          {isOnSite && clientLocations.length > 0 && (
            <div className="space-y-1.5">
              <Label className="text-xs flex items-center gap-1">
                <MapPin className="h-3 w-3" />
                Sede intervento
              </Label>
              <Select value={clientLocationId || "none"} onValueChange={(v) => setClientLocationId(v === "none" ? "" : v)}>
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="Seleziona sede..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— Nessuna sede —</SelectItem>
                  {clientLocations.map((loc) => (
                    <SelectItem key={loc.id} value={loc.id}>
                      {loc.location_name || loc.address || "Sede"}
                      {loc.city ? ` - ${loc.city}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Technician */}
          <div className="space-y-1.5">
            <Label className="text-xs">Tecnico assegnato</Label>
            <Select value={assignedTo} onValueChange={setAssignedTo}>
              <SelectTrigger className="h-9">
                <SelectValue placeholder="Seleziona tecnico" />
              </SelectTrigger>
              <SelectContent>
                {employees?.map((emp) => (
                  <SelectItem key={emp.id} value={emp.id}>
                    {emp.first_name} {emp.last_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <Label className="text-xs">Note appuntamento</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Note per l'intervento..."
              rows={2}
              className="text-sm"
            />
          </div>

          {/* Confirmed */}
          <div className="flex items-center justify-between">
            <Label className="text-xs">Confermato con cliente</Label>
            <Switch checked={confirmed} onCheckedChange={setConfirmed} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} size="sm">
            Annulla
          </Button>
          <Button onClick={handleSave} disabled={saving} size="sm">
            {saving && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}
            <UserCheck className="h-4 w-4 mr-1.5" />
            Salva
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
