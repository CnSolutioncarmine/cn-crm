import { useState, useEffect } from "react";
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
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import {
  CashFlowEntry,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  useCreateCashFlowEntry,
  useUpdateCashFlowEntry,
} from "@/hooks/useCashFlowEntries";

const formSchema = z.object({
  entry_type: z.enum(["income", "expense", "forecast"]),
  category: z.string().min(1, "Seleziona una categoria"),
  amount: z.coerce.number().positive("L'importo deve essere positivo"),
  entry_date: z.date(),
  description: z.string().optional(),
  is_recurring: z.boolean().default(false),
  recurring_period: z.enum(["monthly", "quarterly", "yearly"]).nullable().optional(),
});

type FormValues = z.infer<typeof formSchema>;

interface CashFlowEntryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entry?: CashFlowEntry | null;
  defaultType?: "income" | "expense";
}

export function CashFlowEntryDialog({
  open,
  onOpenChange,
  entry,
  defaultType = "expense",
}: CashFlowEntryDialogProps) {
  const createEntry = useCreateCashFlowEntry();
  const updateEntry = useUpdateCashFlowEntry();
  const isEditing = !!entry;

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      entry_type: defaultType,
      category: "",
      amount: 0,
      entry_date: new Date(),
      description: "",
      is_recurring: false,
      recurring_period: null,
    },
  });

  const entryType = form.watch("entry_type");
  const isRecurring = form.watch("is_recurring");

  useEffect(() => {
    if (entry) {
      form.reset({
        entry_type: entry.entry_type,
        category: entry.category,
        amount: Number(entry.amount),
        entry_date: new Date(entry.entry_date),
        description: entry.description || "",
        is_recurring: entry.is_recurring || false,
        recurring_period: entry.recurring_period,
      });
    } else {
      form.reset({
        entry_type: defaultType,
        category: "",
        amount: 0,
        entry_date: new Date(),
        description: "",
        is_recurring: false,
        recurring_period: null,
      });
    }
  }, [entry, defaultType, form, open]);

  const categories = entryType === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const onSubmit = async (values: FormValues) => {
    const data = {
      entry_type: values.entry_type,
      category: values.category,
      amount: values.amount,
      entry_date: format(values.entry_date, "yyyy-MM-dd"),
      description: values.description || null,
      is_recurring: values.is_recurring,
      recurring_period: values.is_recurring ? values.recurring_period : null,
      source_type: "manual" as const,
      source_id: null,
      company_id: null,
    };

    if (isEditing && entry) {
      await updateEntry.mutateAsync({ id: entry.id, ...data });
    } else {
      await createEntry.mutateAsync(data);
    }

    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md" isDirty={form.formState.isDirty}>
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Modifica Voce" : "Nuova Voce Cash Flow"}
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="entry_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tipo</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Seleziona tipo" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="expense">Uscita (Costo)</SelectItem>
                      <SelectItem value="income">Entrata</SelectItem>
                      <SelectItem value="forecast">Previsione</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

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
                      {categories.map((cat) => (
                        <SelectItem key={cat.value} value={cat.value}>
                          {cat.label}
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
              name="amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Importo (€)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="entry_date"
              render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel>Data</FormLabel>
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
                          {field.value ? (
                            format(field.value, "dd/MM/yyyy")
                          ) : (
                            <span>Seleziona data</span>
                          )}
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
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Descrizione (opzionale)</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Aggiungi una nota..."
                      className="resize-none"
                      rows={2}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="is_recurring"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-lg border p-3">
                  <div className="space-y-0.5">
                    <FormLabel className="text-base">Ricorrente</FormLabel>
                    <p className="text-sm text-muted-foreground">
                      Questa voce si ripete periodicamente
                    </p>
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
                    <FormLabel>Periodicità</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value || undefined}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Seleziona periodicità" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="monthly">Mensile</SelectItem>
                        <SelectItem value="quarterly">Trimestrale</SelectItem>
                        <SelectItem value="yearly">Annuale</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <div className="flex gap-2 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="flex-1"
              >
                Annulla
              </Button>
              <Button
                type="submit"
                className="flex-1"
                disabled={createEntry.isPending || updateEntry.isPending}
              >
                {isEditing ? "Salva" : "Aggiungi"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
