import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { 
  FileText, Download, Trash2, Upload, Loader2, Calendar, Euro, MessageSquare,
  Sparkles, Pencil, RefreshCw,
} from "lucide-react";
import { 
  useEmployeePayslips, useDeletePayslip, MONTH_NAMES, Payslip,
  useExtractPayslipBalances, useUpdatePayslipBalances,
} from "@/hooks/usePayslips";
import { usePayslipDisputes, PayslipDispute } from "@/hooks/usePayslipDisputes";
import { PayslipsUploadDialog } from "./PayslipsUploadDialog";
import { PayslipDisputeResponseDialog } from "./PayslipDisputeResponseDialog";
import { useIsMobile } from "@/hooks/use-mobile";
import { useAuthContext } from "@/contexts/AuthContext";

interface PayslipsListProps {
  employeeId: string;
  employeeName: string;
  readOnly?: boolean;
}

// Small component for dispute count badge per payslip
function DisputeBadge({ payslipId }: { payslipId: string }) {
  const { data: disputes } = usePayslipDisputes(payslipId);
  const openCount = disputes?.filter(d => d.status === "aperta" || d.status === "in_lavorazione").length ?? 0;
  if (openCount === 0) return null;
  return (
    <Badge variant="destructive" className="text-xs ml-1">
      {openCount}
    </Badge>
  );
}

export function PayslipsList({ employeeId, employeeName, readOnly = false }: PayslipsListProps) {
  const { data: payslips, isLoading } = useEmployeePayslips(employeeId);
  const deletePayslip = useDeletePayslip();
  const extractBalances = useExtractPayslipBalances();
  const { canAccessHR } = useAuthContext();
  const isMobile = useIsMobile();
  
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [selectedPayslipForDisputes, setSelectedPayslipForDisputes] = useState<string | null>(null);
  const [respondDispute, setRespondDispute] = useState<PayslipDispute | null>(null);
  const [editBalancesPayslip, setEditBalancesPayslip] = useState<Payslip | null>(null);

  const canManage = canAccessHR && !readOnly;

  const handleDelete = async () => {
    if (!deleteId) return;
    await deletePayslip.mutateAsync({ id: deleteId, employeeId });
    setDeleteId(null);
  };

  const formatCurrency = (amount: number | null) => {
    if (amount === null) return "-";
    return new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(amount);
  };

  const hasExtractedBalances = (p: Payslip) =>
    p.balances_extracted_at != null ||
    p.vacation_balance_days != null ||
    p.permission_balance_hours != null;

  const BalancesBadge = ({ payslip }: { payslip: Payslip }) => {
    if (!hasExtractedBalances(payslip)) {
      return (
        <Badge variant="outline" className="text-[10px] gap-1">
          <Sparkles className="w-3 h-3" />
          Saldi non estratti
        </Badge>
      );
    }
    return (
      <div className="flex flex-wrap gap-1">
        {payslip.vacation_balance_days != null && (
          <Badge variant="secondary" className="text-[10px]">
            Ferie: {payslip.vacation_balance_days}gg
          </Badge>
        )}
        {payslip.permission_balance_hours != null && (
          <Badge variant="secondary" className="text-[10px]">
            ROL: {payslip.permission_balance_hours}h
          </Badge>
        )}
      </div>
    );
  };

  // Mobile card view
  const PayslipCard = ({ payslip }: { payslip: Payslip }) => (
    <Card className="mb-3">
      <CardContent className="p-4">
        <div className="flex justify-between items-start mb-3">
          <div>
            <p className="font-medium">
              {MONTH_NAMES[payslip.period_month - 1]} {payslip.period_year}
              {canManage && <DisputeBadge payslipId={payslip.id} />}
            </p>
            <p className="text-sm text-muted-foreground">{payslip.file_name}</p>
          </div>
          <Badge variant="outline">
            <Calendar className="w-3 h-3 mr-1" />
            {payslip.period_month}/{payslip.period_year}
          </Badge>
        </div>
        {(payslip.gross_amount || payslip.net_amount) && (
          <div className="flex gap-4 mb-3 text-sm">
            {payslip.gross_amount && (
              <div><span className="text-muted-foreground">Lordo:</span>{" "}<span className="font-medium">{formatCurrency(payslip.gross_amount)}</span></div>
            )}
            {payslip.net_amount && (
              <div><span className="text-muted-foreground">Netto:</span>{" "}<span className="font-medium text-green-600">{formatCurrency(payslip.net_amount)}</span></div>
            )}
          </div>
        )}
        <div className="mb-3">
          <BalancesBadge payslip={payslip} />
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="flex-1" onClick={() => window.open(payslip.file_url, "_blank")}>
            <Download className="w-3 h-3 mr-1" />Scarica
          </Button>
          {canManage && (
            <>
              <Button
                variant="outline"
                size="sm"
                title="Re-estrai saldi via AI"
                disabled={extractBalances.isPending}
                onClick={() => extractBalances.mutate({ payslipId: payslip.id, employeeId })}
              >
                {extractBalances.isPending ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <RefreshCw className="w-3 h-3" />
                )}
              </Button>
              <Button
                variant="outline"
                size="sm"
                title="Correggi manualmente"
                onClick={() => setEditBalancesPayslip(payslip)}
              >
                <Pencil className="w-3 h-3" />
              </Button>
              <Button variant="outline" size="sm" onClick={() => setSelectedPayslipForDisputes(payslip.id)}>
                <MessageSquare className="w-3 h-3" />
              </Button>
              <Button variant="outline" size="sm" className="text-destructive" onClick={() => setDeleteId(payslip.id)}>
                <Trash2 className="w-3 h-3" />
              </Button>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );

  if (isLoading) {
    return <div className="flex items-center justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>;
  }

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <FileText className="w-5 h-5" />Buste Paga
          </CardTitle>
          {canManage && (
            <Button size="sm" onClick={() => setUploadDialogOpen(true)}>
              <Upload className="w-4 h-4 mr-2" />Carica
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {(!payslips || payslips.length === 0) ? (
            <div className="text-center py-8 text-muted-foreground">
              <Euro className="w-12 h-12 mx-auto mb-4 opacity-20" /><p>Nessuna busta paga disponibile</p>
            </div>
          ) : isMobile ? (
            <div>{payslips.map((p) => <PayslipCard key={p.id} payslip={p} />)}</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Periodo</TableHead>
                  <TableHead>File</TableHead>
                  <TableHead className="text-right">Lordo</TableHead>
                  <TableHead className="text-right">Netto</TableHead>
                  <TableHead>Saldi estratti</TableHead>
                  <TableHead className="text-right">Azioni</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payslips.map((payslip) => (
                  <TableRow key={payslip.id}>
                    <TableCell className="font-medium">
                      {MONTH_NAMES[payslip.period_month - 1]} {payslip.period_year}
                      {canManage && <DisputeBadge payslipId={payslip.id} />}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{payslip.file_name}</TableCell>
                    <TableCell className="text-right">{formatCurrency(payslip.gross_amount)}</TableCell>
                    <TableCell className="text-right font-medium text-green-600">{formatCurrency(payslip.net_amount)}</TableCell>
                    <TableCell>
                      <BalancesBadge payslip={payslip} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => window.open(payslip.file_url, "_blank")}>
                          <Download className="w-4 h-4" />
                        </Button>
                        {canManage && (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              title="Re-estrai saldi via AI"
                              disabled={extractBalances.isPending}
                              onClick={() => extractBalances.mutate({ payslipId: payslip.id, employeeId })}
                            >
                              {extractBalances.isPending ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <RefreshCw className="w-4 h-4" />
                              )}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              title="Correggi manualmente"
                              onClick={() => setEditBalancesPayslip(payslip)}
                            >
                              <Pencil className="w-4 h-4" />
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => setSelectedPayslipForDisputes(payslip.id)} title="Vedi richieste">
                              <MessageSquare className="w-4 h-4" />
                            </Button>
                            <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => setDeleteId(payslip.id)}>
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <PayslipsUploadDialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen} employeeId={employeeId} employeeName={employeeName} />

      {/* Disputes panel for HR */}
      {selectedPayslipForDisputes && (
        <PayslipDisputesPanel
          payslipId={selectedPayslipForDisputes}
          onClose={() => setSelectedPayslipForDisputes(null)}
          onRespond={(d) => setRespondDispute(d)}
        />
      )}

      <PayslipDisputeResponseDialog open={!!respondDispute} onOpenChange={(open) => !open && setRespondDispute(null)} dispute={respondDispute} />

      <EditBalancesDialog
        payslip={editBalancesPayslip}
        employeeId={employeeId}
        onClose={() => setEditBalancesPayslip(null)}
      />

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare la busta paga?</AlertDialogTitle>
            <AlertDialogDescription>Questa azione non può essere annullata.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Elimina</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

// Inline panel to show disputes for a payslip (HR side)
function PayslipDisputesPanel({ payslipId, onClose, onRespond }: { payslipId: string; onClose: () => void; onRespond: (d: PayslipDispute) => void }) {
  const { data: disputes, isLoading } = usePayslipDisputes(payslipId);

  return (
    <Card className="mt-4">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <MessageSquare className="w-4 h-4" />Richieste dipendente
        </CardTitle>
        <Button variant="ghost" size="sm" onClick={onClose}>Chiudi</Button>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex justify-center py-4"><Loader2 className="w-5 h-5 animate-spin" /></div>
        ) : !disputes || disputes.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">Nessuna richiesta per questa busta paga</p>
        ) : (
          <div className="space-y-3">
            {disputes.map((d) => (
              <div key={d.id} className="border rounded-md p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Badge variant={d.type === "contestazione" ? "destructive" : "secondary"}>
                      {d.type === "contestazione" ? "Contestazione" : "Chiarimento"}
                    </Badge>
                    <Badge variant="outline">{d.status}</Badge>
                  </div>
                  <span className="text-xs text-muted-foreground">{new Date(d.created_at).toLocaleDateString("it-IT")}</span>
                </div>
                <p className="font-medium text-sm">{d.subject}</p>
                <p className="text-sm text-muted-foreground">{d.message}</p>
                {d.hr_response && (
                  <div className="bg-muted/50 rounded p-2 text-sm">
                    <span className="font-medium text-xs">Risposta:</span> {d.hr_response}
                  </div>
                )}
                {(d.status === "aperta" || d.status === "in_lavorazione") && (
                  <Button size="sm" variant="outline" onClick={() => onRespond(d)}>Rispondi</Button>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function EditBalancesDialog({
  payslip,
  employeeId,
  onClose,
}: {
  payslip: Payslip | null;
  employeeId: string;
  onClose: () => void;
}) {
  const update = useUpdatePayslipBalances();
  const [vacBal, setVacBal] = useState<string>("");
  const [vacUsed, setVacUsed] = useState<string>("");
  const [permBal, setPermBal] = useState<string>("");
  const [permUsed, setPermUsed] = useState<string>("");

  // Sync local state when a different payslip is opened
  useEffect(() => {
    if (!payslip) return;
    setVacBal(payslip.vacation_balance_days?.toString() ?? "");
    setVacUsed(payslip.vacation_used_ytd_days?.toString() ?? "");
    setPermBal(payslip.permission_balance_hours?.toString() ?? "");
    setPermUsed(payslip.permission_used_ytd_hours?.toString() ?? "");
  }, [payslip?.id]);

  const handleClose = () => {
    setVacBal(""); setVacUsed(""); setPermBal(""); setPermUsed("");
    onClose();
  };

  const handleSave = async () => {
    if (!payslip) return;
    const toNum = (s: string) => (s.trim() === "" ? null : Number(s.replace(",", ".")));
    await update.mutateAsync({
      payslipId: payslip.id,
      employeeId,
      vacation_balance_days: toNum(vacBal),
      vacation_used_ytd_days: toNum(vacUsed),
      permission_balance_hours: toNum(permBal),
      permission_used_ytd_hours: toNum(permUsed),
    });
    handleClose();
  };

  return (
    <Dialog open={!!payslip} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Correggi saldi manualmente</DialogTitle>
          <DialogDescription>
            {payslip
              ? `Cedolino ${MONTH_NAMES[payslip.period_month - 1]} ${payslip.period_year}. I valori inseriti diventano la fonte di verità per i residui ferie/permessi.`
              : ""}
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="vac-bal">Ferie residue (giorni)</Label>
            <Input id="vac-bal" inputMode="decimal" value={vacBal} onChange={(e) => setVacBal(e.target.value)} placeholder="es. 12" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="vac-used">Ferie usate YTD (giorni)</Label>
            <Input id="vac-used" inputMode="decimal" value={vacUsed} onChange={(e) => setVacUsed(e.target.value)} placeholder="es. 8" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="perm-bal">Permessi/ROL residui (ore)</Label>
            <Input id="perm-bal" inputMode="decimal" value={permBal} onChange={(e) => setPermBal(e.target.value)} placeholder="es. 24" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="perm-used">Permessi usati YTD (ore)</Label>
            <Input id="perm-used" inputMode="decimal" value={permUsed} onChange={(e) => setPermUsed(e.target.value)} placeholder="es. 16" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>Annulla</Button>
          <Button onClick={handleSave} disabled={update.isPending}>
            {update.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Salva
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
