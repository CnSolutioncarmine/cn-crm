import { useState } from "react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { CalendarClock, CalendarCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

interface TecnicoAppointmentDialogProps {
  ticketId: string;
  currentDate: string | null;
  currentTime: string | null;
  currentConfirmed: boolean | null;
  currentNotes: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TecnicoAppointmentDialog({
  ticketId,
  currentDate,
  currentTime,
  currentConfirmed,
  currentNotes,
  open,
  onOpenChange,
}: TecnicoAppointmentDialogProps) {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [date, setDate] = useState(currentDate || "");
  const [time, setTime] = useState(currentTime?.slice(0, 5) || "");
  const [confirmed, setConfirmed] = useState(currentConfirmed ?? false);
  const [notes, setNotes] = useState(currentNotes || "");

  const handleSave = async () => {
    const hasDate = !!date;
    setSaving(true);
    try {
      const { error } = await supabase.rpc("change_ticket_appointment" as any, {
        p_ticket_id: ticketId,
        p_new_date: hasDate ? date : null,
        p_new_time: hasDate && time ? `${time}:00` : null,
        p_confirmed: hasDate ? confirmed : false,
        p_notes: hasDate ? (notes || null) : null,
      });

      if (error) throw error;

      queryClient.invalidateQueries({ queryKey: ["technician-tickets"] });
      queryClient.invalidateQueries({ queryKey: ["technician-ticket"] });
      toast.success("Appuntamento aggiornato");
      onOpenChange(false);
    } catch (err: any) {
      toast.error("Errore: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    setSaving(true);
    try {
      const { error } = await supabase.rpc("change_ticket_appointment" as any, {
        p_ticket_id: ticketId,
        p_new_date: null,
        p_new_time: null,
        p_confirmed: false,
        p_notes: null,
      });

      if (error) throw error;

      queryClient.invalidateQueries({ queryKey: ["technician-tickets"] });
      queryClient.invalidateQueries({ queryKey: ["technician-ticket"] });
      toast.success("Appuntamento rimosso");
      onOpenChange(false);
    } catch (err: any) {
      toast.error("Errore: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5" />
            Appuntamento Cliente
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="appt-date">Data</Label>
              <Input
                id="appt-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="appt-time">Orario</Label>
              <Input
                id="appt-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border p-3">
            <div className="space-y-0.5">
              <Label htmlFor="appt-confirmed" className="text-sm font-medium">
                Confermato con il cliente
              </Label>
              <p className="text-xs text-muted-foreground">
                Indica se il cliente ha confermato l'appuntamento
              </p>
            </div>
            <Switch
              id="appt-confirmed"
              checked={confirmed}
              onCheckedChange={setConfirmed}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="appt-notes">Note appuntamento</Label>
            <Textarea
              id="appt-notes"
              placeholder="es. Chiedere di Mario Rossi, secondo piano..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
            />
          </div>
        </div>

        <DialogFooter className="flex-row gap-2">
          {currentDate && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleRemove}
              disabled={saving}
              className="text-destructive hover:text-destructive mr-auto"
            >
              <X className="h-4 w-4 mr-1" />
              Rimuovi
            </Button>
          )}
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Annulla
          </Button>
          <Button onClick={handleSave} disabled={saving || !date}>
            <CalendarCheck className="h-4 w-4 mr-1" />
            {saving ? "Salvataggio..." : "Salva"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
