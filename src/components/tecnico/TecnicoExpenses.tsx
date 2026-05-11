import { useState, useMemo } from "react";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import {
  useExpenseReports,
  useCreateExpenseReport,
  useAddExpenseItem,
  useSubmitExpenseReport,
  ExpenseType,
} from "@/hooks/useExpenseReports";
import { uploadReceipt } from "@/lib/receiptStorage";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Receipt, Plus, Send, Camera, FileText, Copy, ChevronDown, ChevronUp, Euro, Filter } from "lucide-react";
import { format, startOfMonth, endOfMonth, isWithinInterval } from "date-fns";
import { it } from "date-fns/locale";
import { toast } from "sonner";

const EXPENSE_TYPES: { value: ExpenseType; label: string }[] = [
  { value: "carburante", label: "Carburante" },
  { value: "autostrada", label: "Autostrada" },
  { value: "vitto", label: "Vitto" },
  { value: "alloggio", label: "Alloggio" },
  { value: "trasporto", label: "Trasporto" },
  { value: "altro", label: "Altro" },
];

const STATUS_COLORS: Record<string, string> = {
  bozza: "bg-muted text-muted-foreground",
  inviata: "bg-blue-500 text-white",
  approvata: "bg-green-500 text-white",
  rifiutata: "bg-destructive text-destructive-foreground",
  rimborsata: "bg-primary text-primary-foreground",
};

const STATUS_OPTIONS = [
  { value: "all", label: "Tutti" },
  { value: "bozza", label: "Bozza" },
  { value: "inviata", label: "Inviata" },
  { value: "approvata", label: "Approvata" },
  { value: "rifiutata", label: "Rifiutata" },
  { value: "rimborsata", label: "Rimborsata" },
];

export function TecnicoExpenses() {
  const { data: employee } = useCurrentEmployee();
  const { data: reports, isLoading } = useExpenseReports(employee?.id);
  const createReport = useCreateExpenseReport();
  const addItem = useAddExpenseItem();
  const submitReport = useSubmitExpenseReport();

  const [showNewReport, setShowNewReport] = useState(false);
  const [newDescription, setNewDescription] = useState("");
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [expandedReportId, setExpandedReportId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [itemData, setItemData] = useState({ type: "carburante" as ExpenseType, amount: "", date: new Date().toISOString().split("T")[0], description: "" });
  const [receiptFile, setReceiptFile] = useState<File | null>(null);

  // Monthly summary
  const monthStart = startOfMonth(new Date());
  const monthEnd = endOfMonth(new Date());
  const monthlyTotal = useMemo(() => {
    if (!reports) return 0;
    return reports
      .filter(r => r.status !== "rifiutata" && isWithinInterval(new Date(r.created_at), { start: monthStart, end: monthEnd }))
      .reduce((sum, r) => sum + (r.total_amount || 0), 0);
  }, [reports, monthStart, monthEnd]);

  const filteredReports = useMemo(() => {
    if (!reports) return [];
    if (statusFilter === "all") return reports;
    return reports.filter(r => r.status === statusFilter);
  }, [reports, statusFilter]);

  const handleCreateReport = async () => {
    if (!employee?.id || !newDescription) return;
    const result = await createReport.mutateAsync({ employee_id: employee.id, description: newDescription });
    setShowNewReport(false);
    setNewDescription("");
    setSelectedReportId(result.id);
  };

  const handleDuplicate = async (report: any) => {
    if (!employee?.id) return;
    await createReport.mutateAsync({ employee_id: employee.id, description: `Copia - ${report.description}` });
    toast.success("Nota spese duplicata");
  };

  const handleAddItem = async () => {
    if (!selectedReportId || !itemData.amount) return;
    const item = await addItem.mutateAsync({
      expense_report_id: selectedReportId,
      expense_type: itemData.type,
      amount: parseFloat(itemData.amount),
      expense_date: itemData.date,
      description: itemData.description || undefined,
    });

    if (receiptFile && employee?.id) {
      try {
        await uploadReceipt(employee.id, item.id, receiptFile);
        toast.success("Scontrino caricato");
      } catch {
        toast.error("Errore upload scontrino");
      }
    }

    setItemData({ type: "carburante", amount: "", date: new Date().toISOString().split("T")[0], description: "" });
    setReceiptFile(null);
  };

  if (isLoading) return <div className="p-4 space-y-4"><Skeleton className="h-16" /><Skeleton className="h-32" /></div>;

  const drafts = filteredReports.filter(r => r.status === "bozza");
  const submitted = filteredReports.filter(r => r.status !== "bozza");

  return (
    <div className="p-4 space-y-4">
      {/* Monthly summary */}
      <Card className="bg-primary/5 border-primary/20">
        <CardContent className="py-3 px-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Euro className="h-5 w-5 text-primary" />
            <div>
              <p className="text-xs text-muted-foreground">Totale mese corrente</p>
              <p className="text-xl font-bold">€{monthlyTotal.toFixed(2)}</p>
            </div>
          </div>
          <Badge variant="secondary">{format(new Date(), "MMMM yyyy", { locale: it })}</Badge>
        </CardContent>
      </Card>

      {/* Status filter */}
      <div className="flex items-center gap-2">
        <Filter className="h-4 w-4 text-muted-foreground" />
        <div className="flex gap-1 flex-wrap">
          {STATUS_OPTIONS.map(opt => (
            <Button
              key={opt.value}
              variant={statusFilter === opt.value ? "default" : "outline"}
              size="sm"
              className="h-7 text-xs"
              onClick={() => setStatusFilter(opt.value)}
            >
              {opt.label}
            </Button>
          ))}
        </div>
      </div>

      <Button className="w-full" onClick={() => setShowNewReport(!showNewReport)}>
        <Plus className="h-4 w-4 mr-2" /> Nuova Nota Spese
      </Button>

      {showNewReport && (
        <Card>
          <CardContent className="pt-4 space-y-3">
            <div><Label>Descrizione</Label><Input value={newDescription} onChange={e => setNewDescription(e.target.value)} placeholder="es. Trasferta Milano..." /></div>
            <Button className="w-full" onClick={handleCreateReport} disabled={!newDescription || createReport.isPending}>Crea</Button>
          </CardContent>
        </Card>
      )}

      {/* Add item form when a report is selected */}
      {selectedReportId && (
        <Card className="border-primary">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Receipt className="h-5 w-5" /> Aggiungi Voce
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label>Tipo spesa</Label>
              <Select value={itemData.type} onValueChange={v => setItemData(p => ({ ...p, type: v as ExpenseType }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {EXPENSE_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Importo €</Label><Input type="number" step="0.01" value={itemData.amount} onChange={e => setItemData(p => ({ ...p, amount: e.target.value }))} /></div>
              <div><Label>Data</Label><Input type="date" value={itemData.date} onChange={e => setItemData(p => ({ ...p, date: e.target.value }))} /></div>
            </div>
            <div><Label>Descrizione</Label><Input value={itemData.description} onChange={e => setItemData(p => ({ ...p, description: e.target.value }))} /></div>
            <div>
              <Label className="flex items-center gap-2"><Camera className="h-4 w-4" /> Foto scontrino</Label>
              <Input type="file" accept="image/*" capture="environment" onChange={e => setReceiptFile(e.target.files?.[0] ?? null)} />
            </div>
            <div className="flex gap-2">
              <Button className="flex-1" onClick={handleAddItem} disabled={!itemData.amount || addItem.isPending}>Aggiungi</Button>
              <Button variant="outline" onClick={() => setSelectedReportId(null)}>Chiudi</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Drafts */}
      {drafts.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-muted-foreground mb-2">BOZZE</h3>
          {drafts.map(r => (
            <Card key={r.id} className="mb-2">
              <CardContent className="py-3 px-4">
                <div className="flex items-center justify-between cursor-pointer" onClick={() => setSelectedReportId(r.id)}>
                  <div>
                    <p className="text-sm font-medium">{r.description}</p>
                    <p className="text-xs text-muted-foreground">{format(new Date(r.created_at), "dd MMM yyyy", { locale: it })} · €{r.total_amount?.toFixed(2) ?? "0.00"}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Badge className={STATUS_COLORS.bozza}>Bozza</Badge>
                    {r.total_amount > 0 && (
                      <Button size="sm" variant="outline" onClick={e => { e.stopPropagation(); submitReport.mutate(r.id); }}>
                        <Send className="h-3 w-3" />
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" onClick={e => { e.stopPropagation(); handleDuplicate(r); }}>
                      <Copy className="h-3 w-3" />
                    </Button>
                    <Button size="sm" variant="ghost" onClick={e => { e.stopPropagation(); setExpandedReportId(expandedReportId === r.id ? null : r.id); }}>
                      {expandedReportId === r.id ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    </Button>
                  </div>
                </div>
                {expandedReportId === r.id && (r as any).items?.length > 0 && (
                  <div className="mt-2 pt-2 border-t space-y-1">
                    {(r as any).items.map((item: any) => (
                      <div key={item.id} className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-1">
                          {item.receipt_url && <Camera className="h-3 w-3 text-green-500" />}
                          <span className="capitalize">{item.expense_type}</span>
                          {item.description && <span className="text-muted-foreground">- {item.description}</span>}
                        </div>
                        <span className="font-medium">€{item.amount?.toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Submitted */}
      {submitted.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-muted-foreground mb-2">INVIATE</h3>
          {submitted.map(r => (
            <Card key={r.id} className="mb-2">
              <CardContent className="py-3 px-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">{r.description}</p>
                    <p className="text-xs text-muted-foreground">{format(new Date(r.created_at), "dd MMM yyyy", { locale: it })} · €{r.total_amount?.toFixed(2) ?? "0.00"}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Badge className={STATUS_COLORS[r.status] ?? ""}>{r.status}</Badge>
                    <Button size="sm" variant="ghost" onClick={() => setExpandedReportId(expandedReportId === r.id ? null : r.id)}>
                      {expandedReportId === r.id ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    </Button>
                  </div>
                </div>
                {expandedReportId === r.id && (r as any).items?.length > 0 && (
                  <div className="mt-2 pt-2 border-t space-y-1">
                    {(r as any).items.map((item: any) => (
                      <div key={item.id} className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-1">
                          {item.receipt_url && <Camera className="h-3 w-3 text-green-500" />}
                          <span className="capitalize">{item.expense_type}</span>
                          {item.description && <span className="text-muted-foreground">- {item.description}</span>}
                        </div>
                        <span className="font-medium">€{item.amount?.toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {(!reports || reports.length === 0) && !showNewReport && (
        <div className="text-center py-16 text-muted-foreground">
          <FileText className="h-12 w-12 mx-auto mb-3 opacity-50" />
          <p>Nessuna nota spese</p>
        </div>
      )}
    </div>
  );
}
