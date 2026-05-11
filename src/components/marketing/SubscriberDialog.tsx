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
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCreateNewsletterSubscriber, useUpdateNewsletterSubscriber } from "@/hooks/useMarketing";
import { useClients } from "@/hooks/useClients";

const formSchema = z.object({
  email: z.string().email("Email non valida"),
  name: z.string().optional(),
  client_id: z.string().optional(),
  source: z.string().default("manual"),
  tags: z.string().optional(),
});

type FormData = z.infer<typeof formSchema>;

interface SubscriberDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subscriber?: any;
}

export function SubscriberDialog({ open, onOpenChange, subscriber }: SubscriberDialogProps) {
  const createSubscriber = useCreateNewsletterSubscriber();
  const updateSubscriber = useUpdateNewsletterSubscriber();
  const { data: clients } = useClients();

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
      name: "",
      client_id: "",
      source: "manual",
      tags: "",
    },
  });

  useEffect(() => {
    if (subscriber) {
      form.reset({
        email: subscriber.email,
        name: subscriber.name || "",
        client_id: subscriber.client_id || "",
        source: subscriber.source || "manual",
        tags: subscriber.tags?.join(", ") || "",
      });
    } else {
      form.reset({
        email: "",
        name: "",
        client_id: "",
        source: "manual",
        tags: "",
      });
    }
  }, [subscriber, form]);

  const onSubmit = async (data: FormData) => {
    try {
      const subscriberData = {
        email: data.email,
        name: data.name || null,
        client_id: data.client_id || null,
        source: data.source,
        tags: data.tags ? data.tags.split(",").map(t => t.trim()).filter(Boolean) : [],
      };

      if (subscriber) {
        await updateSubscriber.mutateAsync({ id: subscriber.id, ...subscriberData });
      } else {
        await createSubscriber.mutateAsync(subscriberData);
      }
      onOpenChange(false);
    } catch (error) {
      console.error("Error saving subscriber:", error);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>
            {subscriber ? "Modifica Iscritto" : "Aggiungi Iscritto"}
          </DialogTitle>
          <DialogDescription>
            {subscriber
              ? "Modifica i dati dell'iscritto"
              : "Aggiungi un nuovo iscritto alla newsletter"}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input type="email" placeholder="email@esempio.com" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nome</FormLabel>
                  <FormControl>
                    <Input placeholder="Nome completo" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="client_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Cliente Associato</FormLabel>
                  <Select
                    onValueChange={(value) => field.onChange(value === "none" ? "" : value)}
                    value={field.value || "none"}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Seleziona cliente (opzionale)" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="none">Nessuno</SelectItem>
                      {clients?.map((client) => (
                        <SelectItem key={client.id} value={client.id}>
                          {client.company_name}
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
              name="source"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Fonte</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Seleziona fonte" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="manual">Inserimento Manuale</SelectItem>
                      <SelectItem value="website">Sito Web</SelectItem>
                      <SelectItem value="import">Importazione</SelectItem>
                      <SelectItem value="event">Evento</SelectItem>
                      <SelectItem value="referral">Referral</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="tags"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tags</FormLabel>
                  <FormControl>
                    <Input placeholder="tag1, tag2, tag3 (separati da virgola)" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Annulla
              </Button>
              <Button type="submit" disabled={createSubscriber.isPending || updateSubscriber.isPending}>
                {subscriber ? "Salva" : "Aggiungi Iscritto"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
