import { useState, useEffect } from "react";
import { FileText, Download, Send, Loader2, Check, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useTicketPhotos, useTicketSignatures, useTicketReports, useSaveReport, useMarkReportSent } from "@/hooks/useTecnicoDocumentation";
import { useTechnicianTicket } from "@/hooks/useTechnicianTickets";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import jsPDF from "jspdf";

interface TecnicoReportGeneratorProps {
  ticketId: string;
  onComplete?: () => void;
}

export function TecnicoReportGenerator({ ticketId, onComplete }: TecnicoReportGeneratorProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [customerEmail, setCustomerEmail] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const { currentCompany } = useCompanyContext();
  const { data: ticket } = useTechnicianTicket(ticketId);
  const { data: employee } = useCurrentEmployee();
  const { data: photos = [] } = useTicketPhotos(ticketId);
  const { data: signatures = [] } = useTicketSignatures(ticketId);
  const { data: reports = [] } = useTicketReports(ticketId);
  const saveReport = useSaveReport();
  const markReportSent = useMarkReportSent();

  // Pre-fill customer email from ticket data
  useEffect(() => {
    const email = (ticket as any)?.client?.email || (ticket as any)?.client?.tech_contact_email || '';
    if (email && !customerEmail) setCustomerEmail(email);
  }, [ticket]);

  // Generate PDF using LARA-style layout (same as TecnicoReportPrint)
  const generatePDF = async (): Promise<Blob> => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 15;
    const contentWidth = pageWidth - 2 * margin;
    let yPos = margin;

    const navy: [number, number, number] = [0, 51, 102];
    const black: [number, number, number] = [51, 51, 51];
    const muted: [number, number, number] = [128, 128, 128];
    const borderColor: [number, number, number] = [200, 200, 200];
    const green: [number, number, number] = [0, 128, 0];
    const red: [number, number, number] = [200, 60, 0];

    const drawLine = (y: number, color = borderColor) => {
      doc.setDrawColor(color[0], color[1], color[2]);
      doc.setLineWidth(0.3);
      doc.line(margin, y, pageWidth - margin, y);
    };

    const txt = (text: string | string[], x: number, y: number, opts: any = {}) => {
      doc.setFontSize(opts.fontSize || 10);
      doc.setFont('helvetica', opts.fontStyle || 'normal');
      const c = opts.color || black;
      doc.setTextColor(c[0], c[1], c[2]);
      doc.text(text, x, y, opts);
    };

    const checkPage = (needed: number) => {
      if (yPos + needed > pageHeight - 20) {
        doc.addPage();
        yPos = margin;
      }
    };

    // Fetch full ticket data
    let fullTicket: any = null;
    {
      const { data } = await supabase
        .from('tickets')
        .select(`
          *,
          client:clients(company_name, installation_address, legal_address, vat_number, fiscal_code, phone, phone2, tech_contact_name, tech_contact_phone, tech_contact_email, email),
          machine:machines(brand, model, serial_number)
        `)
        .eq('id', ticketId)
        .single();
      fullTicket = data;
    }

    // Fetch price list: client-specific first, then company default
    let defaultPriceList: any = null;
    if (fullTicket?.client_id) {
      const { data: client } = await supabase
        .from('clients')
        .select('service_price_list_id')
        .eq('id', fullTicket.client_id)
        .single();
      if (client?.service_price_list_id) {
        const { data: pl } = await supabase
          .from('service_price_lists')
          .select('*')
          .eq('id', client.service_price_list_id)
          .single();
        defaultPriceList = pl;
      }
    }
    if (!defaultPriceList && employee?.company_id) {
      const { data: pl } = await supabase
        .from('service_price_lists')
        .select('*')
        .eq('company_id', employee.company_id)
        .eq('is_default', true)
        .maybeSingle();
      defaultPriceList = pl;
    }

    // Fetch company data
    let companyData: any = null;
    if (employee?.company_id) {
      const { data } = await supabase.from('companies').select('*').eq('id', employee.company_id).single();
      companyData = data;
    }

    // Load logo
    let logoImg: HTMLImageElement | null = null;
    let logoRatio = 2;
    if (companyData?.logo_url) {
      try {
        const result = await new Promise<{ img: HTMLImageElement; ratio: number }>((resolve, reject) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => resolve({ img, ratio: img.naturalWidth / img.naturalHeight });
          img.onerror = reject;
          img.src = companyData.logo_url;
        });
        logoImg = result.img;
        logoRatio = result.ratio;
      } catch (e) { console.log('Logo load failed:', e); }
    }

    // Fetch all sessions
    const { data: allSessions = [] } = await supabase
      .from('intervention_sessions')
      .select('*, employee:employees!employee_id(first_name, last_name)')
      .eq('ticket_id', ticketId)
      .order('started_at', { ascending: true });

    // Fetch materials
    const { data: materialsData } = await supabase.from('ticket_materials').select('*').eq('ticket_id', ticketId);
    const materials = materialsData || [];

    // Fetch signature from ticket_signatures
    let dbSignatureImg: string | null = null;
    let dbSignerName: string | null = null;
    if (signatures.length > 0) {
      const latestSig = signatures[0];
      dbSignerName = latestSig.signer_name;
      try {
        const sigImg = new Image();
        sigImg.crossOrigin = 'anonymous';
        await new Promise<void>((resolve, reject) => {
          sigImg.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = sigImg.naturalWidth;
            canvas.height = sigImg.naturalHeight;
            const ctx = canvas.getContext('2d');
            ctx?.drawImage(sigImg, 0, 0);
            dbSignatureImg = canvas.toDataURL('image/png');
            resolve();
          };
          sigImg.onerror = reject;
          sigImg.src = latestSig.signature_url;
        });
      } catch (e) { console.log('Signature load failed:', e); }
    }

    // Check contract
    let billingType: 'contratto' | 'pagamento' = 'pagamento';
    let contractNumber: string | undefined;
    if (ticket?.contract_id) {
      const { data: contract } = await supabase.from('contracts').select('contract_number').eq('id', ticket.contract_id).single();
      if (contract) { billingType = 'contratto'; contractNumber = contract.contract_number; }
    }

    const billingLabel = billingType === 'contratto' ? 'In Contratto' : 'Pagamento tariffa oraria';
    const ticketNumber = ticket?.ticket_number || `T-${ticketId.substring(0, 8).toUpperCase()}`;
    const closedDate = format(new Date(), 'dd/MM/yyyy - HH:mm', { locale: it });

    // ============ LOGO ============
    if (logoImg) {
      const maxLogoW = 70; const maxLogoH = 18;
      let logoW = maxLogoW; let logoH = logoW / logoRatio;
      if (logoH > maxLogoH) { logoH = maxLogoH; logoW = logoH * logoRatio; }
      try {
        const canvas = document.createElement('canvas');
        canvas.width = logoImg.naturalWidth; canvas.height = logoImg.naturalHeight;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(logoImg, 0, 0);
        doc.addImage(canvas.toDataURL('image/png'), 'PNG', margin, yPos, logoW, logoH);
      } catch (e) { console.log('Logo render failed'); }
      yPos += 20;
    }

    // ============ TITLE ============
    txt('RAPPORTO INTERVENTO TECNICO', pageWidth / 2, yPos + 2, { fontSize: 16, fontStyle: 'bold', color: navy, align: 'center' });
    yPos += 10;
    txt(`N.: ${ticketNumber} del: ${closedDate}`, pageWidth / 2, yPos, { fontSize: 10, fontStyle: 'bold', align: 'center' });
    yPos += 8;

    // ============ COMPANY + TYPE BOX ============
    doc.setFillColor(245, 245, 245);
    doc.rect(margin, yPos, contentWidth, 26, 'F');
    drawLine(yPos);

    const companyName = companyData?.name || 'Azienda';
    const companyAddr = companyData ? `${companyData.address || ''}, ${companyData.postal_code || ''} - ${companyData.city || ''} (${companyData.province || ''})` : '';
    txt(companyName, margin + 3, yPos + 5, { fontSize: 10, fontStyle: 'bold' });
    if (companyAddr.length > 5) txt(companyAddr, margin + 3, yPos + 10, { fontSize: 8, color: muted });
    if (companyData?.vat_number) txt(`P. IVA / C. F. ${companyData.vat_number}`, margin + 3, yPos + 15, { fontSize: 8, color: muted });

    txt(`Tipo Log: ${(ticket?.ticket_type || 'Assistenza')}`, pageWidth - margin - 3, yPos + 5, { fontSize: 8, align: 'right' });
    txt(`Addebito: ${billingLabel}`, pageWidth - margin - 3, yPos + 10, {
      fontSize: 8, fontStyle: 'bold', align: 'right',
      color: billingType === 'contratto' ? green : red,
    });
    if (contractNumber) txt(`Contratto: ${contractNumber}`, pageWidth - margin - 3, yPos + 15, { fontSize: 8, align: 'right' });

    drawLine(yPos + 26);
    yPos += 33;

    // ============ DATI CLIENTE ============
    txt('Dati cliente:', margin, yPos, { fontSize: 11, fontStyle: 'bold', color: navy });
    yPos += 7;
    const cl = fullTicket?.client;
    const rowH = 5.5;
    const labelW = 28;
    const clientRows: [string, string][] = [
      ['Cliente:', cl?.company_name || '-'],
      ...(cl?.vat_number ? [['P. IVA:', cl.vat_number] as [string, string]] : []),
      ['Indirizzo:', cl?.installation_address || cl?.legal_address || '-'],
    ];
    clientRows.forEach(([label, value]) => {
      doc.setDrawColor(borderColor[0], borderColor[1], borderColor[2]);
      doc.rect(margin, yPos - 3.5, labelW, rowH);
      doc.rect(margin + labelW, yPos - 3.5, contentWidth - labelW, rowH);
      txt(label, margin + 2, yPos, { fontSize: 8, fontStyle: 'bold' });
      txt(value, margin + labelW + 2, yPos, { fontSize: 8 });
      yPos += rowH;
    });
    yPos += 5;

    // ============ MACCHINA ============
    if (ticket?.machine) {
      checkPage(20);
      txt('Macchina:', margin, yPos, { fontSize: 11, fontStyle: 'bold', color: navy });
      yPos += 7;
      const machRows: [string, string][] = [
        ['Marca/Modello:', `${ticket.machine.brand || ''} ${ticket.machine.model || ''}`.trim() || '-'],
        ...(ticket.machine.serial_number ? [['Matricola:', ticket.machine.serial_number] as [string, string]] : []),
      ];
      machRows.forEach(([label, value]) => {
        doc.setDrawColor(borderColor[0], borderColor[1], borderColor[2]);
        doc.rect(margin, yPos - 3.5, labelW, rowH);
        doc.rect(margin + labelW, yPos - 3.5, contentWidth - labelW, rowH);
        txt(label, margin + 2, yPos, { fontSize: 8, fontStyle: 'bold' });
        txt(value, margin + labelW + 2, yPos, { fontSize: 8 });
        yPos += rowH;
      });
      yPos += 5;
    }

    // ============ OGGETTO ============
    checkPage(15);
    txt('Oggetto Richiesta:', margin, yPos, { fontSize: 11, fontStyle: 'bold', color: navy });
    yPos += 6;
    const subjectLines = doc.splitTextToSize(ticket?.subject || 'Intervento tecnico', contentWidth);
    txt(subjectLines, margin, yPos, { fontSize: 9 });
    yPos += subjectLines.length * 4 + 3;

    if (ticket?.description) {
      checkPage(15);
      txt('Dettaglio Richiesta:', margin, yPos, { fontSize: 11, fontStyle: 'bold', color: navy });
      yPos += 6;
      const descLines = doc.splitTextToSize(ticket.description, contentWidth);
      txt(descLines, margin, yPos, { fontSize: 9, color: muted });
      yPos += descLines.length * 4 + 5;
    }

    drawLine(yPos);
    yPos += 7;

    // ============ ATTIVITÀ ============
    const sessions = allSessions.length > 0 ? allSessions : [{
      id: 'manual',
      started_at: new Date().toISOString(),
      ended_at: new Date().toISOString(),
      notes: '',
      employee: employee ? { first_name: employee.first_name, last_name: employee.last_name } : null,
      status: 'completed',
      travel_duration_minutes: null,
    }];

    let totalLaborHours = 0;
    let totalTravelHours = 0;
    let totalDistanceKm = 0;

    // Pre-calculate totals for cost calculation
    sessions.forEach((sess: any) => {
      const sS = new Date(sess.started_at);
      const sE = new Date(sess.ended_at || new Date().toISOString());
      totalLaborHours += Math.round(((sE.getTime() - sS.getTime()) / (1000 * 60 * 60)) * 100) / 100;
      totalTravelHours += sess.travel_duration_minutes ? Math.round((sess.travel_duration_minutes / 60) * 100) / 100 : 0;
      totalDistanceKm += sess.actual_distance_km || 0;
    });

    // Calculate materials cost
    const totalMaterialsCost = materials.reduce((sum: number, m: any) => sum + (m.total_cost || 0), 0);

    // Dynamic cost calculation using price list when ticket costs are empty
    let calcTotalCost = fullTicket?.total_cost || 0;
    const isForfait = fullTicket?.is_forfait === true;
    const forfaitAmount = fullTicket?.forfait_amount || 0;

    if (isForfait && forfaitAmount > 0) {
      calcTotalCost = forfaitAmount;
    } else if (calcTotalCost === 0 && defaultPriceList) {
      const interventionType = ticket?.ticket_type === 'laboratorio' ? 'laboratory' : ticket?.ticket_type === 'remoto' ? 'remote' : 'on_site';
      const hourlyRate = interventionType === 'on_site'
        ? defaultPriceList.hourly_rate_onsite
        : interventionType === 'laboratory'
          ? defaultPriceList.hourly_rate_lab
          : defaultPriceList.hourly_rate_remote;

      const callFee = (interventionType === 'on_site' || (interventionType === 'laboratory' && defaultPriceList.call_fee_applies_lab))
        ? defaultPriceList.call_fee : 0;
      const laborCost = totalLaborHours * hourlyRate;

      let travelCost = 0;
      if (interventionType === 'on_site' && totalDistanceKm > 0) {
        const totalKm = defaultPriceList.round_trip ? totalDistanceKm * 2 : totalDistanceKm;
        const billableKm = Math.max(0, totalKm - (defaultPriceList.km_threshold_free || 0));
        travelCost = billableKm * (defaultPriceList.km_rate || 0);
      }

      calcTotalCost = callFee + laborCost + travelCost + totalMaterialsCost;
    }

    // Reset for per-session rendering
    totalLaborHours = 0;
    totalTravelHours = 0;

    sessions.forEach((sess: any, idx: number) => {
      checkPage(45);
      const sStart = new Date(sess.started_at);
      const sEnd = new Date(sess.ended_at || new Date().toISOString());
      const durH = Math.round(((sEnd.getTime() - sStart.getTime()) / (1000 * 60 * 60)) * 100) / 100;
      const travelH = sess.travel_duration_minutes ? Math.round((sess.travel_duration_minutes / 60) * 100) / 100 : 0;
      totalLaborHours += durH;
      totalTravelHours += travelH;

      const techName = sess.employee ? `${sess.employee.first_name || ''} ${sess.employee.last_name || ''}`.trim() : 'Tecnico';

      txt(`Attività ${idx + 1}`, margin, yPos, { fontSize: 11, fontStyle: 'bold', color: navy });
      yPos += 6;
      txt(`Data: ${format(sStart, 'dd/MM/yyyy', { locale: it })} - ${format(sStart, 'HH:mm')} / ${format(sEnd, 'HH:mm')} - Durata: ${durH.toFixed(2)}h`, margin, yPos, { fontSize: 7.5, color: muted });
      yPos += 6;

      doc.setFillColor(235, 235, 235);
      doc.rect(margin, yPos - 3.5, contentWidth, 6, 'F');
      txt('Tecnico', margin + 2, yPos, { fontSize: 8, fontStyle: 'bold' });
      txt('Dalle', margin + 55, yPos, { fontSize: 8, fontStyle: 'bold' });
      txt('Alle', margin + 80, yPos, { fontSize: 8, fontStyle: 'bold' });
      txt('Durata', margin + 105, yPos, { fontSize: 8, fontStyle: 'bold' });
      yPos += 6;

      doc.setDrawColor(borderColor[0], borderColor[1], borderColor[2]);
      doc.rect(margin, yPos - 3.5, contentWidth, 5.5);
      txt(techName, margin + 2, yPos, { fontSize: 8 });
      txt(format(sStart, 'HH:mm'), margin + 55, yPos, { fontSize: 8 });
      txt(format(sEnd, 'HH:mm'), margin + 80, yPos, { fontSize: 8 });
      txt(durH.toFixed(2), margin + 105, yPos, { fontSize: 8 });
      yPos += 7;

      if (sess.notes) {
        txt('Attività Svolta:', margin, yPos, { fontSize: 8, fontStyle: 'bold' });
        yPos += 4;
        const noteLines = doc.splitTextToSize(sess.notes, contentWidth);
        checkPage(noteLines.length * 3.5 + 10);
        txt(noteLines, margin, yPos, { fontSize: 8 });
        yPos += noteLines.length * 3.5 + 3;
      }
      yPos += 5;
      drawLine(yPos);
      yPos += 7;
    });

    // ============ MATERIALI ============
    if (materials.length > 0) {
      checkPage(30);
      txt('Materiali Utilizzati:', margin, yPos, { fontSize: 11, fontStyle: 'bold', color: navy });
      yPos += 7;
      materials.forEach((mat: any) => {
        checkPage(6);
        txt(`• ${mat.material_name || '-'} (x${mat.quantity || 1}) - € ${(mat.total_cost || 0).toFixed(2)}`, margin, yPos, { fontSize: 8 });
        yPos += 5;
      });
      yPos += 5;
    }

    // ============ RIEPILOGO ============
    checkPage(40);
    txt('Riepilogo:', margin, yPos, { fontSize: 11, fontStyle: 'bold', color: navy });
    yPos += 7;
    txt(`Ore Lavoro: ${totalLaborHours.toFixed(2)}`, margin, yPos, { fontSize: 8 });
    txt(`Ore Viaggio: ${totalTravelHours.toFixed(2)}`, margin + 60, yPos, { fontSize: 8 });
    yPos += 6;

    txt(`Totale: € ${calcTotalCost.toFixed(2)} + IVA`, pageWidth - margin - 3, yPos, {
      fontSize: 11, fontStyle: 'bold', align: 'right', color: navy,
    });
    yPos += 12;

    // ============ FIRMA ============
    checkPage(50);
    drawLine(yPos);
    yPos += 8;

    const sigBoxW = contentWidth / 2 - 5;
    doc.setDrawColor(borderColor[0], borderColor[1], borderColor[2]);
    doc.rect(margin, yPos, sigBoxW, 40);
    txt('Il cliente (Timbro e Firma)', margin + sigBoxW / 2, yPos + 5, { fontSize: 9, fontStyle: 'bold', align: 'center' });

    if (dbSignatureImg) {
      try { doc.addImage(dbSignatureImg, 'PNG', margin + 10, yPos + 10, sigBoxW - 20, 20); } catch {}
    }
    if (dbSignerName) {
      txt(dbSignerName, margin + sigBoxW / 2, yPos + 36, { fontSize: 8, align: 'center', color: muted });
    }
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.2);
    doc.line(margin + 10, yPos + 32, margin + sigBoxW - 10, yPos + 32);

    const techBoxX = margin + sigBoxW + 10;
    doc.setDrawColor(borderColor[0], borderColor[1], borderColor[2]);
    doc.rect(techBoxX, yPos, sigBoxW, 40);
    const techNameFinal = employee ? `${employee.first_name || ''} ${employee.last_name || ''}`.trim() : 'Tecnico';
    txt('Il Tecnico', techBoxX + sigBoxW / 2, yPos + 5, { fontSize: 9, fontStyle: 'bold', align: 'center' });
    txt(techNameFinal, techBoxX + sigBoxW / 2, yPos + 22, { fontSize: 11, fontStyle: 'bold', align: 'center' });
    doc.line(techBoxX + 10, yPos + 32, techBoxX + sigBoxW - 10, yPos + 32);

    // Footer
    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      txt(`Pagina ${i} di ${totalPages}`, pageWidth - margin, pageHeight - 8, { fontSize: 7, color: muted, align: 'right' });
      txt(`Generato il ${format(new Date(), 'dd/MM/yyyy HH:mm', { locale: it })}`, margin, pageHeight - 8, { fontSize: 7, color: muted });
    }

    return doc.output('blob');
  };

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      const pdfBlob = await generatePDF();
      await saveReport.mutateAsync({ ticketId, pdfBlob, reportType: 'intervention' });
      toast.success('Report generato e salvato');
    } catch (error) {
      console.error('Error generating report:', error);
      toast.error('Errore nella generazione del report');
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePreview = async () => {
    setIsGenerating(true);
    try {
      const pdfBlob = await generatePDF();
      const url = URL.createObjectURL(pdfBlob);
      setPreviewUrl(url);
    } catch (error) {
      console.error('Error generating preview:', error);
      toast.error("Errore nella generazione dell'anteprima");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = async () => {
    setIsGenerating(true);
    try {
      const pdfBlob = await generatePDF();
      const url = URL.createObjectURL(pdfBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Rapporto_${ticket?.ticket_number || ticketId}_${format(new Date(), 'yyyyMMdd')}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Report scaricato');
    } catch (error) {
      console.error('Error downloading report:', error);
      toast.error('Errore nel download del report');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSendEmail = async (reportUrl?: string, reportId?: string) => {
    if (!customerEmail) {
      toast.error("Inserisci l'email del cliente");
      return;
    }
    setIsSending(true);
    try {
      let finalReportUrl = reportUrl;
      let finalReportId = reportId;

      if (!finalReportUrl) {
        const pdfBlob = await generatePDF();
        const savedReport = await saveReport.mutateAsync({ ticketId, pdfBlob, reportType: 'intervention' });
        finalReportUrl = savedReport.report_url;
        finalReportId = savedReport.id;
      }

      const { error } = await supabase.functions.invoke('send-report-email', {
        body: {
          to: customerEmail,
          customerName: (ticket as any)?.client?.company_name || '',
          ticketNumber: ticket?.ticket_number || '',
          ticketSubject: ticket?.subject || '',
          reportUrl: finalReportUrl,
          companyName: currentCompany?.name || '',
          companyEmail: (currentCompany as any)?.email || '',
          companyPhone: (currentCompany as any)?.phone || '',
          companyAddress: currentCompany ? `${(currentCompany as any)?.address || ''}, ${(currentCompany as any)?.postal_code || ''} ${(currentCompany as any)?.city || ''} (${(currentCompany as any)?.province || ''})` : '',
          companyVat: (currentCompany as any)?.vat_number || '',
          companyWebsite: (currentCompany as any)?.website || '',
          companyLogoUrl: (currentCompany as any)?.logo_url || '',
        },
      });

      if (error) throw error;

      if (finalReportId) {
        await markReportSent.mutateAsync({ reportId: finalReportId, ticketId, customerEmail });
      }

      toast.success('Rapportino inviato al cliente via email');
    } catch (error) {
      console.error('Error sending report email:', error);
      toast.error("Errore nell'invio dell'email");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Report History with status badges */}
      {reports.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Storico Report</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {reports.map((report) => (
              <div
                key={report.id}
                className="flex items-center justify-between p-2 bg-muted/50 rounded-lg"
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium">
                      {format(new Date(report.generated_at), 'dd MMM yyyy HH:mm', { locale: it })}
                    </p>
                    {report.sent_to_customer ? (
                      <div className="flex items-center gap-1">
                        <Badge variant="default" className="text-[10px] px-1.5 py-0 bg-green-600 hover:bg-green-700">
                          <Check className="h-2.5 w-2.5 mr-0.5" />
                          Inviato
                        </Badge>
                        {report.customer_email && (
                          <span className="text-[10px] text-muted-foreground truncate">
                            {report.customer_email}
                          </span>
                        )}
                        {report.sent_at && (
                          <span className="text-[10px] text-muted-foreground">
                            il {format(new Date(report.sent_at), 'dd/MM HH:mm')}
                          </span>
                        )}
                      </div>
                    ) : (
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                        Non inviato
                      </Badge>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => window.open(report.report_url, '_blank')}
                    title="Scarica"
                  >
                    <Download className="h-4 w-4" />
                  </Button>
                  {!report.sent_to_customer && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleSendEmail(report.report_url, report.id)}
                      disabled={isSending || !customerEmail}
                      title="Invia al cliente"
                    >
                      {isSending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Generate New Report */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Genera Nuovo Report</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Summary */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2 bg-muted rounded-lg">
              <p className="text-2xl font-bold">{photos.length}</p>
              <p className="text-xs text-muted-foreground">Foto</p>
            </div>
            <div className="p-2 bg-muted rounded-lg">
              <p className="text-2xl font-bold">{signatures.length}</p>
              <p className="text-xs text-muted-foreground">Firme</p>
            </div>
            <div className="p-2 bg-muted rounded-lg">
              <p className="text-2xl font-bold">{reports.length}</p>
              <p className="text-xs text-muted-foreground">Report</p>
            </div>
          </div>

          {/* Customer Email */}
          <div>
            <Label htmlFor="customerEmail">Email Cliente</Label>
            <Input
              id="customerEmail"
              type="email"
              placeholder="email@cliente.it"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              className="mt-1"
            />
          </div>

          {/* Actions */}
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              onClick={handlePreview}
              disabled={isGenerating}
            >
              {isGenerating ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Eye className="h-4 w-4 mr-2" />
              )}
              Anteprima
            </Button>
            <Button
              variant="outline"
              onClick={handleDownload}
              disabled={isGenerating}
            >
              {isGenerating ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Download className="h-4 w-4 mr-2" />
              )}
              Scarica
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Button
              className="w-full"
              onClick={handleGenerate}
              disabled={isGenerating || saveReport.isPending}
            >
              {isGenerating || saveReport.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <FileText className="h-4 w-4 mr-2" />
              )}
              Genera e Salva
            </Button>
            <Button
              className="w-full"
              variant="default"
              onClick={() => handleSendEmail()}
              disabled={isGenerating || isSending || !customerEmail}
            >
              {isSending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Send className="h-4 w-4 mr-2" />
              )}
              Invia al Cliente
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Preview Modal */}
      {previewUrl && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-background rounded-lg w-full max-w-3xl h-[80vh] flex flex-col">
            <div className="flex items-center justify-between p-4 border-b">
              <h3 className="font-semibold">Anteprima Report</h3>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const a = document.createElement('a');
                    a.href = previewUrl;
                    a.download = `Rapporto_${ticket?.ticket_number || ticketId}_${format(new Date(), 'yyyyMMdd')}.pdf`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                  }}
                >
                  <Download className="h-4 w-4 mr-1" />
                  Scarica
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    URL.revokeObjectURL(previewUrl);
                    setPreviewUrl(null);
                  }}
                >
                  Chiudi
                </Button>
              </div>
            </div>
            <div className="flex-1 overflow-hidden">
              <object
                data={previewUrl}
                type="application/pdf"
                className="w-full h-full"
              >
                <div className="flex flex-col items-center justify-center h-full gap-4 p-8">
                  <FileText className="h-16 w-16 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground text-center">
                    Il tuo browser non supporta l'anteprima PDF integrata.
                  </p>
                  <Button
                    variant="default"
                    size="sm"
                    onClick={() => {
                      const a = document.createElement('a');
                      a.href = previewUrl;
                      a.download = `Rapporto_${ticket?.ticket_number || ticketId}.pdf`;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                    }}
                  >
                    <Download className="h-4 w-4 mr-1" />
                    Scarica PDF
                  </Button>
                </div>
              </object>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
