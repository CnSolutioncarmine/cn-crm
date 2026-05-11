import { useState, useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { 
  useExpenseReports, 
  usePendingExpenseReports, 
  useCreateExpenseReport,
  useSubmitExpenseReport,
  useApproveExpenseReport,
  useRejectExpenseReport,
  useMarkExpenseReimbursed,
  useUpdateExpenseReport,
  useUpdateExpenseItem,
  useDeleteExpenseItem,
  useDuplicateExpenseReport,
  ExpenseReport,
  ExpenseType,
  ExpenseStatus,
  ExpenseItem,
  useExpenseReportWithItems
} from "@/hooks/useExpenseReports";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useAuthContext } from "@/contexts/AuthContext";
import { uploadReceipt, getReceiptUrl } from "@/lib/receiptStorage";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { 
  Plus, 
  Receipt, 
  Check, 
  X, 
  Send,
  Loader2,
  Eye,
  Euro,
  Fuel,
  UtensilsCrossed,
  Bed,
  Car,
  MoreHorizontal,
  Banknote,
  Upload,
  Image,
  Pencil,
  Trash2,
  Copy,
  Search,
  Filter,
  AlertTriangle,
  FileText,
  RotateCcw,
} from "lucide-react";

const expenseTypeConfig: Record<ExpenseType, { label: string; icon: typeof Fuel }> = {
  carburante: { label: "Carburante", icon: Fuel },
  autostrada: { label: "Autostrada", icon: Car },
  vitto: { label: "Vitto", icon: UtensilsCrossed },
  alloggio: { label: "Alloggio", icon: Bed },
  trasporto: { label: "Trasporto", icon: Car },
  altro: { label: "Altro", icon: MoreHorizontal },
};

const statusConfig: Record<ExpenseStatus, { label: string; className: string }> = {
  bozza: { label: "Bozza", className: "bg-gray-500/10 text-gray-500 border-gray-500/20" },
  inviata: { label: "Inviata", className: "bg-amber-500/10 text-amber-500 border-amber-500/20" },
  approvata: { label: "Approvata", className: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" },
  rifiutata: { label: "Rifiutata", className: "bg-red-500/10 text-red-500 border-red-500/20" },
  rimborsata: { label: "Rimborsata", className: "bg-blue-500/10 text-blue-500 border-blue-500/20" },
};

const ALL_STATUSES: ExpenseStatus[] = ["bozza", "inviata", "approvata", "rifiutata", "rimborsata"];

export function ExpenseReportsList() {
  const { data: employee } = useCurrentEmployee();
  const { canAccessHR, isAdmin: isAdminRole } = useAuthContext();
  const isHROrAdmin = canAccessHR || isAdminRole;
  const { data: myReports, isLoading: myLoading } = useExpenseReports(employee?.id);
  const { data: pendingReports, isLoading: pendingLoading } = usePendingExpenseReports();
  
  const createReport = useCreateExpenseReport();
  const submitReport = useSubmitExpenseReport();
  const approveReport = useApproveExpenseReport();
  const rejectReport = useRejectExpenseReport();
  const markReimbursed = useMarkExpenseReimbursed();
  const updateReport = useUpdateExpenseReport();
  const updateItem = useUpdateExpenseItem();
  const deleteItem = useDeleteExpenseItem();
  const duplicateReport = useDuplicateExpenseReport();

  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [viewReportId, setViewReportId] = useState<string | null>(null);
  const [addItemDialogOpen, setAddItemDialogOpen] = useState(false);
  const [editItemDialogOpen, setEditItemDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ExpenseItem | null>(null);
  const [deleteItemDialogOpen, setDeleteItemDialogOpen] = useState(false);
  const [deletingItemId, setDeletingItemId] = useState<string | null>(null);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [selectedReport, setSelectedReport] = useState<ExpenseReport | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [editingReportFields, setEditingReportFields] = useState(false);

  // Filter states
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Form states
  const [newReportDescription, setNewReportDescription] = useState("");
  const [newItemType, setNewItemType] = useState<ExpenseType>("altro");
  const [newItemAmount, setNewItemAmount] = useState("");
  const [newItemDate, setNewItemDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [newItemDescription, setNewItemDescription] = useState("");
  const [newItemFile, setNewItemFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const editFileInputRef = useRef<HTMLInputElement>(null);
  const [editItemFile, setEditItemFile] = useState<File | null>(null);

  // Edit report fields
  const [editDescription, setEditDescription] = useState("");
  const [editNotes, setEditNotes] = useState("");

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: viewedReport } = useExpenseReportWithItems(viewReportId || undefined);

  // Filtered reports
  const filteredReports = myReports?.filter(r => {
    if (statusFilter !== "all" && r.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      if (!r.description.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const handleCreateReport = async () => {
    if (!employee || !newReportDescription.trim()) return;
    await createReport.mutateAsync({
      employee_id: employee.id,
      description: newReportDescription.trim(),
    });
    setNewReportDescription("");
    setCreateDialogOpen(false);
  };

  const handleAddItem = async () => {
    if (!viewReportId || !newItemAmount || !employee) return;
    
    setUploading(true);
    try {
      const { data: newItem, error: itemError } = await supabase
        .from("expense_items")
        .insert([{
          expense_report_id: viewReportId,
          expense_type: newItemType,
          amount: parseFloat(newItemAmount),
          expense_date: newItemDate,
          description: newItemDescription || null,
        }])
        .select()
        .single();

      if (itemError) throw itemError;

      if (newItemFile && newItem) {
        const filePath = await uploadReceipt(employee.id, newItem.id, newItemFile);
        await supabase
          .from("expense_items")
          .update({ receipt_url: filePath })
          .eq("id", newItem.id);
      }

      queryClient.invalidateQueries({ queryKey: ["expense_reports"] });
      toast({
        title: "Voce aggiunta",
        description: newItemFile ? "Spesa e scontrino caricati." : "La spesa è stata aggiunta.",
      });

      setNewItemAmount("");
      setNewItemDescription("");
      setNewItemFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setAddItemDialogOpen(false);
    } catch (error) {
      toast({
        title: "Errore",
        description: error instanceof Error ? error.message : "Errore sconosciuto",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  const handleEditItemOpen = (item: ExpenseItem) => {
    setEditingItem(item);
    setNewItemType(item.expense_type);
    setNewItemAmount(item.amount.toString());
    setNewItemDate(item.expense_date);
    setNewItemDescription(item.description || "");
    setEditItemFile(null);
    setEditItemDialogOpen(true);
  };

  const handleEditItemSave = async () => {
    if (!editingItem || !employee) return;
    setUploading(true);
    try {
      let receiptUrl = editingItem.receipt_url;
      if (editItemFile) {
        receiptUrl = await uploadReceipt(employee.id, editingItem.id, editItemFile);
      }
      await updateItem.mutateAsync({
        id: editingItem.id,
        expense_type: newItemType,
        amount: parseFloat(newItemAmount),
        expense_date: newItemDate,
        description: newItemDescription || null,
        receipt_url: receiptUrl,
      });
      setEditItemDialogOpen(false);
      setEditingItem(null);
    } catch (error) {
      toast({ title: "Errore", description: error instanceof Error ? error.message : "Errore", variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteItem = async () => {
    if (!deletingItemId) return;
    await deleteItem.mutateAsync(deletingItemId);
    setDeleteItemDialogOpen(false);
    setDeletingItemId(null);
  };

  const handleViewReceipt = async (receiptUrl: string) => {
    const signedUrl = await getReceiptUrl(receiptUrl);
    if (signedUrl) window.open(signedUrl, "_blank");
  };

  const handleSubmit = async (reportId: string) => {
    await submitReport.mutateAsync(reportId);
  };

  const handleApprove = async (report: ExpenseReport) => {
    if (!employee) return;
    await approveReport.mutateAsync({ id: report.id, approvedBy: employee.id });
  };

  const handleRejectClick = (report: ExpenseReport) => {
    setSelectedReport(report);
    setRejectReason("");
    setRejectDialogOpen(true);
  };

  const confirmReject = async () => {
    if (!selectedReport) return;
    await rejectReport.mutateAsync({ id: selectedReport.id, reason: rejectReason });
    setRejectDialogOpen(false);
    setSelectedReport(null);
  };

  const handleMarkReimbursed = async (reportId: string) => {
    await markReimbursed.mutateAsync(reportId);
  };

  const handleDuplicate = async (reportId: string) => {
    await duplicateReport.mutateAsync(reportId);
  };

  const handleRevertToDraft = async (reportId: string) => {
    await updateReport.mutateAsync({ id: reportId, status: "bozza" as ExpenseStatus, rejection_reason: null } as any);
  };

  const startEditReport = () => {
    if (!viewedReport) return;
    setEditDescription(viewedReport.description);
    setEditNotes(viewedReport.notes || "");
    setEditingReportFields(true);
  };

  const saveReportEdits = async () => {
    if (!viewedReport) return;
    await updateReport.mutateAsync({
      id: viewedReport.id,
      description: editDescription,
      notes: editNotes || undefined,
    });
    setEditingReportFields(false);
  };

  const isEditable = (status: ExpenseStatus) => status === "bozza";
  const canRevertToDraft = (status: ExpenseStatus) => status === "rifiutata";

  const ReportCard = ({ report, showActions = false, isAdmin = false }: { report: ExpenseReport; showActions?: boolean; isAdmin?: boolean }) => (
    <div className="p-3 md:p-4 border border-border rounded-lg">
      <div className="flex items-start justify-between mb-2 md:mb-3 gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <Badge variant="outline" className={`${statusConfig[report.status].className} text-xs`}>
              {statusConfig[report.status].label}
            </Badge>
          </div>
          {report.employee && (
            <p className="font-medium text-sm md:text-base truncate">
              {report.employee.first_name} {report.employee.last_name}
            </p>
          )}
          <p className="text-xs md:text-sm text-muted-foreground line-clamp-1">{report.description}</p>
          {report.notes && (
            <p className="text-xs text-muted-foreground/70 mt-0.5 line-clamp-1">
              <FileText className="w-3 h-3 inline mr-1" />{report.notes}
            </p>
          )}
        </div>
        <div className="text-right shrink-0">
          <p className="text-lg md:text-xl font-bold">€{report.total_amount.toLocaleString("it-IT", { minimumFractionDigits: 0 })}</p>
          <p className="text-xs text-muted-foreground">
            {format(new Date(report.report_date), "d MMM", { locale: it })}
          </p>
        </div>
      </div>

      {report.rejection_reason && (
        <div className="flex items-start gap-2 p-2 bg-destructive/5 rounded mb-2 md:mb-3">
          <AlertTriangle className="w-3.5 h-3.5 text-destructive mt-0.5 shrink-0" />
          <p className="text-xs md:text-sm text-destructive line-clamp-2">{report.rejection_reason}</p>
        </div>
      )}

      <div className="flex gap-2 flex-wrap">
        <Button variant="outline" size="sm" onClick={() => setViewReportId(report.id)} className="text-xs md:text-sm h-8">
          <Eye className="w-3 h-3 md:w-4 md:h-4 mr-1" />
          <span className="hidden sm:inline">Dettagli</span>
          <span className="sm:hidden">Vedi</span>
        </Button>

        {report.status === "bozza" && !isAdmin && (
          <Button 
            variant="outline" 
            size="sm"
            onClick={() => handleSubmit(report.id)}
            disabled={submitReport.isPending || report.total_amount === 0}
            className="text-xs md:text-sm h-8"
          >
            <Send className="w-3 h-3 md:w-4 md:h-4 mr-1" />
            Invia
          </Button>
        )}

        {canRevertToDraft(report.status) && !isAdmin && (
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleRevertToDraft(report.id)}
              className="text-xs md:text-sm h-8"
            >
              <RotateCcw className="w-3 h-3 md:w-4 md:h-4 mr-1" />
              Correggi
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleDuplicate(report.id)}
              className="text-xs md:text-sm h-8"
            >
              <Copy className="w-3 h-3 md:w-4 md:h-4 mr-1" />
              Duplica
            </Button>
          </>
        )}

        {showActions && report.status === "inviata" && (
          <>
            <Button
              size="sm"
              variant="outline"
              className="text-emerald-500 hover:bg-emerald-500/10 text-xs md:text-sm h-8"
              onClick={() => handleApprove(report)}
              disabled={approveReport.isPending}
            >
              <Check className="w-3 h-3 md:w-4 md:h-4 mr-1" />
              <span className="hidden sm:inline">Approva</span>
              <span className="sm:hidden">Ok</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="text-red-500 hover:bg-red-500/10 text-xs md:text-sm h-8"
              onClick={() => handleRejectClick(report)}
            >
              <X className="w-3 h-3 md:w-4 md:h-4 mr-1" />
              <span className="hidden sm:inline">Rifiuta</span>
              <span className="sm:hidden">No</span>
            </Button>
          </>
        )}

        {isAdmin && report.status === "approvata" && (
          <Button
            size="sm"
            variant="outline"
            className="text-blue-500 hover:bg-blue-500/10 text-xs md:text-sm h-8"
            onClick={() => handleMarkReimbursed(report.id)}
            disabled={markReimbursed.isPending}
          >
            <Banknote className="w-3 h-3 md:w-4 md:h-4 mr-1" />
            <span className="hidden sm:inline">Rimborsato</span>
            <span className="sm:hidden">€</span>
          </Button>
        )}
      </div>
    </div>
  );

  if (!employee) return null;

  return (
    <div className="space-y-4 md:space-y-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg md:text-xl font-heading font-bold">Note Spese</h2>
        <Button onClick={() => setCreateDialogOpen(true)} className="gap-2" size="sm">
          <Plus className="w-4 h-4" />
          <span className="hidden sm:inline">Nuova Nota</span>
          <span className="sm:hidden">Nuova</span>
        </Button>
      </div>

      <Tabs defaultValue="my" className="w-full">
        <TabsList className={isHROrAdmin ? "grid w-full grid-cols-2" : "w-full"}>
          <TabsTrigger value="my" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm">
            <Receipt className="w-3 h-3 md:w-4 md:h-4" />
            <span className="hidden sm:inline">Le Mie Note</span>
            <span className="sm:hidden">Mie</span>
          </TabsTrigger>
          {isHROrAdmin && (
            <TabsTrigger value="pending" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm">
              <Euro className="w-3 h-3 md:w-4 md:h-4" />
              <span className="hidden sm:inline">Da Approvare</span>
              <span className="sm:hidden">Approvare</span>
              {pendingReports && pendingReports.length > 0 && (
                <Badge variant="destructive" className="ml-1 h-4 md:h-5 px-1 md:px-1.5 text-xs">
                  {pendingReports.length}
                </Badge>
              )}
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="my" className="mt-4 space-y-4">
          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Cerca per descrizione..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-[160px] h-9">
                <Filter className="w-3.5 h-3.5 mr-1.5" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tutti gli stati</SelectItem>
                {ALL_STATUSES.map(s => (
                  <SelectItem key={s} value={s}>{statusConfig[s].label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {myLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : filteredReports && filteredReports.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredReports.map((report) => (
                <ReportCard key={report.id} report={report} />
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                <Receipt className="w-10 h-10 mx-auto mb-3 opacity-50" />
                <p>{searchQuery || statusFilter !== "all" ? "Nessun risultato" : "Nessuna nota spese presente"}</p>
                {!searchQuery && statusFilter === "all" && (
                  <Button variant="link" onClick={() => setCreateDialogOpen(true)} className="mt-2">
                    Crea la tua prima nota spese
                  </Button>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="pending" className="mt-4">
          {pendingLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : pendingReports && pendingReports.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2">
              {pendingReports.map((report) => (
                <ReportCard key={report.id} report={report} showActions isAdmin />
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                <Check className="w-10 h-10 mx-auto mb-3 opacity-50" />
                <p>Nessuna nota in attesa di approvazione</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* Create Report Dialog */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Nuova Nota Spese</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Descrizione *</Label>
              <Input
                placeholder="Es: Trasferta cliente Milano"
                value={newReportDescription}
                onChange={(e) => setNewReportDescription(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setCreateDialogOpen(false)}>Annulla</Button>
              <Button onClick={handleCreateReport} disabled={createReport.isPending || !newReportDescription.trim()}>
                {createReport.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Crea
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* View Report Dialog */}
      <Dialog open={!!viewReportId} onOpenChange={(open) => { if (!open) { setViewReportId(null); setEditingReportFields(false); } }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Dettaglio Nota Spese</DialogTitle>
          </DialogHeader>
          {viewedReport && (
            <div className="space-y-4">
              {/* Report header - editable if draft */}
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  {editingReportFields ? (
                    <div className="space-y-3">
                      <div>
                        <Label className="text-xs">Descrizione</Label>
                        <Input value={editDescription} onChange={(e) => setEditDescription(e.target.value)} />
                      </div>
                      <div>
                        <Label className="text-xs">Note</Label>
                        <Textarea value={editNotes} onChange={(e) => setEditNotes(e.target.value)} placeholder="Note aggiuntive..." rows={2} />
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" onClick={saveReportEdits} disabled={updateReport.isPending}>
                          {updateReport.isPending && <Loader2 className="w-3 h-3 mr-1 animate-spin" />}
                          Salva
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setEditingReportFields(false)}>Annulla</Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2">
                        <p className="font-medium">{viewedReport.description}</p>
                        {isEditable(viewedReport.status) && (
                          <Button size="icon" variant="ghost" className="h-6 w-6" onClick={startEditReport}>
                            <Pencil className="w-3 h-3" />
                          </Button>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {format(new Date(viewedReport.report_date), "d MMMM yyyy", { locale: it })}
                      </p>
                      {viewedReport.notes && (
                        <p className="text-xs text-muted-foreground/70 mt-1 bg-muted/50 p-2 rounded">
                          <FileText className="w-3 h-3 inline mr-1" />
                          {viewedReport.notes}
                        </p>
                      )}
                    </>
                  )}
                </div>
                {!editingReportFields && (
                  <Badge variant="outline" className={statusConfig[viewedReport.status].className}>
                    {statusConfig[viewedReport.status].label}
                  </Badge>
                )}
              </div>

              {/* Rejection reason */}
              {viewedReport.rejection_reason && (
                <div className="flex items-start gap-2 p-3 bg-destructive/5 border border-destructive/20 rounded-lg">
                  <AlertTriangle className="w-4 h-4 text-destructive mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-destructive">Motivo rifiuto</p>
                    <p className="text-sm text-destructive/80">{viewedReport.rejection_reason}</p>
                  </div>
                </div>
              )}

              <div className="border-t pt-4">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-medium">Voci di Spesa</h4>
                  {isEditable(viewedReport.status) && (
                    <Button size="sm" variant="outline" onClick={() => setAddItemDialogOpen(true)}>
                      <Plus className="w-4 h-4 mr-1" />
                      Aggiungi
                    </Button>
                  )}
                </div>

                {viewedReport.items && viewedReport.items.length > 0 ? (
                  <div className="space-y-2">
                    {viewedReport.items.map((item) => {
                      const config = expenseTypeConfig[item.expense_type];
                      const Icon = config.icon;
                      return (
                        <div key={item.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="p-2 bg-background rounded">
                              <Icon className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="font-medium">{config.label}</p>
                                {item.receipt_url && (
                                  <Button 
                                    size="sm" 
                                    variant="ghost" 
                                    className="h-6 px-2 text-blue-500"
                                    onClick={() => handleViewReceipt(item.receipt_url!)}
                                  >
                                    <Image className="w-3 h-3 mr-1" />
                                    Scontrino
                                  </Button>
                                )}
                              </div>
                              {item.description && (
                                <p className="text-sm text-muted-foreground truncate">{item.description}</p>
                              )}
                              <p className="text-xs text-muted-foreground">
                                {format(new Date(item.expense_date), "d MMM yyyy", { locale: it })}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <p className="font-bold">€{item.amount.toLocaleString("it-IT", { minimumFractionDigits: 2 })}</p>
                            {isEditable(viewedReport.status) && (
                              <div className="flex gap-0.5">
                                <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => handleEditItemOpen(item)}>
                                  <Pencil className="w-3 h-3" />
                                </Button>
                                <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => { setDeletingItemId(item.id); setDeleteItemDialogOpen(true); }}>
                                  <Trash2 className="w-3 h-3" />
                                </Button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-center text-muted-foreground py-4">
                    Nessuna voce di spesa
                  </p>
                )}
              </div>

              <div className="border-t pt-4 flex justify-between items-center">
                <span className="font-medium">Totale</span>
                <span className="text-2xl font-bold">
                  €{viewedReport.total_amount.toLocaleString("it-IT", { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Add Item Dialog */}
      <Dialog open={addItemDialogOpen} onOpenChange={setAddItemDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Aggiungi Voce di Spesa</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Tipo Spesa</Label>
              <Select value={newItemType} onValueChange={(v) => setNewItemType(v as ExpenseType)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(expenseTypeConfig).map(([value, config]) => (
                    <SelectItem key={value} value={value}>{config.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Importo (€) *</Label>
                <Input type="number" step="0.01" min="0" placeholder="0.00" value={newItemAmount} onChange={(e) => setNewItemAmount(e.target.value)} />
              </div>
              <div>
                <Label>Data</Label>
                <Input type="date" value={newItemDate} onChange={(e) => setNewItemDate(e.target.value)} />
              </div>
            </div>
            <div>
              <Label>Descrizione</Label>
              <Input placeholder="Es: Pranzo con cliente" value={newItemDescription} onChange={(e) => setNewItemDescription(e.target.value)} />
            </div>
            <div>
              <Label>Scontrino (opzionale)</Label>
              <div className="flex items-center gap-2 mt-1">
                <input type="file" ref={fileInputRef} accept="image/*,.pdf" onChange={(e) => setNewItemFile(e.target.files?.[0] || null)} className="hidden" />
                <Button type="button" variant="outline" className="flex-1" onClick={() => fileInputRef.current?.click()}>
                  <Upload className="w-4 h-4 mr-2" />
                  {newItemFile ? newItemFile.name : "Carica scontrino"}
                </Button>
                {newItemFile && (
                  <Button type="button" variant="ghost" size="icon" onClick={() => { setNewItemFile(null); if (fileInputRef.current) fileInputRef.current.value = ""; }}>
                    <X className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setAddItemDialogOpen(false)}>Annulla</Button>
              <Button onClick={handleAddItem} disabled={uploading || !newItemAmount}>
                {uploading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Aggiungi
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Item Dialog */}
      <Dialog open={editItemDialogOpen} onOpenChange={setEditItemDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Modifica Voce di Spesa</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Tipo Spesa</Label>
              <Select value={newItemType} onValueChange={(v) => setNewItemType(v as ExpenseType)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(expenseTypeConfig).map(([value, config]) => (
                    <SelectItem key={value} value={value}>{config.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Importo (€) *</Label>
                <Input type="number" step="0.01" min="0" placeholder="0.00" value={newItemAmount} onChange={(e) => setNewItemAmount(e.target.value)} />
              </div>
              <div>
                <Label>Data</Label>
                <Input type="date" value={newItemDate} onChange={(e) => setNewItemDate(e.target.value)} />
              </div>
            </div>
            <div>
              <Label>Descrizione</Label>
              <Input placeholder="Es: Pranzo con cliente" value={newItemDescription} onChange={(e) => setNewItemDescription(e.target.value)} />
            </div>
            <div>
              <Label>Scontrino</Label>
              <div className="flex items-center gap-2 mt-1">
                <input type="file" ref={editFileInputRef} accept="image/*,.pdf" onChange={(e) => setEditItemFile(e.target.files?.[0] || null)} className="hidden" />
                <Button type="button" variant="outline" className="flex-1" onClick={() => editFileInputRef.current?.click()}>
                  <Upload className="w-4 h-4 mr-2" />
                  {editItemFile ? editItemFile.name : editingItem?.receipt_url ? "Sostituisci scontrino" : "Carica scontrino"}
                </Button>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditItemDialogOpen(false)}>Annulla</Button>
              <Button onClick={handleEditItemSave} disabled={uploading || !newItemAmount}>
                {uploading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Salva
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Item Confirm */}
      <AlertDialog open={deleteItemDialogOpen} onOpenChange={setDeleteItemDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Elimina voce di spesa</AlertDialogTitle>
            <AlertDialogDescription>Sei sicuro di voler eliminare questa voce? L'azione è irreversibile.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteItem} className="bg-destructive text-destructive-foreground">
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Reject Dialog */}
      <AlertDialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Rifiuta Nota Spese</AlertDialogTitle>
            <AlertDialogDescription>Inserisci una motivazione per il rifiuto (opzionale).</AlertDialogDescription>
          </AlertDialogHeader>
          <Input placeholder="Motivazione rifiuto..." value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} />
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction onClick={confirmReject} className="bg-destructive text-destructive-foreground">
              Rifiuta
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
