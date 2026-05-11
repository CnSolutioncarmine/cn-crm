import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCreateActivity, LogTicket } from "@/hooks/useLogs";
import { useEmployees } from "@/hooks/useEmployees";
import { Loader2 } from "lucide-react";

interface CreateActivityDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  parentLog: LogTicket | null;
}

const ticketTypes = [
  { value: "guasto", label: "Guasto" },
  { value: "manutenzione", label: "Manutenzione" },
  { value: "installazione", label: "Installazione" },
  { value: "ritiro", label: "Ritiro" },
  { value: "formazione", label: "Formazione" },
  { value: "altro", label: "Altro" },
];

const priorities = [
  { value: "bassa", label: "Bassa" },
  { value: "normale", label: "Normale" },
  { value: "alta", label: "Alta" },
  { value: "fermo_macchina", label: "Fermo Macchina" },
];

export function CreateActivityDialog({
  open,
  onOpenChange,
  parentLog,
}: CreateActivityDialogProps) {
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [ticketType, setTicketType] = useState("guasto");
  const [priority, setPriority] = useState("normale");
  const [assignedTo, setAssignedTo] = useState<string | null>(null);

  const createActivity = useCreateActivity();
  const { data: employees } = useEmployees();

  // Show all employees as potential assignees (filtering by role if available)
  const technicians = employees;

  // Reset form when dialog opens
  useEffect(() => {
    if (open) {
      setSubject("");
      setDescription("");
      setTicketType("guasto");
      setPriority("normale");
      setAssignedTo(null);
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parentLog || !subject.trim()) return;

    await createActivity.mutateAsync({
      parent_ticket_id: parentLog.id,
      client_id: parentLog.client_id,
      machine_id: parentLog.machine_id,
      contract_id: parentLog.contract_id,
      subject: subject.trim(),
      description: description.trim() || null,
      ticket_type: ticketType as any,
      priority: priority as any,
      assigned_to: assignedTo,
    });

    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Nuova Attività</DialogTitle>
          {parentLog && (
            <p className="text-sm text-muted-foreground">
              LOG: {parentLog.ticket_number} - {parentLog.subject}
            </p>
          )}
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="subject">Oggetto *</Label>
            <Input
              id="subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Descrivi brevemente l'attività..."
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Descrizione</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Dettagli aggiuntivi..."
              rows={3}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Tipo</Label>
              <Select value={ticketType} onValueChange={setTicketType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ticketTypes.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Priorità</Label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {priorities.map((p) => (
                    <SelectItem key={p.value} value={p.value}>
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Assegna a Tecnico</Label>
            <Select
              value={assignedTo || "unassigned"}
              onValueChange={(v) => setAssignedTo(v === "unassigned" ? null : v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Non assegnato" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="unassigned">Non assegnato</SelectItem>
                {technicians?.map((tech) => (
                  <SelectItem key={tech.id} value={tech.id}>
                    {tech.first_name} {tech.last_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Annulla
            </Button>
            <Button type="submit" disabled={createActivity.isPending || !subject.trim()}>
              {createActivity.isPending && (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              )}
              Crea Attività
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
