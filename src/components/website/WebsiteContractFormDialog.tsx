import { useEffect, useState } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { useClients } from "@/hooks/useClients";
import { useWebsiteQuotes, type WebsiteQuote } from "@/hooks/useWebsiteQuotes";
import {
  useCreateWebsiteContract,
  useUpdateWebsiteContract,
  ASSISTANCE_TYPE_CONFIG,
  type WebsiteContract,
  type AssistanceType,
  type AssistancePeriod,
} from "@/hooks/useWebsiteContracts";

const formSchema = z.object({
  client_id: z.string().min(1, "Seleziona un cliente"),
  quote_id: z.string().optional(),
  contract_type: z.enum(["sviluppo_assistenza", "solo_assistenza"]),
  website_price: z.coerce.number().min(0),
  first_year_assistance_price: z.coerce.number().min(0),
  annual_assistance_price: z.coerce.number().min(0),
  hosting_annual_price: z.coerce.number().min(0),
  payment_deposit_percent: z.coerce.number().min(0).max(100),
  payment_mockup_percent: z.coerce.number().min(0).max(100),
  payment_final_percent: z.coerce.number().min(0).max(100),
  assistance_type: z.enum(["relax", "top", "relax_plus", "advanced"]).optional(),
  assistance_period: z.enum(["mensile", "annuale"]),
  estimated_days: z.coerce.number().min(1),
  max_days: z.coerce.number().min(1),
  notes: z.string().optional(),
  special_terms: z.string().optional(),
});

type FormData = z.infer<typeof formSchema>;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contract?: WebsiteContract | null;
  preselectedQuote?: WebsiteQuote | null;
}

export function WebsiteContractFormDialog({
  open,
  onOpenChange,
  contract,
  preselectedQuote,
}: Props) {
  const { data: clients = [] } = useClients();
  const { data: quotes = [] } = useWebsiteQuotes();
  const createContract = useCreateWebsiteContract();
  const updateContract = useUpdateWebsiteContract();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      client_id: "",
      quote_id: "",
      contract_type: "sviluppo_assistenza",
      website_price: 0,
      first_year_assistance_price: 0,
      annual_assistance_price: 0,
      hosting_annual_price: 0,
      payment_deposit_percent: 30,
      payment_mockup_percent: 40,
      payment_final_percent: 30,
      assistance_type: undefined,
      assistance_period: "annuale",
      estimated_days: 60,
      max_days: 75,
      notes: "",
      special_terms: "",
    },
  });

  const isEditing = !!contract;
  const selectedClientId = form.watch("client_id");
  const contractType = form.watch("contract_type");

  // Filter quotes for selected client
  const clientQuotes = quotes.filter(
    (q) => q.client_id === selectedClientId && q.status === "accettato"
  );

  useEffect(() => {
    if (contract) {
      form.reset({
        client_id: contract.client_id,
        quote_id: contract.quote_id || "",
        contract_type: contract.contract_type,
        website_price: contract.website_price,
        first_year_assistance_price: contract.first_year_assistance_price,
        annual_assistance_price: contract.annual_assistance_price,
        hosting_annual_price: contract.hosting_annual_price,
        payment_deposit_percent: contract.payment_deposit_percent,
        payment_mockup_percent: contract.payment_mockup_percent,
        payment_final_percent: contract.payment_final_percent,
        assistance_type: contract.assistance_type || undefined,
        assistance_period: contract.assistance_period,
        estimated_days: contract.estimated_days,
        max_days: contract.max_days,
        notes: contract.notes || "",
        special_terms: contract.special_terms || "",
      });
    } else if (preselectedQuote) {
      form.reset({
        client_id: preselectedQuote.client_id,
        quote_id: preselectedQuote.id,
        contract_type: "sviluppo_assistenza",
        website_price: Number(preselectedQuote.price),
        first_year_assistance_price: 0,
        annual_assistance_price: 0,
        hosting_annual_price: 620,
        payment_deposit_percent: 30,
        payment_mockup_percent: 40,
        payment_final_percent: 30,
        assistance_type: undefined,
        assistance_period: "annuale",
        estimated_days: 60,
        max_days: 75,
        notes: "",
        special_terms: "",
      });
    } else {
      form.reset({
        client_id: "",
        quote_id: "",
        contract_type: "sviluppo_assistenza",
        website_price: 0,
        first_year_assistance_price: 0,
        annual_assistance_price: 0,
        hosting_annual_price: 0,
        payment_deposit_percent: 30,
        payment_mockup_percent: 40,
        payment_final_percent: 30,
        assistance_type: undefined,
        assistance_period: "annuale",
        estimated_days: 60,
        max_days: 75,
        notes: "",
        special_terms: "",
      });
    }
  }, [contract, preselectedQuote, open, form]);

  const onSubmit = async (data: FormData) => {
    setIsSubmitting(true);
    try {
      if (isEditing && contract) {
        await updateContract.mutateAsync({
          id: contract.id,
          ...data,
          quote_id: data.quote_id || null,
          assistance_type: data.assistance_type || null,
        });
      } else {
        await createContract.mutateAsync({
          client_id: data.client_id,
          quote_id: data.quote_id || undefined,
          contract_type: data.contract_type,
          website_price: data.website_price,
          first_year_assistance_price: data.first_year_assistance_price,
          annual_assistance_price: data.annual_assistance_price,
          hosting_annual_price: data.hosting_annual_price,
          payment_deposit_percent: data.payment_deposit_percent,
          payment_mockup_percent: data.payment_mockup_percent,
          payment_final_percent: data.payment_final_percent,
          assistance_type: data.assistance_type as AssistanceType | undefined,
          assistance_period: data.assistance_period as AssistancePeriod,
          estimated_days: data.estimated_days,
          max_days: data.max_days,
          notes: data.notes,
          special_terms: data.special_terms,
        });
      }
      onOpenChange(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle quote selection
  const handleQuoteChange = (quoteId: string) => {
    form.setValue("quote_id", quoteId);
    const selectedQuote = quotes.find((q) => q.id === quoteId);
    if (selectedQuote) {
      form.setValue("website_price", Number(selectedQuote.price));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Modifica Contratto" : "Nuovo Contratto Sito Web"}
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {/* Client Selection */}
            <FormField
              control={form.control}
              name="client_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Cliente *</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Seleziona cliente" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {clients.map((client) => (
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

            {/* Quote Selection */}
            {selectedClientId && clientQuotes.length > 0 && (
              <FormField
                control={form.control}
                name="quote_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Preventivo Collegato</FormLabel>
                    <Select
                      onValueChange={handleQuoteChange}
                      value={field.value}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Seleziona preventivo (opzionale)" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {clientQuotes.map((quote) => (
                          <SelectItem key={quote.id} value={quote.id}>
                            {quote.quote_number} - €
                            {Number(quote.price).toLocaleString("it-IT")}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {/* Contract Type */}
            <FormField
              control={form.control}
              name="contract_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tipo Contratto *</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="sviluppo_assistenza">
                        Sviluppo + Assistenza
                      </SelectItem>
                      <SelectItem value="solo_assistenza">
                        Solo Assistenza
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Website Price - only for development contracts */}
            {contractType === "sviluppo_assistenza" && (
              <>
                <FormField
                  control={form.control}
                  name="website_price"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Prezzo Sviluppo Sito (€)</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.01" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Payment Plan */}
                <div className="grid grid-cols-3 gap-4">
                  <FormField
                    control={form.control}
                    name="payment_deposit_percent"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Acconto (%)</FormLabel>
                        <FormControl>
                          <Input type="number" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="payment_mockup_percent"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Mockup (%)</FormLabel>
                        <FormControl>
                          <Input type="number" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="payment_final_percent"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Saldo (%)</FormLabel>
                        <FormControl>
                          <Input type="number" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {/* Timeline */}
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="estimated_days"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Giorni Stimati</FormLabel>
                        <FormControl>
                          <Input type="number" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="max_days"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Giorni Massimi</FormLabel>
                        <FormControl>
                          <Input type="number" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </>
            )}

            {/* Assistance Type */}
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="assistance_type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tipo Assistenza</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value || ""}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Seleziona tipo" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {Object.entries(ASSISTANCE_TYPE_CONFIG).map(
                          ([key, config]) => (
                            <SelectItem key={key} value={key}>
                              {config.label}
                            </SelectItem>
                          )
                        )}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="assistance_period"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Periodo Fatturazione</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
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
            </div>

            {/* Assistance Prices */}
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="first_year_assistance_price"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Assistenza Primo Anno (€)</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="annual_assistance_price"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Assistenza Annuale Successiva (€)</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Hosting Price */}
            <FormField
              control={form.control}
              name="hosting_annual_price"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Hosting Annuale (€)</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.01" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Notes */}
            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Note</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Special Terms */}
            <FormField
              control={form.control}
              name="special_terms"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Termini Speciali</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Actions */}
            <div className="flex justify-end gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Annulla
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {isEditing ? "Salva Modifiche" : "Crea Contratto"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
