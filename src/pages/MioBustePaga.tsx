import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  FileText, 
  Download, 
  Loader2, 
  Euro,
  Calendar,
  MessageSquare,
  AlertCircle,
  CheckCircle2,
  Clock,
} from "lucide-react";
import { useMyPayslips, MONTH_NAMES, Payslip, downloadPayslipBlob } from "@/hooks/usePayslips";
import { useMyPayslipDisputes, PayslipDispute } from "@/hooks/usePayslipDisputes";
import { useIsMobile } from "@/hooks/use-mobile";
import { useIsCompact } from "@/hooks/use-tablet";
import { useToast } from "@/hooks/use-toast";
import { PayslipDisputeDialog } from "@/components/hr/PayslipDisputeDialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const STATUS_CONFIG: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline"; icon: React.ElementType }> = {
  aperta: { label: "Aperta", variant: "default", icon: AlertCircle },
  in_lavorazione: { label: "In lavorazione", variant: "secondary", icon: Clock },
  risolta: { label: "Risolta", variant: "outline", icon: CheckCircle2 },
  chiusa: { label: "Chiusa", variant: "outline", icon: CheckCircle2 },
};

export default function MioBustePaga() {
  const { data: payslips, isLoading } = useMyPayslips();
  const { data: disputes } = useMyPayslipDisputes();
  const isMobile = useIsMobile();
  const isCompact = useIsCompact();
  const { toast } = useToast();
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [disputePayslip, setDisputePayslip] = useState<Payslip | null>(null);

  const handleDownload = async (payslip: Payslip) => {
    setDownloadingId(payslip.id);
    try {
      const result = await downloadPayslipBlob(payslip.file_url);
      if (result) {
        const url = URL.createObjectURL(result.blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = payslip.file_name || result.filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      } else {
        toast({ title: "Errore", description: "Impossibile scaricare il file", variant: "destructive" });
      }
    } catch {
      toast({ title: "Errore", description: "Errore durante il download", variant: "destructive" });
    } finally {
      setDownloadingId(null);
    }
  };

  const formatCurrency = (amount: number | null) => {
    if (amount === null) return "-";
    return new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(amount);
  };

  const getPayslipLabel = (p: Payslip) => `${MONTH_NAMES[p.period_month - 1]} ${p.period_year}`;

  // Mobile card view
  const PayslipCard = ({ payslip }: { payslip: Payslip }) => (
    <Card className="mb-3">
      <CardContent className="p-4">
        <div className="flex justify-between items-start mb-3">
          <div>
            <p className="font-medium">{getPayslipLabel(payslip)}</p>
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
              <div>
                <span className="text-muted-foreground">Lordo:</span>{" "}
                <span className="font-medium">{formatCurrency(payslip.gross_amount)}</span>
              </div>
            )}
            {payslip.net_amount && (
              <div>
                <span className="text-muted-foreground">Netto:</span>{" "}
                <span className="font-medium text-green-600">{formatCurrency(payslip.net_amount)}</span>
              </div>
            )}
          </div>
        )}
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="flex-1" onClick={() => handleDownload(payslip)} disabled={downloadingId === payslip.id}>
            {downloadingId === payslip.id ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <Download className="w-3 h-3 mr-1" />}
            Scarica PDF
          </Button>
          <Button variant="outline" size="sm" onClick={() => setDisputePayslip(payslip)}>
            <MessageSquare className="w-3 h-3" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );

  // Dispute card
  const DisputeCard = ({ dispute }: { dispute: PayslipDispute }) => {
    const config = STATUS_CONFIG[dispute.status] || STATUS_CONFIG.aperta;
    const Icon = config.icon;
    return (
      <Card className="mb-3">
        <CardContent className="p-4 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Badge variant={dispute.type === "contestazione" ? "destructive" : "secondary"}>
                {dispute.type === "contestazione" ? "Contestazione" : "Chiarimento"}
              </Badge>
              <Badge variant={config.variant}>
                <Icon className="w-3 h-3 mr-1" />
                {config.label}
              </Badge>
            </div>
            <span className="text-xs text-muted-foreground">
              {new Date(dispute.created_at).toLocaleDateString("it-IT")}
            </span>
          </div>
          <p className="font-medium text-sm">{dispute.subject}</p>
          <p className="text-sm text-muted-foreground">{dispute.message}</p>
          {dispute.hr_response && (
            <div className="rounded-md border p-3 bg-muted/50 mt-2">
              <p className="text-xs font-medium text-muted-foreground mb-1">Risposta HR:</p>
              <p className="text-sm">{dispute.hr_response}</p>
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Euro className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Le Mie Buste Paga</h1>
          <p className="text-muted-foreground">Visualizza e scarica le tue buste paga</p>
        </div>
      </div>

      {/* Payslips archive */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="w-5 h-5" />
            Archivio Buste Paga
          </CardTitle>
        </CardHeader>
        <CardContent>
          {(!payslips || payslips.length === 0) ? (
            <div className="text-center py-12 text-muted-foreground">
              <Euro className="w-16 h-16 mx-auto mb-4 opacity-20" />
              <p className="text-lg mb-2">Nessuna busta paga disponibile</p>
              <p className="text-sm">Le buste paga verranno caricate dal reparto HR</p>
            </div>
          ) : isCompact ? (
            <div>{payslips.map((p) => <PayslipCard key={p.id} payslip={p} />)}</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Periodo</TableHead>
                  <TableHead>File</TableHead>
                  <TableHead className="text-right">Lordo</TableHead>
                  <TableHead className="text-right">Netto</TableHead>
                  <TableHead className="text-right">Azioni</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payslips.map((payslip) => (
                  <TableRow key={payslip.id}>
                    <TableCell className="font-medium">{getPayslipLabel(payslip)}</TableCell>
                    <TableCell className="text-muted-foreground">{payslip.file_name}</TableCell>
                    <TableCell className="text-right">{formatCurrency(payslip.gross_amount)}</TableCell>
                    <TableCell className="text-right font-medium text-green-600">{formatCurrency(payslip.net_amount)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => handleDownload(payslip)} disabled={downloadingId === payslip.id}>
                          {downloadingId === payslip.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setDisputePayslip(payslip)} title="Chiedi chiarimento / Contesta">
                          <MessageSquare className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* My disputes */}
      {disputes && disputes.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5" />
              Le Mie Richieste
              <Badge variant="secondary">{disputes.length}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {disputes.map((d) => <DisputeCard key={d.id} dispute={d} />)}
          </CardContent>
        </Card>
      )}

      {/* Dispute dialog */}
      {disputePayslip && (
        <PayslipDisputeDialog
          open={!!disputePayslip}
          onOpenChange={(open) => !open && setDisputePayslip(null)}
          payslipId={disputePayslip.id}
          payslipLabel={getPayslipLabel(disputePayslip)}
        />
      )}
    </div>
  );
}
