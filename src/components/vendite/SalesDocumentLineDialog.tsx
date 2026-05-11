import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  SalesDocumentLine,
  useCreateSalesDocumentLine,
  useUpdateSalesDocumentLine,
} from '@/hooks/useSalesDocuments';
import { useProducts } from '@/hooks/useProducts';
import { Search } from 'lucide-react';

const schema = z.object({
  line_type: z.enum(['product', 'service', 'description', 'discount', 'gift']),
  product_id: z.string().optional(),
  product_code: z.string().optional(),
  description: z.string().min(1, 'Descrizione obbligatoria'),
  quantity: z.coerce.number().min(0.0001),
  unit_of_measure: z.string().default('PZ'),
  unit_price: z.coerce.number().min(0),
  discount1_percent: z.coerce.number().min(0).max(100).default(0),
  discount2_percent: z.coerce.number().min(0).max(100).default(0),
  discount3_percent: z.coerce.number().min(0).max(100).default(0),
  discount4_percent: z.coerce.number().min(0).max(100).default(0),
  vat_rate: z.coerce.number().min(0).max(100).default(22),
  vat_code: z.string().optional(),
  is_gift: z.boolean().default(false),
  gift_vat_included: z.boolean().default(false),
  notes: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

interface SalesDocumentLineDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documentId: string;
  line: SalesDocumentLine | null;
  nextLineNumber: number;
}

const vatCodes = [
  { value: '', label: 'IVA ordinaria' },
  { value: 'N1', label: 'N1 - Escluse art. 15' },
  { value: 'N2', label: 'N2 - Non soggette' },
  { value: 'N3', label: 'N3 - Non imponibili' },
  { value: 'N4', label: 'N4 - Esenti' },
  { value: 'N5', label: 'N5 - Regime del margine' },
  { value: 'N6', label: 'N6 - Inversione contabile' },
  { value: 'N7', label: 'N7 - IVA assolta in altro stato UE' },
];

const unitOfMeasures = ['PZ', 'NR', 'KG', 'LT', 'MT', 'MQ', 'MC', 'H', 'GG', 'MESE'];

export function SalesDocumentLineDialog({
  open,
  onOpenChange,
  documentId,
  line,
  nextLineNumber,
}: SalesDocumentLineDialogProps) {
  const [productSearch, setProductSearch] = useState('');
  const { data: products = [] } = useProducts();
  const createLine = useCreateSalesDocumentLine();
  const updateLine = useUpdateSalesDocumentLine();

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      line_type: 'product',
      quantity: 1,
      unit_of_measure: 'PZ',
      unit_price: 0,
      discount1_percent: 0,
      discount2_percent: 0,
      discount3_percent: 0,
      discount4_percent: 0,
      vat_rate: 22,
      is_gift: false,
      gift_vat_included: false,
    },
  });

  useEffect(() => {
    if (line) {
      form.reset({
        line_type: line.line_type as any,
        product_id: line.product_id || undefined,
        product_code: line.product_code || undefined,
        description: line.description,
        quantity: line.quantity,
        unit_of_measure: line.unit_of_measure,
        unit_price: line.unit_price,
        discount1_percent: line.discount1_percent,
        discount2_percent: line.discount2_percent,
        discount3_percent: line.discount3_percent,
        discount4_percent: line.discount4_percent,
        vat_rate: line.vat_rate,
        vat_code: line.vat_code || undefined,
        is_gift: line.is_gift,
        gift_vat_included: line.gift_vat_included,
        notes: line.notes || undefined,
      });
    } else {
      form.reset({
        line_type: 'product',
        quantity: 1,
        unit_of_measure: 'PZ',
        unit_price: 0,
        discount1_percent: 0,
        discount2_percent: 0,
        discount3_percent: 0,
        discount4_percent: 0,
        vat_rate: 22,
        is_gift: false,
        gift_vat_included: false,
      });
    }
  }, [line, form]);

  const handleProductSelect = (productId: string) => {
    const product = products.find(p => p.id === productId);
    if (product) {
      form.setValue('product_id', product.id);
      form.setValue('product_code', product.sku);
      form.setValue('description', product.name);
      // form.setValue('unit_price', product.price || 0); // se esiste prezzo default
    }
  };

  const onSubmit = async (data: FormData) => {
    if (line) {
      await updateLine.mutateAsync({
        id: line.id,
        ...data,
      } as any);
    } else {
      await createLine.mutateAsync({
        document_id: documentId,
        line_number: nextLineNumber,
        description: data.description,
        quantity: data.quantity,
        unit_price: data.unit_price,
        line_type: data.line_type,
        product_id: data.product_id,
        product_code: data.product_code,
        unit_of_measure: data.unit_of_measure,
        discount1_percent: data.discount1_percent,
        discount2_percent: data.discount2_percent,
        discount3_percent: data.discount3_percent,
        discount4_percent: data.discount4_percent,
        vat_rate: data.vat_rate,
        vat_code: data.vat_code,
        is_gift: data.is_gift,
        gift_vat_included: data.gift_vat_included,
        notes: data.notes,
      });
    }
    onOpenChange(false);
  };

  const filteredProducts = products.filter(p =>
    p.name?.toLowerCase().includes(productSearch.toLowerCase()) ||
    p.sku?.toLowerCase().includes(productSearch.toLowerCase())
  );

  // Calcolo preview totale riga
  const values = form.watch();
  const calculateLineTotal = () => {
    let total = values.quantity * values.unit_price;
    total *= (1 - (values.discount1_percent || 0) / 100);
    total *= (1 - (values.discount2_percent || 0) / 100);
    total *= (1 - (values.discount3_percent || 0) / 100);
    total *= (1 - (values.discount4_percent || 0) / 100);
    return values.is_gift ? 0 : total;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{line ? 'Modifica Riga' : 'Nuova Riga'}</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <Tabs defaultValue="articolo" className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="articolo">Articolo</TabsTrigger>
                <TabsTrigger value="sconti">Sconti & IVA</TabsTrigger>
                <TabsTrigger value="opzioni">Opzioni</TabsTrigger>
              </TabsList>

              <TabsContent value="articolo" className="space-y-4">
                <FormField
                  control={form.control}
                  name="line_type"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Tipo Riga</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="product">Prodotto</SelectItem>
                          <SelectItem value="service">Servizio</SelectItem>
                          <SelectItem value="description">Riga descrittiva</SelectItem>
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )}
                />

                {/* Ricerca prodotto */}
                {(values.line_type === 'product' || values.line_type === 'service') && (
                  <div className="space-y-2">
                    <FormLabel>Cerca Prodotto</FormLabel>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Cerca per nome o codice..."
                        value={productSearch}
                        onChange={(e) => setProductSearch(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                    {productSearch && filteredProducts.length > 0 && (
                      <div className="border rounded-md max-h-40 overflow-y-auto">
                        {filteredProducts.slice(0, 10).map((product) => (
                          <div
                            key={product.id}
                            className="p-2 hover:bg-muted cursor-pointer"
                            onClick={() => {
                              handleProductSelect(product.id);
                              setProductSearch('');
                            }}
                          >
                            <span className="font-mono text-sm mr-2">[{product.sku}]</span>
                            {product.name}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-4 gap-4">
                  <FormField
                    control={form.control}
                    name="product_code"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Codice</FormLabel>
                        <FormControl>
                          <Input {...field} />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem className="col-span-3">
                        <FormLabel>Descrizione *</FormLabel>
                        <FormControl>
                          <Input {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-4 gap-4">
                  <FormField
                    control={form.control}
                    name="quantity"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Quantità</FormLabel>
                        <FormControl>
                          <Input type="number" step="0.0001" {...field} />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="unit_of_measure"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>U.M.</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {unitOfMeasures.map((um) => (
                              <SelectItem key={um} value={um}>
                                {um}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="unit_price"
                    render={({ field }) => (
                      <FormItem className="col-span-2">
                        <FormLabel>Prezzo Unitario €</FormLabel>
                        <FormControl>
                          <Input type="number" step="0.01" {...field} />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>
              </TabsContent>

              <TabsContent value="sconti" className="space-y-4">
                <div className="grid grid-cols-4 gap-4">
                  <FormField
                    control={form.control}
                    name="discount1_percent"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Sconto 1 %</FormLabel>
                        <FormControl>
                          <Input type="number" step="0.01" {...field} />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="discount2_percent"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Sconto 2 %</FormLabel>
                        <FormControl>
                          <Input type="number" step="0.01" {...field} />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="discount3_percent"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Sconto 3 %</FormLabel>
                        <FormControl>
                          <Input type="number" step="0.01" {...field} />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="discount4_percent"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Sconto 4 %</FormLabel>
                        <FormControl>
                          <Input type="number" step="0.01" {...field} />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="vat_rate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Aliquota IVA %</FormLabel>
                        <FormControl>
                          <Input type="number" step="0.01" {...field} />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="vat_code"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Natura IVA</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || ''}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Seleziona natura" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {vatCodes.map((code) => (
                              <SelectItem key={code.value || 'none'} value={code.value || 'none'}>
                                {code.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )}
                  />
                </div>
              </TabsContent>

              <TabsContent value="opzioni" className="space-y-4">
                <FormField
                  control={form.control}
                  name="is_gift"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between rounded-lg border p-4">
                      <div>
                        <FormLabel className="text-base">Omaggio</FormLabel>
                        <p className="text-sm text-muted-foreground">
                          Questa riga è un omaggio (totale a 0)
                        </p>
                      </div>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />

                {values.is_gift && (
                  <FormField
                    control={form.control}
                    name="gift_vat_included"
                    render={({ field }) => (
                      <FormItem className="flex items-center justify-between rounded-lg border p-4">
                        <div>
                          <FormLabel className="text-base">IVA omaggio inclusa</FormLabel>
                          <p className="text-sm text-muted-foreground">
                            L'IVA dell'omaggio è a carico dell'azienda
                          </p>
                        </div>
                        <FormControl>
                          <Switch checked={field.value} onCheckedChange={field.onChange} />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                )}

                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Note Riga</FormLabel>
                      <FormControl>
                        <Textarea rows={3} {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </TabsContent>
            </Tabs>

            {/* Preview totale */}
            <div className="border-t pt-4">
              <div className="flex justify-between items-center text-lg font-semibold">
                <span>Totale Riga</span>
                <span>
                  {new Intl.NumberFormat('it-IT', {
                    style: 'currency',
                    currency: 'EUR',
                  }).format(calculateLineTotal())}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Annulla
              </Button>
              <Button type="submit" disabled={createLine.isPending || updateLine.isPending}>
                {line ? 'Salva Modifiche' : 'Aggiungi'}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
