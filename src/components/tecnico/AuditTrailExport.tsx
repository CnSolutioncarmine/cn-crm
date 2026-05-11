import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FileText, Download, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import jsPDF from "jspdf";

interface AuditTrailExportProps {
  ticketId: string;
  ticketNumber?: string;
  variant?: "button" | "icon";
  className?: string;
}

export function AuditTrailExport({ ticketId, ticketNumber, variant = "button", className }: AuditTrailExportProps) {
  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async (exportFormat: "json" | "pdf") => {
    setIsExporting(true);
    try {
      // Fetch all signatures for this ticket
      const { data: signatures } = await supabase
        .from("ticket_report_signatures" as any)
        .select("*")
        .eq("ticket_id", ticketId)
        .order("created_at", { ascending: true });

      // Fetch activity logs for each signature
      const signatureIds = (signatures || []).map((s: any) => s.id);
      let activityLogs: any[] = [];
      if (signatureIds.length > 0) {
        const { data } = await supabase
          .from("signature_activity_log")
          .select("*")
          .in("signature_id", signatureIds)
          .order("created_at", { ascending: true });
        activityLogs = data || [];
      }

      // Fetch ticket info
      const { data: ticket } = await supabase
        .from("tickets")
        .select("ticket_number, subject, client:clients(company_name), machine:machines(brand, model, serial_number)")
        .eq("id", ticketId)
        .single();

      const auditData = {
        exportDate: new Date().toISOString(),
        ticket: {
          id: ticketId,
          number: (ticket as any)?.ticket_number || ticketNumber || ticketId.substring(0, 8),
          subject: (ticket as any)?.subject,
          client: (ticket as any)?.client?.company_name,
          machine: (ticket as any)?.machine ? `${(ticket as any).machine.brand} ${(ticket as any).machine.model} (S/N: ${(ticket as any).machine.serial_number || '-'})` : null,
        },
        signatures: (signatures || []).map((s: any) => ({
          id: s.id,
          type: s.signature_type,
          method: s.signature_method || "otp",
          signerName: s.signer_name,
          signerRole: s.signer_role,
          signerContact: s.signer_contact,
          status: s.status,
          createdAt: s.created_at,
          verifiedAt: s.otp_verified_at,
          ipAddress: s.ip_address,
          userAgent: s.user_agent,
          deviceInfo: s.device_info,
          documentHash: s.document_hash,
          collectedOffline: s.collected_offline,
          offlineTimestamp: s.offline_timestamp,
          syncedAt: s.synced_at,
        })),
        activityLog: activityLogs.map((l: any) => ({
          id: l.id,
          signatureId: l.signature_id,
          action: l.action,
          method: l.method,
          ipAddress: l.ip_address,
          userAgent: l.user_agent,
          metadata: l.metadata,
          createdAt: l.created_at,
        })),
      };

      if (exportFormat === "json") {
        const blob = new Blob([JSON.stringify(auditData, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `AuditTrail_${auditData.ticket.number}_${format(new Date(), "yyyyMMdd")}.json`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success("Audit trail esportato (JSON)");
      } else {
        // Generate PDF
        const doc = new jsPDF({ unit: "mm", format: "a4" });
        const margin = 15;
        const pageWidth = doc.internal.pageSize.getWidth();
        const contentWidth = pageWidth - 2 * margin;
        let y = margin;

        const navy: [number, number, number] = [0, 51, 102];
        const black: [number, number, number] = [51, 51, 51];
        const muted: [number, number, number] = [128, 128, 128];

        doc.setFontSize(14);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(navy[0], navy[1], navy[2]);
        doc.text("AUDIT TRAIL - FIRMA RAPPORTINO", pageWidth / 2, y, { align: "center" });
        y += 10;

        doc.setFontSize(9);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(black[0], black[1], black[2]);
        doc.text(`Ticket: ${auditData.ticket.number}`, margin, y);
        doc.text(`Esportato: ${format(new Date(), "dd/MM/yyyy HH:mm", { locale: it })}`, pageWidth - margin, y, { align: "right" });
        y += 5;
        if (auditData.ticket.client) { doc.text(`Cliente: ${auditData.ticket.client}`, margin, y); y += 5; }
        if (auditData.ticket.machine) { doc.text(`Macchina: ${auditData.ticket.machine}`, margin, y); y += 5; }
        y += 5;

        // Signatures
        doc.setFontSize(11);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(navy[0], navy[1], navy[2]);
        doc.text("Firme", margin, y);
        y += 7;

        auditData.signatures.forEach((sig, idx) => {
          if (y > 260) { doc.addPage(); y = margin; }
          doc.setFontSize(9);
          doc.setFont("helvetica", "bold");
          doc.setTextColor(black[0], black[1], black[2]);
          doc.text(`Firma ${idx + 1}: ${sig.type} (${sig.method})`, margin, y);
          y += 5;
          doc.setFont("helvetica", "normal");
          doc.setFontSize(8);
          doc.text(`Firmatario: ${sig.signerName} - Ruolo: ${sig.signerRole || "-"}`, margin + 4, y); y += 4;
          doc.text(`Stato: ${sig.status} - Creata: ${sig.createdAt ? format(new Date(sig.createdAt), "dd/MM/yyyy HH:mm:ss", { locale: it }) : "-"}`, margin + 4, y); y += 4;
          if (sig.verifiedAt) { doc.text(`Verificata: ${format(new Date(sig.verifiedAt), "dd/MM/yyyy HH:mm:ss", { locale: it })}`, margin + 4, y); y += 4; }
          if (sig.ipAddress) { doc.text(`IP: ${sig.ipAddress}`, margin + 4, y); y += 4; }
          if (sig.documentHash) { doc.text(`Hash: SHA256:${sig.documentHash}`, margin + 4, y); y += 4; }
          if (sig.collectedOffline) { doc.text(`Raccolta offline: ${sig.offlineTimestamp || "sì"} - Sincronizzata: ${sig.syncedAt || "-"}`, margin + 4, y); y += 4; }
          y += 3;
        });

        // Activity Log
        y += 5;
        if (y > 250) { doc.addPage(); y = margin; }
        doc.setFontSize(11);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(navy[0], navy[1], navy[2]);
        doc.text("Log Attività", margin, y);
        y += 7;

        auditData.activityLog.forEach((log) => {
          if (y > 270) { doc.addPage(); y = margin; }
          doc.setFontSize(7.5);
          doc.setFont("helvetica", "normal");
          doc.setTextColor(muted[0], muted[1], muted[2]);
          const ts = log.createdAt ? format(new Date(log.createdAt), "dd/MM/yyyy HH:mm:ss", { locale: it }) : "-";
          doc.text(`${ts} | ${log.action} | ${log.method || "-"} | IP: ${log.ipAddress || "-"}`, margin, y);
          y += 4;
        });

        doc.save(`AuditTrail_${auditData.ticket.number}_${format(new Date(), "yyyyMMdd")}.pdf`);
        toast.success("Audit trail esportato (PDF)");
      }
    } catch (error) {
      console.error("Error exporting audit trail:", error);
      toast.error("Errore nell'esportazione dell'audit trail");
    } finally {
      setIsExporting(false);
    }
  };

  if (variant === "icon") {
    return (
      <div className={`flex gap-1 ${className || ""}`}>
        <Button variant="ghost" size="icon" onClick={() => handleExport("json")} disabled={isExporting} title="Esporta JSON">
          {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
        </Button>
        <Button variant="ghost" size="icon" onClick={() => handleExport("pdf")} disabled={isExporting} title="Esporta PDF">
          <Download className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  return (
    <div className={`flex gap-2 ${className || ""}`}>
      <Button variant="outline" size="sm" onClick={() => handleExport("json")} disabled={isExporting}>
        {isExporting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <FileText className="h-4 w-4 mr-1" />}
        Audit JSON
      </Button>
      <Button variant="outline" size="sm" onClick={() => handleExport("pdf")} disabled={isExporting}>
        <Download className="h-4 w-4 mr-1" />
        Audit PDF
      </Button>
    </div>
  );
}
