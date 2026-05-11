import { useState, useEffect } from "react";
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
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useClients } from "@/hooks/useClients";
import { useCreateWebsiteQuote, useUpdateWebsiteQuote, type WebsiteQuote } from "@/hooks/useWebsiteQuotes";
import { useWebsiteQuoteItems } from "@/hooks/useWebsiteQuoteItems";
import { Loader2, FileText, ListOrdered, Info, Package } from "lucide-react";
import { WebsiteQuoteItemsList } from "./WebsiteQuoteItemsList";
import { ImportTemplatesDialog } from "./ImportTemplatesDialog";

const formSchema = z.object({
  client_id: z.string().min(1, "Seleziona un cliente"),
  website_type: z.enum(["vetrina", "ecommerce", "landing_page", "portale_custom", "marketing", "ads", "social_media", "hosting", "dominio", "seo", "email_marketing"]),
  package: z.enum(["base", "advanced", "premium"]),
  pages_included: z.coerce.number().optional().nullable(),
  estimated_days: z.coerce.number().optional(),
  price: z.coerce.number().min(0),
  annual_fee: z.coerce.number().optional(),
  technical_notes: z.string().optional(),
  valid_until: z.string().optional(),
  features: z.object({
    blog: z.boolean().optional(),
    ecommerce: z.boolean().optional(),
    area_riservata: z.boolean().optional(),
    multilingua: z.boolean().optional(),
    seo_base: z.boolean().optional(),
    gdpr_cookie: z.boolean().optional(),
  }),
});

type FormData = z.infer<typeof formSchema>;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  quote?: WebsiteQuote | null;
}

const websiteTypes = [
  // Siti Web
  { value: "vetrina", label: "Sito Vetrina", group: "Web" },
  { value: "ecommerce", label: "E-Commerce", group: "Web" },
  { value: "landing_page", label: "Landing Page", group: "Web" },
  { value: "portale_custom", label: "Portale Custom", group: "Web" },
  // Marketing
  { value: "marketing", label: "Servizi Marketing", group: "Marketing" },
  { value: "ads", label: "Sponsorizzate / Ads", group: "Marketing" },
  { value: "social_media", label: "Gestione Social Media", group: "Marketing" },
  { value: "email_marketing", label: "Email Marketing", group: "Marketing" },
  // Altri Servizi
  { value: "hosting", label: "Hosting", group: "Servizi" },
  { value: "dominio", label: "Gestione Domini", group: "Servizi" },
  { value: "seo", label: "Servizi SEO", group: "Servizi" },
];

// Tipi che richiedono "pagine incluse"
const webTypes = ["vetrina", "ecommerce", "landing_page", "portale_custom"];

const packages = [
  { value: "base", label: "Base" },
  { value: "advanced", label: "Advanced" },
  { value: "premium", label: "Premium" },
];

const featuresList = [
  { key: "blog", label: "Blog" },
  { key: "ecommerce", label: "E-Commerce" },
  { key: "area_riservata", label: "Area Riservata" },
  { key: "multilingua", label: "Multilingua" },
  { key: "seo_base", label: "SEO Base" },
  { key: "gdpr_cookie", label: "GDPR / Cookie" },
];

export function WebsiteQuoteFormDialog({ open, onOpenChange, quote }: Props) {
  const { data: clients = [] } = useClients();
  const createQuote = useCreateWebsiteQuote();
  const updateQuote = useUpdateWebsiteQuote();
  const { data: quoteItems } = useWebsiteQuoteItems(quote?.id);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("info");
  const [importDialogOpen, setImportDialogOpen] = useState(false);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      client_id: "",
      website_type: "vetrina",
      package: "base",
        pages_included: null,
      estimated_days: 30,
      price: 0,
      annual_fee: 0,
      technical_notes: "",
      valid_until: "",
      features: {
        blog: false,
        ecommerce: false,
        area_riservata: false,
        multilingua: false,
        seo_base: true,
        gdpr_cookie: true,
      },
    },
  });

  useEffect(() => {
    if (quote) {
      form.reset({
        client_id: quote.client_id,
        website_type: quote.website_type,
        package: quote.package,
        pages_included: quote.pages_included,
        estimated_days: quote.estimated_days || 30,
        price: quote.price,
        annual_fee: quote.annual_fee ? Math.round(quote.annual_fee / 12) : 0,
        technical_notes: quote.technical_notes || "",
        valid_until: quote.valid_until || "",
        features: quote.features || {},
      });
    } else {
      form.reset({
        client_id: "",
        website_type: "vetrina",
        package: "base",
        pages_included: null,
        estimated_days: 30,
        price: 0,
        annual_fee: 0,
        technical_notes: "",
        valid_until: "",
        features: {
          blog: false,
          ecommerce: false,
          area_riservata: false,
          multilingua: false,
          seo_base: true,
          gdpr_cookie: true,
        },
      });
    }
    setActiveTab("info");
  }, [quote, form, open]);

  const onSubmit = async (data: FormData) => {
    setIsSubmitting(true);
    try {
      const annualFeeForDb = (data.annual_fee || 0) * 12;
      if (quote) {
        await updateQuote.mutateAsync({
          id: quote.id,
          ...data,
          annual_fee: annualFeeForDb,
        });
      } else {
        await createQuote.mutateAsync({
          client_id: data.client_id,
          website_type: data.website_type,
          package: data.package,
          pages_included: data.pages_included,
          price: data.price,
          estimated_days: data.estimated_days,
          annual_fee: annualFeeForDb,
          technical_notes: data.technical_notes,
          valid_until: data.valid_until,
          features: data.features,
        });
      }
      onOpenChange(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const itemsCount = quoteItems?.length || 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col p-4 md:p-6">
        <DialogHeader>
          <DialogTitle className="text-base md:text-lg">
            {quote ? "Modifica Preventivo" : "Nuovo Preventivo Sito Web"}
          </DialogTitle>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col overflow-hidden">
          <TabsList className="grid w-full grid-cols-2 mb-4">
            <TabsTrigger value="info" className="gap-1 md:gap-2 text-xs md:text-sm">
              <FileText className="h-3 w-3 md:h-4 md:w-4" />
              <span className="hidden sm:inline">Preventivo</span>
              <span className="sm:hidden">Info</span>
            </TabsTrigger>
            <TabsTrigger 
              value="items" 
              disabled={!quote?.id}
              className="gap-1 md:gap-2 text-xs md:text-sm"
            >
              <ListOrdered className="h-3 w-3 md:h-4 md:w-4" />
              Voci {quote?.id && `(${itemsCount})`}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="info" className="flex-1 overflow-y-auto mt-0 pr-1">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                {/* Client Selection */}
                <FormField
                  control={form.control}
                  name="client_id"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Cliente</FormLabel>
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Website Type */}
                  <FormField
                    control={form.control}
                    name="website_type"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Tipo Sito</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">Web</div>
                            {websiteTypes.filter(t => t.group === "Web").map((type) => (
                              <SelectItem key={type.value} value={type.value}>
                                {type.label}
                              </SelectItem>
                            ))}
                            <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground mt-1">Marketing</div>
                            {websiteTypes.filter(t => t.group === "Marketing").map((type) => (
                              <SelectItem key={type.value} value={type.value}>
                                {type.label}
                              </SelectItem>
                            ))}
                            <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground mt-1">Servizi</div>
                            {websiteTypes.filter(t => t.group === "Servizi").map((type) => (
                              <SelectItem key={type.value} value={type.value}>
                                {type.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Package */}
                  <FormField
                    control={form.control}
                    name="package"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Pacchetto</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {packages.map((pkg) => (
                              <SelectItem key={pkg.value} value={pkg.value}>
                                {pkg.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className={`grid grid-cols-1 gap-4 ${webTypes.includes(form.watch("website_type")) ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
                  {/* Pages Included - only for web types */}
                  {webTypes.includes(form.watch("website_type")) && (
                    <FormField
                      control={form.control}
                      name="pages_included"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Pagine Incluse</FormLabel>
                          <FormControl>
                            <Input type="number" min={1} {...field} value={field.value ?? ""} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}

                  {/* Estimated Days */}
                  <FormField
                    control={form.control}
                    name="estimated_days"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Giorni Stimati</FormLabel>
                        <FormControl>
                          <Input type="number" min={1} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Valid Until */}
                  <FormField
                    control={form.control}
                    name="valid_until"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Valido Fino Al</FormLabel>
                        <FormControl>
                          <Input type="date" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {/* Features */}
                <div className="space-y-3">
                  <FormLabel>Funzionalità Incluse</FormLabel>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 md:gap-3">
                    {featuresList.map((feature) => (
                      <FormField
                        key={feature.key}
                        control={form.control}
                        name={`features.${feature.key as keyof FormData["features"]}`}
                        render={({ field }) => (
                          <FormItem className="flex items-center space-x-2 space-y-0">
                            <FormControl>
                              <Checkbox
                                checked={field.value}
                                onCheckedChange={field.onChange}
                              />
                            </FormControl>
                            <FormLabel className="font-normal cursor-pointer text-xs md:text-sm">
                              {feature.label}
                            </FormLabel>
                          </FormItem>
                        )}
                      />
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Price */}
                  <FormField
                    control={form.control}
                    name="price"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Prezzo (€)</FormLabel>
                        <FormControl>
                          <Input type="number" step="0.01" min={0} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Monthly Fee */}
                  <FormField
                    control={form.control}
                    name="annual_fee"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Canone Mensile (€ + IVA)</FormLabel>
                        <FormControl>
                          <Input type="number" step="0.01" min={0} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {/* Technical Notes */}
                <FormField
                  control={form.control}
                  name="technical_notes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Note Tecniche</FormLabel>
                      <FormControl>
                        <Textarea rows={3} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {!quote?.id && (
                  <div className="flex items-start gap-2 p-3 bg-muted/50 rounded-lg">
                    <Info className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                    <p className="text-xs md:text-sm text-muted-foreground">
                      Salva il preventivo per poter aggiungere le voci dettagliate nella scheda "Voci"
                    </p>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onOpenChange(false)}
                    className="text-xs md:text-sm"
                  >
                    Annulla
                  </Button>
                  <Button type="submit" disabled={isSubmitting} className="text-xs md:text-sm">
                    {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {quote ? "Salva Modifiche" : "Crea Preventivo"}
                  </Button>
                </div>
              </form>
            </Form>
          </TabsContent>

          <TabsContent value="items" className="flex-1 overflow-hidden mt-0">
            {quote?.id ? (
              <div className="h-full overflow-y-auto space-y-4">
                <Button 
                  variant="outline" 
                  onClick={() => setImportDialogOpen(true)}
                  className="w-full sm:w-auto"
                >
                  <Package className="mr-2 h-4 w-4" />
                  Importa da Template
                </Button>
                <WebsiteQuoteItemsList quoteId={quote.id} readOnly={false} />
                <ImportTemplatesDialog
                  open={importDialogOpen}
                  onOpenChange={setImportDialogOpen}
                  quoteId={quote.id}
                />
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-48 text-center p-4">
                <Info className="h-10 w-10 text-muted-foreground mb-3" />
                <p className="text-sm text-muted-foreground">
                  Salva prima il preventivo per poter gestire le voci
                </p>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
