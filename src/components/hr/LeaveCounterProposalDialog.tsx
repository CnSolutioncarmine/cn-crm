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
import { useCounterPropose, LeaveRequest } from "@/hooks/useLeaveRequests";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { Loader2, MessageSquare } from "lucide-react";

const counterSchema = z.object({
  counter_start_date: z.string().min(1, "Data inizio obbligatoria"),
  counter_end_date: z.string().min(1, "Data fine obbligatoria"),
  counter_start_time: z.string().optional(),
  counter_end_time: z.string().optional(),
  counter_message: z.string().min(1, "Inserisci un messaggio per il dipendente"),
}).refine((d) => new Date(d.counter_end_date) >= new Date(d.counter_start_date), {
  message: "La data fine deve essere successiva alla data inizio",
  path: ["counter_end_date"],
});

type CounterFormData = z.infer<typeof counterSchema>;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  request: LeaveRequest | null;
}

function calcHours(start: string, end: string): number {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  return Math.max(0, (eh * 60 + em - sh * 60 - sm) / 60);
}

export function LeaveCounterProposalDialog({ open, onOpenChange, request }: Props) {
  const { data: employee } = useCurrentEmployee();
  const counterPropose = useCounterPropose();

  const form = useForm<CounterFormData>({
    resolver: zodResolver(counterSchema),
    defaultValues: {
      counter_start_date: request?.start_date || "",
      counter_end_date: request?.end_date || "",
      counter_start_time: request?.start_time?.slice(0, 5) || "",
      counter_end_time: request?.end_time?.slice(0, 5) || "",
      counter_message: "",
    },
  });

  // Reset form when request changes
  const currentId = request?.id;
  const formRef = form;
  if (open && currentId) {
    // useEffect equivalent via key reset
  }

  const isPermesso = request?.leave_type === "permesso";
  const startTime = form.watch("counter_start_time");
  const endTime = form.watch("counter_end_time");
  const hours = isPermesso && startTime && endTime ? calcHours(startTime, endTime) : null;

  const onSubmit = async (data: CounterFormData) => {
    if (!request || !employee) return;
    const counterHours = isPermesso && data.counter_start_time && data.counter_end_time
      ? calcHours(data.counter_start_time, data.counter_end_time)
      : undefined;

    await counterPropose.mutateAsync({
      id: request.id,
      counter_start_date: data.counter_start_date,
      counter_end_date: data.counter_end_date,
      counter_start_time: isPermesso ? data.counter_start_time || undefined : undefined,
      counter_end_time: isPermesso ? data.counter_end_time || undefined : undefined,
      counter_hours: counterHours,
      counter_message: data.counter_message,
      counter_proposed_by: employee.id,
    });
    form.reset();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5" />
            Controproposta
          </DialogTitle>
        </DialogHeader>
        {request && (
          <div className="text-xs text-muted-foreground bg-muted/50 rounded-md p-3 mb-2">
            Richiesta originale: {request.start_date} → {request.end_date}
            {request.start_time && ` (${request.start_time.slice(0, 5)} - ${request.end_time?.slice(0, 5)})`}
          </div>
        )}
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="counter_start_date" render={({ field }) => (
                <FormItem>
                  <FormLabel>Data Inizio</FormLabel>
                  <FormControl><Input type="date" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="counter_end_date" render={({ field }) => (
                <FormItem>
                  <FormLabel>Data Fine</FormLabel>
                  <FormControl><Input type="date" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </div>

            {isPermesso && (
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="counter_start_time" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Ora Inizio</FormLabel>
                    <FormControl><Input type="time" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="counter_end_time" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Ora Fine</FormLabel>
                    <FormControl><Input type="time" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
            )}

            {hours !== null && hours > 0 && (
              <div className="text-sm text-muted-foreground bg-muted/50 rounded-md px-3 py-2">
                Ore proposte: <span className="font-medium text-foreground">{hours.toFixed(1)}h</span>
              </div>
            )}

            <FormField control={form.control} name="counter_message" render={({ field }) => (
              <FormItem>
                <FormLabel>Messaggio</FormLabel>
                <FormControl>
                  <Textarea placeholder="Spiega la controproposta..." className="resize-none" rows={3} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />

            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Annulla</Button>
              <Button type="submit" disabled={counterPropose.isPending}>
                {counterPropose.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Invia Controproposta
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
