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
import { useEditLeaveRequest, LeaveRequest, LeaveType } from "@/hooks/useLeaveRequests";
import { Loader2, Pencil } from "lucide-react";

const editSchema = z.object({
  leave_type: z.enum(["ferie", "permesso", "malattia", "altro"]),
  start_date: z.string().min(1, "Obbligatorio"),
  end_date: z.string().min(1, "Obbligatorio"),
  start_time: z.string().optional(),
  end_time: z.string().optional(),
  reason: z.string().max(500).optional(),
}).refine((d) => new Date(d.end_date) >= new Date(d.start_date), {
  message: "Data fine deve essere successiva",
  path: ["end_date"],
});

type EditFormData = z.infer<typeof editSchema>;

const typeLabels: Record<LeaveType, string> = {
  ferie: "Ferie", permesso: "Permesso", malattia: "Malattia", altro: "Altro",
};

function calcHours(s: string, e: string) {
  const [sh, sm] = s.split(":").map(Number);
  const [eh, em] = e.split(":").map(Number);
  return Math.max(0, (eh * 60 + em - sh * 60 - sm) / 60);
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  request: LeaveRequest | null;
}

export function LeaveEditDialog({ open, onOpenChange, request }: Props) {
  const editRequest = useEditLeaveRequest();

  const form = useForm<EditFormData>({
    resolver: zodResolver(editSchema),
    defaultValues: {
      leave_type: "ferie",
      start_date: "",
      end_date: "",
      start_time: "",
      end_time: "",
      reason: "",
    },
  });

  useEffect(() => {
    if (request && open) {
      form.reset({
        leave_type: request.leave_type,
        start_date: request.start_date,
        end_date: request.end_date,
        start_time: request.start_time?.slice(0, 5) || "",
        end_time: request.end_time?.slice(0, 5) || "",
        reason: request.reason || "",
      });
    }
  }, [request?.id, open]);

  const leaveType = form.watch("leave_type");
  const startTime = form.watch("start_time");
  const endTime = form.watch("end_time");
  const hours = leaveType === "permesso" && startTime && endTime ? calcHours(startTime, endTime) : null;

  const onSubmit = async (data: EditFormData) => {
    if (!request) return;
    const computedHours = data.leave_type === "permesso" && data.start_time && data.end_time
      ? calcHours(data.start_time, data.end_time)
      : undefined;

    await editRequest.mutateAsync({
      id: request.id,
      leave_type: data.leave_type as LeaveType,
      start_date: data.start_date,
      end_date: data.end_date,
      start_time: data.leave_type === "permesso" ? data.start_time || undefined : undefined,
      end_time: data.leave_type === "permesso" ? data.end_time || undefined : undefined,
      hours: computedHours,
      reason: data.reason || undefined,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pencil className="w-5 h-5" />
            Modifica Richiesta
          </DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField control={form.control} name="leave_type" render={({ field }) => (
              <FormItem>
                <FormLabel>Tipo</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {Object.entries(typeLabels).map(([v, l]) => (
                      <SelectItem key={v} value={v}>{l}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )} />

            <div className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="start_date" render={({ field }) => (
                <FormItem>
                  <FormLabel>Data Inizio</FormLabel>
                  <FormControl><Input type="date" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="end_date" render={({ field }) => (
                <FormItem>
                  <FormLabel>Data Fine</FormLabel>
                  <FormControl><Input type="date" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </div>

            {leaveType === "permesso" && (
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="start_time" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Ora Inizio</FormLabel>
                    <FormControl><Input type="time" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="end_time" render={({ field }) => (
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
                Ore: <span className="font-medium text-foreground">{hours.toFixed(1)}h</span>
              </div>
            )}

            <FormField control={form.control} name="reason" render={({ field }) => (
              <FormItem>
                <FormLabel>Motivazione</FormLabel>
                <FormControl>
                  <Textarea placeholder="Motivazione..." className="resize-none" rows={3} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />

            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Annulla</Button>
              <Button type="submit" disabled={editRequest.isPending}>
                {editRequest.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Salva Modifiche
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
