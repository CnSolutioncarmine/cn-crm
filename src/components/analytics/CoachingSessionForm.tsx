import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { format } from "date-fns";
import { CalendarIcon } from "lucide-react";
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
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  useCreateCoachingSession,
  useUpdateCoachingSession,
  useCoachingSessions,
  EVALUATION_APPROACHING,
  EVALUATION_RATING,
  type CoachingSession,
} from "@/hooks/useCoachingSessions";

const formSchema = z.object({
  session_number: z.coerce.number().min(1, "Numero sessione richiesto"),
  week_start: z.date({ required_error: "Data inizio richiesta" }),
  week_end: z.date({ required_error: "Data fine richiesta" }),
  successes: z.string().optional(),
  next_appointment: z.date().optional().nullable(),
  evaluation_approaching: z.string().optional().nullable(),
  evaluation_rating: z.string().optional().nullable(),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

interface CoachingSessionFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  session?: CoachingSession | null;
}

export function CoachingSessionForm({
  open,
  onOpenChange,
  session,
}: CoachingSessionFormProps) {
  const createSession = useCreateCoachingSession();
  const updateSession = useUpdateCoachingSession();
  const { data: sessions } = useCoachingSessions();

  const nextSessionNumber = sessions?.length ? Math.max(...sessions.map(s => s.session_number)) + 1 : 1;

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: session
      ? {
          session_number: session.session_number,
          week_start: new Date(session.week_start),
          week_end: new Date(session.week_end),
          successes: session.successes || "",
          next_appointment: session.next_appointment ? new Date(session.next_appointment) : null,
          evaluation_approaching: session.evaluation_approaching,
          evaluation_rating: session.evaluation_rating,
          notes: session.notes || "",
        }
      : {
          session_number: nextSessionNumber,
          week_start: new Date(),
          week_end: new Date(),
          successes: "",
          next_appointment: null,
          evaluation_approaching: null,
          evaluation_rating: null,
          notes: "",
        },
  });

  const onSubmit = async (values: FormValues) => {
    const data = {
      session_number: values.session_number,
      week_start: format(values.week_start, "yyyy-MM-dd"),
      week_end: format(values.week_end, "yyyy-MM-dd"),
      successes: values.successes || null,
      next_appointment: values.next_appointment?.toISOString() || null,
      evaluation_approaching: values.evaluation_approaching as CoachingSession["evaluation_approaching"],
      evaluation_rating: values.evaluation_rating as CoachingSession["evaluation_rating"],
      notes: values.notes || null,
    };

    if (session) {
      await updateSession.mutateAsync({ id: session.id, ...data });
    } else {
      await createSession.mutateAsync(data);
    }

    onOpenChange(false);
    form.reset();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {session ? `Modifica Sessione n.${session.session_number}` : "Nuova Sessione di Coaching"}
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {/* Session Number */}
            <FormField
              control={form.control}
              name="session_number"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Numero Sessione</FormLabel>
                  <FormControl>
                    <Input type="number" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Date Range */}
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="week_start"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Inizio Settimana</FormLabel>
                    <Popover>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full pl-3 text-left font-normal",
                              !field.value && "text-muted-foreground"
                            )}
                          >
                            {field.value ? format(field.value, "dd/MM/yyyy") : "Seleziona"}
                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={field.value}
                          onSelect={field.onChange}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="week_end"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Fine Settimana</FormLabel>
                    <Popover>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full pl-3 text-left font-normal",
                              !field.value && "text-muted-foreground"
                            )}
                          >
                            {field.value ? format(field.value, "dd/MM/yyyy") : "Seleziona"}
                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={field.value}
                          onSelect={field.onChange}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Successes */}
            <FormField
              control={form.control}
              name="successes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Successi della Settimana</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Descrivi i successi ottenuti..."
                      className="resize-none"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Next Appointment */}
            <FormField
              control={form.control}
              name="next_appointment"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Prossimo Appuntamento</FormLabel>
                  <Popover>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button
                          variant="outline"
                          className={cn(
                            "w-full pl-3 text-left font-normal",
                            !field.value && "text-muted-foreground"
                          )}
                        >
                          {field.value ? format(field.value, "dd/MM/yyyy HH:mm") : "Seleziona data e ora"}
                          <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={field.value || undefined}
                        onSelect={field.onChange}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Evaluations */}
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="evaluation_approaching"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Avvicinamento Obiettivo</FormLabel>
                    <Select
                      value={field.value || ""}
                      onValueChange={field.onChange}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Seleziona..." />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {EVALUATION_APPROACHING.map((e) => (
                          <SelectItem key={e.value} value={e.value}>
                            {e.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="evaluation_rating"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Valutazione</FormLabel>
                    <Select
                      value={field.value || ""}
                      onValueChange={field.onChange}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Seleziona..." />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {EVALUATION_RATING.map((e) => (
                          <SelectItem key={e.value} value={e.value}>
                            {e.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Notes */}
            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Note</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Note aggiuntive..."
                      className="resize-none"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Actions */}
            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Annulla
              </Button>
              <Button type="submit" disabled={createSession.isPending || updateSession.isPending}>
                {session ? "Salva Modifiche" : "Crea Sessione"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
