import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCreateLeaveRequest, LeaveType } from "@/hooks/useLeaveRequests";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { Calendar, Loader2 } from "lucide-react";

const leaveSchema = z.object({
  leave_type: z.enum(["ferie", "permesso", "malattia", "altro"]),
  start_date: z.string().min(1, "Data inizio obbligatoria"),
  end_date: z.string().min(1, "Data fine obbligatoria"),
  start_time: z.string().optional(),
  end_time: z.string().optional(),
  reason: z.string().max(500).optional(),
}).refine((data) => {
  return new Date(data.end_date) >= new Date(data.start_date);
}, {
  message: "La data fine deve essere successiva alla data inizio",
  path: ["end_date"],
}).refine((data) => {
  if (data.leave_type === "permesso" && data.start_time && data.end_time) {
    return data.end_time > data.start_time;
  }
  return true;
}, {
  message: "L'ora fine deve essere successiva all'ora inizio",
  path: ["end_time"],
});

type LeaveFormData = z.infer<typeof leaveSchema>;

interface LeaveRequestFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const leaveTypeLabels: Record<LeaveType, string> = {
  ferie: "Ferie",
  permesso: "Permesso",
  malattia: "Malattia",
  altro: "Altro",
};

function calcHoursFromTime(start: string, end: string): number {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  return Math.max(0, (eh * 60 + em - sh * 60 - sm) / 60);
}

function getTimeSlotLabel(start: string, end: string): string {
  const hours = calcHoursFromTime(start, end);
  const [sh] = start.split(":").map(Number);
  if (sh < 12 && hours <= 5) return "Mattina";
  if (sh >= 12) return "Pomeriggio";
  return `${hours.toFixed(1)}h`;
}

export function LeaveRequestForm({ open, onOpenChange }: LeaveRequestFormProps) {
  const { data: employee } = useCurrentEmployee();
  const createRequest = useCreateLeaveRequest();
  
  const form = useForm<LeaveFormData>({
    resolver: zodResolver(leaveSchema),
    defaultValues: {
      leave_type: "ferie",
      start_date: "",
      end_date: "",
      start_time: "",
      end_time: "",
      reason: "",
    },
  });

  const leaveType = form.watch("leave_type");
  const startTime = form.watch("start_time");
  const endTime = form.watch("end_time");

  const calculatedHours = leaveType === "permesso" && startTime && endTime
    ? calcHoursFromTime(startTime, endTime)
    : null;

  const timeSlotLabel = leaveType === "permesso" && startTime && endTime
    ? getTimeSlotLabel(startTime, endTime)
    : null;

  const onSubmit = async (data: LeaveFormData) => {
    if (!employee) return;

    const hours = data.leave_type === "permesso" && data.start_time && data.end_time
      ? calcHoursFromTime(data.start_time, data.end_time)
      : undefined;

    await createRequest.mutateAsync({
      employee_id: employee.id,
      leave_type: data.leave_type,
      start_date: data.start_date,
      end_date: data.end_date,
      start_time: data.leave_type === "permesso" ? data.start_time || undefined : undefined,
      end_time: data.leave_type === "permesso" ? data.end_time || undefined : undefined,
      hours,
      reason: data.reason || undefined,
    });

    form.reset();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Calendar className="w-5 h-5" />
            Nuova Richiesta
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="leave_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tipo Richiesta</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Seleziona tipo" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {Object.entries(leaveTypeLabels).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="start_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Data Inizio</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="end_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Data Fine</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {leaveType === "permesso" && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="start_time"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Ora Inizio</FormLabel>
                        <FormControl>
                          <Input type="time" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="end_time"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Ora Fine</FormLabel>
                        <FormControl>
                          <Input type="time" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                {calculatedHours !== null && calculatedHours > 0 && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground bg-muted/50 rounded-md px-3 py-2">
                    <span className="font-medium text-foreground">{calculatedHours.toFixed(1)}h</span>
                    <span>—</span>
                    <span>{timeSlotLabel}</span>
                  </div>
                )}
              </>
            )}

            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Motivazione</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Inserisci una motivazione (opzionale)..."
                      className="resize-none"
                      rows={3}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <p className="text-xs text-muted-foreground">
              La richiesta verrà inviata al responsabile di reparto e all'HR per la doppia approvazione.
            </p>

            <div className="flex justify-end gap-3 pt-4">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Annulla
              </Button>
              <Button type="submit" disabled={createRequest.isPending}>
                {createRequest.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Invia Richiesta
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
