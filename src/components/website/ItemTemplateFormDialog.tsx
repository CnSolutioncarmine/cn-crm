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
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useCreateWebsiteQuoteItemTemplate,
  useUpdateWebsiteQuoteItemTemplate,
  WebsiteQuoteItemTemplate,
  CATEGORY_CONFIG,
} from "@/hooks/useWebsiteQuoteItemTemplates";

const formSchema = z.object({
  category: z.string().min(1, "Categoria obbligatoria"),
  name: z.string().min(1, "Nome obbligatorio"),
  description: z.string().optional(),
  unit_price: z.coerce.number().min(0, "Prezzo non valido"),
  is_recurring: z.boolean().default(false),
  recurring_period: z.enum(["mensile", "annuale"]).nullable().optional(),
  is_active: z.boolean().default(true),
});

type FormValues = z.infer<typeof formSchema>;

interface ItemTemplateFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  template?: WebsiteQuoteItemTemplate | null;
}

export function ItemTemplateFormDialog({
  open,
  onOpenChange,
  template,
}: ItemTemplateFormDialogProps) {
  const createMutation = useCreateWebsiteQuoteItemTemplate();
  const updateMutation = useUpdateWebsiteQuoteItemTemplate();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      category: template?.category || "altro",
      name: template?.name || "",
      description: template?.description || "",
      unit_price: template?.unit_price || 0,
      is_recurring: template?.is_recurring || false,
      recurring_period: template?.recurring_period || null,
      is_active: template?.is_active ?? true,
    },
  });

  const isRecurring = form.watch("is_recurring");

  const onSubmit = async (values: FormValues) => {
    const data = {
      ...values,
      category: values.category as any,
      recurring_period: values.is_recurring ? values.recurring_period : null,
    };

    if (template) {
      await updateMutation.mutateAsync({ id: template.id, ...data } as any);
    } else {
      await createMutation.mutateAsync(data as any);
    }

    onOpenChange(false);
    form.reset();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md p-4 md:p-6">
        <DialogHeader>
          <DialogTitle className="text-base md:text-lg">
            {template ? "Modifica Template Voce" : "Nuovo Template Voce"}
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="category"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs md:text-sm">Categoria</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger className="text-xs md:text-sm">
                        <SelectValue placeholder="Seleziona categoria" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {Object.entries(CATEGORY_CONFIG).map(([key, config]) => (
                        <SelectItem key={key} value={key} className="text-xs md:text-sm">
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
                  <FormLabel className="text-xs md:text-sm">Nome</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="es. Sviluppo homepage" className="text-xs md:text-sm" />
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
                  <FormLabel className="text-xs md:text-sm">Descrizione</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      placeholder="Descrizione del servizio..."
                      rows={2}
                      className="text-xs md:text-sm"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="unit_price"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs md:text-sm">Prezzo (€)</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="number"
                      step="0.01"
                      min="0"
                      className="text-xs md:text-sm"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="is_recurring"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between rounded-lg border p-3">
                    <FormLabel className="text-xs md:text-sm">Ricorrente</FormLabel>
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
                      <FormLabel className="text-xs md:text-sm">Periodo</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        defaultValue={field.value || undefined}
                      >
                        <FormControl>
                          <SelectTrigger className="text-xs md:text-sm">
                            <SelectValue placeholder="Seleziona" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="mensile" className="text-xs md:text-sm">Mensile</SelectItem>
                          <SelectItem value="annuale" className="text-xs md:text-sm">Annuale</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
            </div>

            <FormField
              control={form.control}
              name="is_active"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-lg border p-3">
                  <FormLabel className="text-xs md:text-sm">Attivo</FormLabel>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="text-xs md:text-sm"
              >
                Annulla
              </Button>
              <Button
                type="submit"
                disabled={createMutation.isPending || updateMutation.isPending}
                className="text-xs md:text-sm"
              >
                {template ? "Salva" : "Crea"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
