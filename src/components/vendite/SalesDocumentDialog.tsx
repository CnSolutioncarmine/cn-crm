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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useClients } from '@/hooks/useClients';
import { useSalesAgents } from '@/hooks/useSalesAgents';
import { usePriceLists } from '@/hooks/usePriceLists';
import { useCreateSalesDocument, DocumentType } from '@/hooks/useSalesDocuments';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';

const schema = z.object({
  client_id: z.string().min(1, 'Seleziona un cliente'),
  document_date: z.string(),
  agent_id: z.string().optional(),
  price_list_id: z.string().optional(),
  payment_terms: z.string().optional(),
  payment_method: z.string().optional(),
  valid_until: z.string().optional(),
  expected_delivery: z.string().optional(),
  discount1_percent: z.coerce.number().min(0).max(100).optional(),
  discount2_percent: z.coerce.number().min(0).max(100).optional(),
  discount3_percent: z.coerce.number().min(0).max(100).optional(),
  notes: z.string().optional(),
  internal_notes: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

interface SalesDocumentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documentType: DocumentType;
}

const documentTypeLabels: Record<DocumentType, string> = {
  preventivo: 'Preventivo',
  ordine: 'Ordine',
  ddt: 'DDT',
  fattura: 'Fattura',
};

const paymentMethods = [
  { value: 'bonifico', label: 'Bonifico Bancario' },
  { value: 'riba', label: 'RiBa' },
  { value: 'contanti', label: 'Contanti' },
  { value: 'carta', label: 'Carta di Credito' },
  { value: 'assegno', label: 'Assegno' },
];

const paymentTerms = [
  { value: 'immediato', label: 'Immediato' },
  { value: '30gg', label: '30 giorni' },
  { value: '30gg_dffm', label: '30 gg DFFM' },
  { value: '60gg', label: '60 giorni' },
  { value: '60gg_dffm', label: '60 gg DFFM' },
  { value: '90gg', label: '90 giorni' },
  { value: 'custom', label: 'Personalizzato' },
];

export function SalesDocumentDialog({ open, onOpenChange, documentType }: SalesDocumentDialogProps) {
  const navigate = useNavigate();
  const { data: clients = [] } = useClients();
  const { data: agents = [] } = useSalesAgents();
  const { data: priceLists = [] } = usePriceLists();
  const createDocument = useCreateSalesDocument();

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      document_date: format(new Date(), 'yyyy-MM-dd'),
      discount1_percent: 0,
      discount2_percent: 0,
      discount3_percent: 0,
    },
  });

  const onSubmit = async (data: FormData) => {
    const result = await createDocument.mutateAsync({
      client_id: data.client_id,
      document_type: documentType,
      document_date: data.document_date,
      agent_id: data.agent_id,
      price_list_id: data.price_list_id,
      payment_terms: data.payment_terms,
      payment_method: data.payment_method,
      valid_until: data.valid_until,
      expected_delivery: data.expected_delivery,
      discount1_percent: data.discount1_percent,
      discount2_percent: data.discount2_percent,
      discount3_percent: data.discount3_percent,
      notes: data.notes,
      internal_notes: data.internal_notes,
    });
    
    onOpenChange(false);
    form.reset();
    
    // Naviga al documento per aggiungere le righe
    navigate(`/vendite/${result.id}/edit`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Nuovo {documentTypeLabels[documentType]}</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="client_id"
                render={({ field }) => (
                  <FormItem className="col-span-2">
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

              <FormField
                control={form.control}
                name="document_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Data Documento</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {documentType === 'preventivo' && (
                <FormField
                  control={form.control}
                  name="valid_until"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Validità Fino A</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              {documentType === 'ordine' && (
                <FormField
                  control={form.control}
                  name="expected_delivery"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Data Consegna Prevista</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              <FormField
                control={form.control}
                name="agent_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Agente</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Nessun agente" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {agents.map((agent) => (
                          <SelectItem key={agent.id} value={agent.id}>
                            {agent.name} ({agent.agent_code})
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
                name="price_list_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Listino</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Listino base" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {priceLists.map((list) => (
                          <SelectItem key={list.id} value={list.id}>
                            {list.name} ({list.code})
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
                name="payment_method"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Metodo Pagamento</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Seleziona" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {paymentMethods.map((method) => (
                          <SelectItem key={method.value} value={method.value}>
                            {method.label}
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
                name="payment_terms"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Termini Pagamento</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Seleziona" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {paymentTerms.map((term) => (
                          <SelectItem key={term.value} value={term.value}>
                            {term.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Sconti a cascata */}
            <div className="border rounded-lg p-4 space-y-4">
              <h4 className="font-medium">Sconti Documento</h4>
              <div className="grid grid-cols-3 gap-4">
                <FormField
                  control={form.control}
                  name="discount1_percent"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Sconto 1 %</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.01" min="0" max="100" {...field} />
                      </FormControl>
                      <FormMessage />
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
                        <Input type="number" step="0.01" min="0" max="100" {...field} />
                      </FormControl>
                      <FormMessage />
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
                        <Input type="number" step="0.01" min="0" max="100" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Note (visibili in stampa)</FormLabel>
                  <FormControl>
                    <Textarea rows={2} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="internal_notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Note Interne</FormLabel>
                  <FormControl>
                    <Textarea rows={2} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Annulla
              </Button>
              <Button type="submit" disabled={createDocument.isPending}>
                {createDocument.isPending ? 'Creazione...' : 'Crea e Aggiungi Righe'}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
