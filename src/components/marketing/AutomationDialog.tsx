import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCreateMarketingAutomation, useUpdateMarketingAutomation, useEmailTemplates } from "@/hooks/useMarketing";

const formSchema = z.object({
  name: z.string().min(1, "Nome richiesto"),
  description: z.string().optional(),
  trigger_type: z.enum(["new_client", "new_opportunity", "ticket_opened", "ticket_closed", "contract_expiring", "birthday", "custom"]),
  template_id: z.string().optional(),
  is_active: z.boolean().default(false),
  delay_minutes: z.coerce.number().optional(),
});

type FormData = z.infer<typeof formSchema>;

interface AutomationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  automation?: any;
}

export function AutomationDialog({ open, onOpenChange, automation }: AutomationDialogProps) {
  const createAutomation = useCreateMarketingAutomation();
  const updateAutomation = useUpdateMarketingAutomation();
  const { data: templates } = useEmailTemplates();

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      description: "",
      trigger_type: "new_client",
      template_id: "",
      is_active: false,
      delay_minutes: 0,
    },
  });

  useEffect(() => {
    if (automation) {
      form.reset({
        name: automation.name,
        description: automation.description || "",
        trigger_type: automation.trigger_type,
        template_id: automation.actions?.[0]?.template_id || "",
        is_active: automation.is_active,
        delay_minutes: automation.actions?.[0]?.delay_minutes || 0,
      });
    } else {
      form.reset({
        name: "",
        description: "",
        trigger_type: "new_client",
        template_id: "",
        is_active: false,
        delay_minutes: 0,
      });
    }
  }, [automation, form]);

  const onSubmit = async (data: FormData) => {
    try {
      const automationData = {
        name: data.name,
        description: data.description,
        trigger_type: data.trigger_type,
        is_active: data.is_active,
        actions: data.template_id ? [{
          type: 'send_email',
          template_id: data.template_id,
          delay_minutes: data.delay_minutes || 0,
        }] : [],
      };

      if (automation) {
        await updateAutomation.mutateAsync({ id: automation.id, ...automationData });
      } else {
        await createAutomation.mutateAsync(automationData);
      }
      onOpenChange(false);
    } catch (error) {
      console.error("Error saving automation:", error);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>
            {automation ? "Modifica Automazione" : "Nuova Automazione"}
          </DialogTitle>
          <DialogDescription>
            {automation
              ? "Modifica i dettagli dell'automazione"
              : "Crea una nuova automazione per inviare email automatiche"}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nome Automazione</FormLabel>
                  <FormControl>
                    <Input placeholder="Es. Welcome Email Nuovo Cliente" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Descrizione</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Descrizione dell'automazione..."
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="trigger_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Trigger</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Seleziona trigger" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="new_client">Nuovo Cliente</SelectItem>
                      <SelectItem value="new_opportunity">Nuova Opportunità</SelectItem>
                      <SelectItem value="ticket_opened">Ticket Aperto</SelectItem>
                      <SelectItem value="ticket_closed">Ticket Chiuso</SelectItem>
                      <SelectItem value="contract_expiring">Contratto in Scadenza</SelectItem>
                      <SelectItem value="birthday">Compleanno</SelectItem>
                      <SelectItem value="custom">Personalizzato</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    L'evento che attiva l'automazione
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="template_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Template Email</FormLabel>
                  <Select
                    onValueChange={(value) => field.onChange(value === "none" ? "" : value)}
                    value={field.value || "none"}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Seleziona template" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="none">Nessuno</SelectItem>
                      {templates?.map((template) => (
                        <SelectItem key={template.id} value={template.id}>
                          {template.name}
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
              name="delay_minutes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Ritardo (minuti)</FormLabel>
                  <FormControl>
                    <Input type="number" min="0" {...field} />
                  </FormControl>
                  <FormDescription>
                    Tempo di attesa dopo il trigger prima di inviare l'email
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="is_active"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <FormLabel className="text-base">Attiva</FormLabel>
                    <FormDescription>
                      Abilita l'automazione per eseguire automaticamente
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Annulla
              </Button>
              <Button type="submit" disabled={createAutomation.isPending || updateAutomation.isPending}>
                {automation ? "Salva" : "Crea Automazione"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
