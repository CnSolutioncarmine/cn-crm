import { useState, useEffect, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon, Plus, Trash2 } from "lucide-react";
import { format, addDays } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { useClients } from "@/hooks/useClients";
import { useContracts } from "@/hooks/useContracts";
import {
  Invoice,
  InvoiceType,
  useCreateInvoice,
  useUpdateInvoice,
  useCreateInvoiceLine,
  useInvoiceLines,
  useDeleteInvoiceLine,
  LineType,
} from "@/hooks/useInvoices";
import { toast } from "sonner";

interface InvoiceFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice?: Invoice | null;
}

interface LineItem {
  id?: string;
  line_type: LineType;
  description: string;
  quantity: number;
  unit_price: number;
  discount_percent: number;
}

const invoiceTypes: { value: InvoiceType; label: string }[] = [
  { value: "canone", label: "Canone" },
  { value: "copie_extra", label: "Copie Extra" },
  { value: "intervento", label: "Intervento" },
  { value: "vendita", label: "Vendita" },
  { value: "misto", label: "Misto" },
];

const lineTypes: { value: LineType; label: string }[] = [
  { value: "canone", label: "Canone" },
  { value: "copie_bw", label: "Copie B/N" },
  { value: "copie_color", label: "Copie Colore" },
  { value: "intervento", label: "Intervento" },
  { value: "materiale", label: "Materiale" },
  { value: "prodotto", label: "Prodotto" },
  { value: "altro", label: "Altro" },
];

export function InvoiceFormDialog({
  open,
  onOpenChange,
  invoice,
}: InvoiceFormDialogProps) {
  const isEditing = !!invoice;
  const { data: clients = [] } = useClients();
  const { data: contracts = [] } = useContracts();
  const { data: existingLines = [] } = useInvoiceLines(invoice?.id || null);
  const createInvoice = useCreateInvoice();
  const updateInvoice = useUpdateInvoice();
  const createInvoiceLine = useCreateInvoiceLine();
  const deleteInvoiceLine = useDeleteInvoiceLine();

  const [formData, setFormData] = useState({
    client_id: "",
    contract_id: "",
    invoice_date: new Date(),
    due_date: addDays(new Date(), 30),
    invoice_type: "misto" as InvoiceType,
    vat_rate: 22,
    notes: "",
    internal_notes: "",
    period_start: null as Date | null,
    period_end: null as Date | null,
  });

  const [lines, setLines] = useState<LineItem[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const hasInitialized = useRef(false);

  // Initialize form when dialog opens
  useEffect(() => {
    if (!open) {
      hasInitialized.current = false;
      return;
    }
    
    if (hasInitialized.current) return;
    hasInitialized.current = true;

    if (invoice) {
      setFormData({
        client_id: invoice.client_id,
        contract_id: invoice.contract_id || "",
        invoice_date: new Date(invoice.invoice_date),
        due_date: new Date(invoice.due_date),
        invoice_type: (invoice.invoice_type as InvoiceType) || "canone",
        vat_rate: invoice.vat_rate,
        notes: invoice.notes || "",
        internal_notes: "",
        period_start: invoice.period_start ? new Date(invoice.period_start) : null,
        period_end: invoice.period_end ? new Date(invoice.period_end) : null,
      });
    } else {
      setFormData({
        client_id: "",
        contract_id: "",
        invoice_date: new Date(),
        due_date: addDays(new Date(), 30),
        invoice_type: "misto",
        vat_rate: 22,
        notes: "",
        internal_notes: "",
        period_start: null,
        period_end: null,
      });
      setLines([]);
    }
  }, [open, invoice]);

  // Update lines when existing lines are loaded (for editing)
  useEffect(() => {
    if (open && invoice && existingLines.length > 0 && lines.length === 0) {
      setLines(
        existingLines.map((l) => ({
          id: l.id,
          line_type: l.line_type,
          description: l.description,
          quantity: l.quantity,
          unit_price: l.unit_price,
          discount_percent: l.discount_percent,
        }))
      );
    }
  }, [open, invoice, existingLines]);

  // Filter contracts by selected client
  const filteredContracts = contracts.filter(
    (c) => c.client_id === formData.client_id && c.status === "attivo"
  );

  // Calculate totals
  const subtotal = lines.reduce((sum, line) => {
    const lineTotal = line.quantity * line.unit_price * (1 - line.discount_percent / 100);
    return sum + lineTotal;
  }, 0);
  const vatAmount = subtotal * (formData.vat_rate / 100);
  const total = subtotal + vatAmount;

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("it-IT", {
      style: "currency",
      currency: "EUR",
    }).format(amount);
  };

  const addLine = () => {
    setLines([
      ...lines,
      {
        line_type: "altro",
        description: "",
        quantity: 1,
        unit_price: 0,
        discount_percent: 0,
      },
    ]);
  };

  const updateLine = (index: number, field: keyof LineItem, value: any) => {
    const newLines = [...lines];
    newLines[index] = { ...newLines[index], [field]: value };
    setLines(newLines);
  };

  const removeLine = async (index: number) => {
    const line = lines[index];
    if (line.id && invoice) {
      await deleteInvoiceLine.mutateAsync({ id: line.id, invoiceId: invoice.id });
    }
    setLines(lines.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    if (!formData.client_id) {
      toast.error("Seleziona un cliente");
      return;
    }

    setIsSubmitting(true);
    try {
      let invoiceId = invoice?.id;

      if (isEditing) {
        await updateInvoice.mutateAsync({
          id: invoice!.id,
          client_id: formData.client_id,
          contract_id: formData.contract_id || null,
          invoice_date: format(formData.invoice_date, "yyyy-MM-dd"),
          due_date: format(formData.due_date, "yyyy-MM-dd"),
          invoice_type: formData.invoice_type,
          vat_rate: formData.vat_rate,
          notes: formData.notes || null,
          internal_notes: formData.internal_notes || null,
          period_start: formData.period_start
            ? format(formData.period_start, "yyyy-MM-dd")
            : null,
          period_end: formData.period_end
            ? format(formData.period_end, "yyyy-MM-dd")
            : null,
        });
      } else {
        const newInvoice = await createInvoice.mutateAsync({
          client_id: formData.client_id,
          contract_id: formData.contract_id || null,
          invoice_date: format(formData.invoice_date, "yyyy-MM-dd"),
          due_date: format(formData.due_date, "yyyy-MM-dd"),
          invoice_type: formData.invoice_type,
          vat_rate: formData.vat_rate,
          notes: formData.notes || null,
          internal_notes: formData.internal_notes || null,
          period_start: formData.period_start
            ? format(formData.period_start, "yyyy-MM-dd")
            : null,
          period_end: formData.period_end
            ? format(formData.period_end, "yyyy-MM-dd")
            : null,
        });
        invoiceId = newInvoice.id;
      }

      // Add new lines
      for (const line of lines) {
        if (!line.id && invoiceId) {
          await createInvoiceLine.mutateAsync({
            invoice_id: invoiceId,
            line_type: line.line_type,
            description: line.description,
            quantity: line.quantity,
            unit_price: line.unit_price,
            discount_percent: line.discount_percent,
          });
        }
      }

      onOpenChange(false);
    } catch (error) {
      console.error(error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Modifica Fattura" : "Nuova Fattura"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? `Modifica fattura ${(invoice as any)?.erp_document?.document_number || invoice?.invoice_number}`
              : "Compila i dati per creare una nuova fattura"}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Cliente e Contratto */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Cliente *</Label>
              <Select
                value={formData.client_id}
                onValueChange={(value) =>
                  setFormData({ ...formData, client_id: value, contract_id: "" })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleziona cliente" />
                </SelectTrigger>
                <SelectContent>
                  {clients.map((client) => (
                    <SelectItem key={client.id} value={client.id}>
                      {client.company_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Contratto</Label>
              <Select
                value={formData.contract_id || "none"}
                onValueChange={(value) =>
                  setFormData({ ...formData, contract_id: value === "none" ? "" : value })
                }
                disabled={!formData.client_id}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleziona contratto" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Nessun contratto</SelectItem>
                  {filteredContracts.map((contract) => (
                    <SelectItem key={contract.id} value={contract.id}>
                      {contract.contract_number}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Date e Tipo */}
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Data Fattura</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !formData.invoice_date && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {formData.invoice_date
                      ? format(formData.invoice_date, "dd/MM/yyyy")
                      : "Seleziona data"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={formData.invoice_date}
                    onSelect={(date) =>
                      date && setFormData({ ...formData, invoice_date: date })
                    }
                    locale={it}
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2">
              <Label>Scadenza Pagamento</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !formData.due_date && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {formData.due_date
                      ? format(formData.due_date, "dd/MM/yyyy")
                      : "Seleziona data"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={formData.due_date}
                    onSelect={(date) =>
                      date && setFormData({ ...formData, due_date: date })
                    }
                    locale={it}
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2">
              <Label>Tipo Fattura</Label>
              <Select
                value={formData.invoice_type}
                onValueChange={(value: InvoiceType) =>
                  setFormData({ ...formData, invoice_type: value })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {invoiceTypes.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Periodo di riferimento */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Periodo Da</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !formData.period_start && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {formData.period_start
                      ? format(formData.period_start, "dd/MM/yyyy")
                      : "Inizio periodo"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={formData.period_start || undefined}
                    onSelect={(date) =>
                      setFormData({ ...formData, period_start: date || null })
                    }
                    locale={it}
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2">
              <Label>Periodo A</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !formData.period_end && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {formData.period_end
                      ? format(formData.period_end, "dd/MM/yyyy")
                      : "Fine periodo"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={formData.period_end || undefined}
                    onSelect={(date) =>
                      setFormData({ ...formData, period_end: date || null })
                    }
                    locale={it}
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          <Separator />

          {/* Righe fattura */}
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <Label className="text-base">Righe Fattura</Label>
              <Button variant="outline" size="sm" onClick={addLine}>
                <Plus className="w-4 h-4 mr-2" />
                Aggiungi Riga
              </Button>
            </div>

            {lines.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground border rounded-lg">
                Nessuna riga. Clicca "Aggiungi Riga" per iniziare.
              </div>
            ) : (
              <div className="space-y-3">
                {lines.map((line, index) => (
                  <div
                    key={index}
                    className="grid grid-cols-12 gap-2 items-end p-3 border rounded-lg"
                  >
                    <div className="col-span-2">
                      <Label className="text-xs">Tipo</Label>
                      <Select
                        value={line.line_type}
                        onValueChange={(value: LineType) =>
                          updateLine(index, "line_type", value)
                        }
                      >
                        <SelectTrigger className="h-9">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {lineTypes.map((type) => (
                            <SelectItem key={type.value} value={type.value}>
                              {type.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="col-span-4">
                      <Label className="text-xs">Descrizione</Label>
                      <Input
                        value={line.description}
                        onChange={(e) =>
                          updateLine(index, "description", e.target.value)
                        }
                        className="h-9"
                      />
                    </div>
                    <div className="col-span-1">
                      <Label className="text-xs">Qtà</Label>
                      <Input
                        type="number"
                        value={line.quantity}
                        onChange={(e) =>
                          updateLine(index, "quantity", parseFloat(e.target.value) || 0)
                        }
                        className="h-9"
                      />
                    </div>
                    <div className="col-span-2">
                      <Label className="text-xs">Prezzo Unit.</Label>
                      <Input
                        type="number"
                        step="0.01"
                        value={line.unit_price}
                        onChange={(e) =>
                          updateLine(index, "unit_price", parseFloat(e.target.value) || 0)
                        }
                        className="h-9"
                      />
                    </div>
                    <div className="col-span-1">
                      <Label className="text-xs">Sconto %</Label>
                      <Input
                        type="number"
                        value={line.discount_percent}
                        onChange={(e) =>
                          updateLine(
                            index,
                            "discount_percent",
                            parseFloat(e.target.value) || 0
                          )
                        }
                        className="h-9"
                      />
                    </div>
                    <div className="col-span-1 text-right">
                      <Label className="text-xs">Totale</Label>
                      <p className="h-9 flex items-center justify-end font-medium">
                        {formatCurrency(
                          line.quantity *
                            line.unit_price *
                            (1 - line.discount_percent / 100)
                        )}
                      </p>
                    </div>
                    <div className="col-span-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-9"
                        onClick={() => removeLine(index)}
                      >
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Totali */}
          <div className="flex justify-end">
            <div className="w-64 space-y-2">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Imponibile:</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className="text-muted-foreground">IVA:</span>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    value={formData.vat_rate}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        vat_rate: parseFloat(e.target.value) || 0,
                      })
                    }
                    className="w-16 h-8 text-right"
                  />
                  <span>%</span>
                  <span className="w-20 text-right">{formatCurrency(vatAmount)}</span>
                </div>
              </div>
              <Separator />
              <div className="flex justify-between font-bold text-lg">
                <span>Totale:</span>
                <span>{formatCurrency(total)}</span>
              </div>
            </div>
          </div>

          <Separator />

          {/* Note */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Note (visibili in fattura)</Label>
              <Textarea
                value={formData.notes}
                onChange={(e) =>
                  setFormData({ ...formData, notes: e.target.value })
                }
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label>Note Interne</Label>
              <Textarea
                value={formData.internal_notes}
                onChange={(e) =>
                  setFormData({ ...formData, internal_notes: e.target.value })
                }
                rows={3}
              />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annulla
          </Button>
          <Button onClick={handleSubmit} disabled={isSubmitting}>
            {isSubmitting
              ? "Salvataggio..."
              : isEditing
              ? "Salva Modifiche"
              : "Crea Fattura"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
