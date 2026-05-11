import { useState, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Camera, Loader2, Receipt, ImageIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { uploadReceipt } from "@/lib/receiptStorage";
import { toast } from "sonner";

interface TecnicoPostClosureExpenseProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeId: string;
  clientId?: string;
  ticketSubject?: string;
}

const EXPENSE_TYPES = [
  { value: "carburante", label: "🛢️ Carburante" },
  { value: "autostrada", label: "🛣️ Autostrada / Pedaggio" },
  { value: "vitto", label: "🍽️ Vitto" },
  { value: "alloggio", label: "🏨 Alloggio" },
  { value: "trasporto", label: "🚗 Trasporto" },
  { value: "altro", label: "📋 Altro" },
];

export function TecnicoPostClosureExpense({
  open,
  onOpenChange,
  employeeId,
  clientId,
  ticketSubject,
}: TecnicoPostClosureExpenseProps) {
  const [expenseType, setExpenseType] = useState("vitto");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setReceiptFile(file);
      const reader = new FileReader();
      reader.onloadend = () => setReceiptPreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleSave = async () => {
    if (!receiptFile) {
      toast.error("La foto dello scontrino è obbligatoria");
      return;
    }
    if (!amount || parseFloat(amount) <= 0) {
      toast.error("Inserisci un importo valido");
      return;
    }

    setSaving(true);
    try {
      // 1. Create expense report (status = inviata = pending validation)
      const { data: report, error: reportError } = await supabase
        .from("expense_reports")
        .insert({
          employee_id: employeeId,
          description: ticketSubject
            ? `Spesa per intervento: ${ticketSubject}`
            : "Nota spese da intervento",
          report_date: new Date().toISOString().split("T")[0],
          status: "inviata",
          client_id: clientId || null,
        })
        .select()
        .single();

      if (reportError) throw reportError;

      // 2. Create expense item
      const { data: item, error: itemError } = await supabase
        .from("expense_items")
        .insert([{
          expense_report_id: report.id,
          expense_type: expenseType as "alloggio" | "altro" | "autostrada" | "carburante" | "trasporto" | "vitto",
          amount: parseFloat(amount),
          expense_date: new Date().toISOString().split("T")[0],
          description: description || null,
        }])
        .select()
        .single();

      if (itemError) throw itemError;

      // 3. Upload receipt
      const receiptPath = await uploadReceipt(employeeId, item.id, receiptFile);

      // 4. Update item with receipt URL
      await supabase
        .from("expense_items")
        .update({ receipt_url: receiptPath })
        .eq("id", item.id);

      toast.success("Nota spese inviata per convalida");
      onOpenChange(false);
      resetForm();
    } catch (error: any) {
      console.error("Error saving expense:", error);
      toast.error("Errore: " + error.message);
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setExpenseType("vitto");
    setAmount("");
    setDescription("");
    setReceiptFile(null);
    setReceiptPreview(null);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Receipt className="h-5 w-5 text-primary" />
            Nota Spese Rapida
          </DialogTitle>
          <DialogDescription>
            Aggiungi una spesa collegata a questo intervento. Verrà inviata
            automaticamente per convalida.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Expense Type */}
          <div className="space-y-1.5">
            <Label className="text-xs">Tipo di spesa</Label>
            <Select value={expenseType} onValueChange={setExpenseType}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EXPENSE_TYPES.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Amount */}
          <div className="space-y-1.5">
            <Label className="text-xs">Importo (€) *</Label>
            <Input
              type="number"
              min="0"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
            />
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <Label className="text-xs">Descrizione (opzionale)</Label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Es. Pranzo durante intervento"
            />
          </div>

          {/* Receipt Photo (mandatory) */}
          <div className="space-y-1.5">
            <Label className="text-xs">
              Foto Scontrino * <span className="text-destructive">(obbligatoria)</span>
            </Label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={handleFileChange}
            />

            {receiptPreview ? (
              <div className="relative rounded-lg overflow-hidden border">
                <img
                  src={receiptPreview}
                  alt="Scontrino"
                  className="w-full max-h-48 object-cover"
                />
                <Button
                  variant="secondary"
                  size="sm"
                  className="absolute bottom-2 right-2"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Camera className="h-3.5 w-3.5 mr-1" />
                  Cambia
                </Button>
              </div>
            ) : (
              <Button
                variant="outline"
                className="w-full h-24 border-dashed flex flex-col gap-2"
                onClick={() => fileInputRef.current?.click()}
              >
                <ImageIcon className="h-6 w-6 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">
                  Scatta foto scontrino
                </span>
              </Button>
            )}
          </div>

          {/* Save */}
          <Button
            className="w-full h-12"
            onClick={handleSave}
            disabled={saving || !receiptFile || !amount}
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : (
              <Receipt className="h-4 w-4 mr-2" />
            )}
            Invia Nota Spese
          </Button>

          <Button
            variant="ghost"
            className="w-full"
            onClick={() => onOpenChange(false)}
          >
            Salta
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
