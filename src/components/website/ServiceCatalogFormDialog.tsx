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
  FormDescription,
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
import { Loader2 } from "lucide-react";
import { CATEGORY_CONFIG, WebsiteItemCategory, RecurringPeriod } from "@/hooks/useWebsiteQuoteItems";
import {
  useCreateServiceCatalogItem,
  useUpdateServiceCatalogItem,
  type WebsiteServiceCatalogItem,
} from "@/hooks/useWebsiteServiceCatalog";

const formSchema = z.object({
  category: z.enum([
    "sviluppo",
    "hosting",
    "dominio",
    "seo",
    "manutenzione",
    "marketing",
    "ads",
    "social",
    "email",
    "grafica",
    "contenuti",
    "formazione",
    "extra",
  ] as const),
  name: z.string().min(1, "Il nome è obbligatorio"),
  description: z.string().optional(),
  default_price: z.coerce.number().min(0, "Il prezzo deve essere positivo"),
  is_recurring: z.boolean().default(false),
  recurring_period: z.enum(["mensile", "annuale"]).optional().nullable(),
  is_active: z.boolean().default(true),
});

type FormData = z.infer<typeof formSchema>;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item?: WebsiteServiceCatalogItem | null;
}

export function ServiceCatalogFormDialog({ open, onOpenChange, item }: Props) {
  const createItem = useCreateServiceCatalogItem();
  const updateItem = useUpdateServiceCatalogItem();

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      category: "sviluppo",
      name: "",
      description: "",
      default_price: 0,
      is_recurring: false,
      recurring_period: null,
      is_active: true,
    },
  });

  const isRecurring = form.watch("is_recurring");

  useEffect(() => {
    if (item) {
      form.reset({
        category: item.category as WebsiteItemCategory,
        name: item.name,
        description: item.description || "",
        default_price: item.default_price,
        is_recurring: item.is_recurring,
        recurring_period: item.recurring_period as RecurringPeriod | null,
        is_active: item.is_active,
      });
    } else {
      form.reset({
        category: "sviluppo",
        name: "",
        description: "",
        default_price: 0,
        is_recurring: false,
        recurring_period: null,
        is_active: true,
      });
    }
  }, [item, form, open]);

  const onSubmit = async (data: FormData) => {
    if (item) {
      await updateItem.mutateAsync({
        id: item.id,
        category: data.category,
        name: data.name,
        description: data.description,
        default_price: data.default_price,
        is_recurring: data.is_recurring,
        recurring_period: data.is_recurring ? data.recurring_period as RecurringPeriod : undefined,
        is_active: data.is_active,
      });
    } else {
      await createItem.mutateAsync({
        category: data.category,
        name: data.name,
        description: data.description,
        default_price: data.default_price,
        is_recurring: data.is_recurring,
        recurring_period: data.is_recurring ? data.recurring_period as RecurringPeriod : undefined,
        is_active: data.is_active,
      });
    }
    onOpenChange(false);
  };

  const isSubmitting = createItem.isPending || updateItem.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {item ? "Modifica Servizio" : "Nuovo Servizio"}
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="category"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Categoria</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Seleziona categoria" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {Object.entries(CATEGORY_CONFIG).map(([key, config]) => (
                        <SelectItem key={key} value={key}>
                          {config.label}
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
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nome Servizio</FormLabel>
                  <FormControl>
                    <Input placeholder="es. Sviluppo Landing Page" {...field} />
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
                      placeholder="Descrivi il servizio..."
                      rows={3}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="default_price"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Prezzo Default (€)</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.01" min={0} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="is_recurring"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <FormLabel className="text-base">Servizio Ricorrente</FormLabel>
                    <FormDescription>
                      Attiva per servizi con pagamento periodico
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

            {isRecurring && (
              <FormField
                control={form.control}
                name="recurring_period"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Periodo Ricorrenza</FormLabel>
                    <Select 
                      onValueChange={field.onChange} 
                      value={field.value || undefined}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Seleziona periodo" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="mensile">Mensile</SelectItem>
                        <SelectItem value="annuale">Annuale</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <FormField
              control={form.control}
              name="is_active"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <FormLabel className="text-base">Attivo</FormLabel>
                    <FormDescription>
                      I servizi inattivi non saranno suggeriti nei preventivi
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

            <div className="flex justify-end gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Annulla
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {item ? "Salva Modifiche" : "Crea Servizio"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
