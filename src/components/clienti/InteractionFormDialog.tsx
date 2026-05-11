import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useCreateClientInteraction, InteractionType } from "@/hooks/useClientInteractions";
import { useClientContacts } from "@/hooks/useClientContacts";

const formSchema = z.object({
  interaction_type: z.enum(["call", "email", "meeting", "note", "visit"]),
  subject: z.string().min(1, "Oggetto richiesto"),
  description: z.string().optional(),
  outcome: z.string().optional(),
  duration_minutes: z.number().optional(),
  contact_id: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

interface InteractionFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clientId: string;
  defaultType?: InteractionType;
}

const interactionLabels: Record<InteractionType, string> = {
  call: "Chiamata",
  email: "Email",
  meeting: "Meeting",
  note: "Nota",
  visit: "Visita",
};

const outcomeOptions = [
  "Interessato",
  "Richiamata",
  "Non interessato",
  "Appuntamento fissato",
  "Preventivo richiesto",
  "Concluso positivamente",
  "Da ricontattare",
];

export const InteractionFormDialog = ({
  open,
  onOpenChange,
  clientId,
  defaultType = "call",
}: InteractionFormDialogProps) => {
  const createInteraction = useCreateClientInteraction();
  const { data: contacts } = useClientContacts(clientId);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      interaction_type: defaultType,
      subject: "",
      description: "",
      outcome: "",
      duration_minutes: undefined,
      contact_id: "",
    },
  });

  useEffect(() => {
    if (open) {
      form.reset({
        interaction_type: defaultType,
        subject: "",
        description: "",
        outcome: "",
        duration_minutes: undefined,
        contact_id: "",
      });
    }
  }, [open, defaultType, form]);

  const onSubmit = async (values: FormValues) => {
    await createInteraction.mutateAsync({
      client_id: clientId,
      interaction_type: values.interaction_type,
      subject: values.subject,
      description: values.description || undefined,
      outcome: values.outcome || undefined,
      duration_minutes: values.duration_minutes,
      contact_id: values.contact_id || undefined,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Registra Interazione</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="interaction_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tipo *</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Seleziona tipo" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {Object.entries(interactionLabels).map(([value, label]) => (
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

            <FormField
              control={form.control}
              name="subject"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Oggetto *</FormLabel>
                  <FormControl>
                    <Input placeholder="Oggetto dell'interazione" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {contacts && contacts.length > 0 && (
              <FormField
                control={form.control}
                name="contact_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Contatto</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Seleziona contatto (opzionale)" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {contacts.map((contact) => (
                          <SelectItem key={contact.id} value={contact.id}>
                            {contact.first_name} {contact.last_name}
                            {contact.role && ` - ${contact.role}`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Descrizione</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Dettagli dell'interazione..." 
                      rows={3}
                      {...field} 
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="outcome"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Esito</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Seleziona esito" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {outcomeOptions.map((outcome) => (
                          <SelectItem key={outcome} value={outcome}>
                            {outcome}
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
                name="duration_minutes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Durata (minuti)</FormLabel>
                    <FormControl>
                      <Input 
                        type="number" 
                        placeholder="15"
                        {...field}
                        onChange={(e) => field.onChange(e.target.value ? parseInt(e.target.value) : undefined)}
                        value={field.value || ""}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Annulla
              </Button>
              <Button type="submit" disabled={createInteraction.isPending}>
                Salva
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
