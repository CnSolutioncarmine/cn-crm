import { useState, useEffect } from "react";
import { FileText, Download, Loader2, Printer, Save, Send, Check, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useTechnicianTicket } from "@/hooks/useTechnicianTickets";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useActiveSession } from "@/hooks/useInterventionSession";
import { useTicketReports, useTicketSignatures, useSaveReport, useMarkReportSent } from "@/hooks/useTecnicoDocumentation";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { toast } from "sonner";
import jsPDF from "jspdf";
import { supabase } from "@/integrations/supabase/client";
import { computeSHA256 } from "@/hooks/useReportSignature";

interface TecnicoReportPrintProps {
  ticketId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  autoAction?: 'preview' | 'download' | 'email';
  autoEmail?: string;
}

export function TecnicoReportPrint({ ticketId, open, onOpenChange, autoAction, autoEmail }: TecnicoReportPrintProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewBlob, setPreviewBlob] = useState<Blob | null>(null);
  const [activityNotes, setActivityNotes] = useState('');
  const [signerName, setSignerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');

  const { currentCompany } = useCompanyContext();
  const { data: ticket } = useTechnicianTicket(ticketId);
  const { data: employee } = useCurrentEmployee();
  const { data: activeSession } = useActiveSession(employee?.id);
  const { data: reports = [] } = useTicketReports(ticketId);
  const { data: dbSignatures = [] } = useTicketSignatures(ticketId);
  const saveReport = useSaveReport();
  const markReportSent = useMarkReportSent();

  const isThisTicketActive = activeSession?.ticket_id === ticketId;

  // Pre-fill customer email
  useEffect(() => {
    const email = (ticket as any)?.client?.email || (ticket as any)?.client?.tech_contact_email || '';
    if (email && !customerEmail) setCustomerEmail(email);
  }, [ticket]);

  // Handle auto-action from parent (preview/download/email buttons)
  useEffect(() => {
    if (open && autoAction && ticket) {
      const timer = setTimeout(async () => {
        if (autoAction === 'preview') {
          handlePreview(!!isThisTicketActive);
        } else if (autoAction === 'download') {
          await handleDownloadSaved();
          onOpenChange(false);
        } else if (autoAction === 'email' && autoEmail) {
          setCustomerEmail(autoEmail);
          // Small delay to ensure state is set
          setTimeout(async () => {
            await handleSendEmailDirect(autoEmail);
            onOpenChange(false);
          }, 50);
        }
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [open, autoAction, autoEmail, ticket]);

  // Generate PDF matching LARA-style reference layout
  const generateReportPDF = async (useSessionData: boolean): Promise<Blob> => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 15;
    const contentWidth = pageWidth - 2 * margin;
    let yPos = margin;

    const navy: [number, number, number] = [0, 51, 102];
    const black: [number, number, number] = [51, 51, 51];
    const muted: [number, number, number] = [128, 128, 128];
    const border: [number, number, number] = [200, 200, 200];
    const green: [number, number, number] = [0, 128, 0];
    const red: [number, number, number] = [200, 60, 0];

    const drawLine = (y: number, color = border) => {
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

    // Get data
    const sessionData = useSessionData && activeSession ? activeSession : null;
    const notes = sessionData?.notes || activityNotes;
    const startedAt = sessionData?.started_at || new Date().toISOString();
    const endedAt = sessionData?.ended_at || new Date().toISOString();
    const customerSigner = sessionData?.customer_signer_name || signerName;
    const customerSignature = sessionData?.customer_signature;

    // Fetch full ticket data with costs and full client info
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

    // Fetch all sessions for this ticket
    const { data: allSessions = [] } = await supabase
      .from('intervention_sessions')
      .select('*, employee:employees!employee_id(first_name, last_name)')
      .eq('ticket_id', ticketId)
      .order('started_at', { ascending: true });

    // Fetch materials
    let materials: any[] = [];
    const { data: materialsData } = await supabase.from('ticket_materials').select('*').eq('ticket_id', ticketId);
    if (materialsData) materials = materialsData;

    // Fetch signature from ticket_signatures (most recent)
    let dbSignatureImg: string | null = null;
    let dbSignerName: string | null = null;
    if (dbSignatures.length > 0) {
      const latestSig = dbSignatures[0]; // Already ordered by signed_at DESC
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
    const closedDate = format(new Date(endedAt), 'dd/MM/yyyy - HH:mm', { locale: it });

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
    if (companyData?.vat_number) txt(`P. IVA / C. F. ${companyData.vat_number}${companyData.fiscal_code ? ' - ' + companyData.fiscal_code : ''}`, margin + 3, yPos + 15, { fontSize: 8, color: muted });
    if (companyData?.phone) txt(`Tel. ${companyData.phone}`, margin + 3, yPos + 20, { fontSize: 8, color: muted });
    if (companyData?.website) txt(`Sito: ${companyData.website}`, margin + 3, yPos + 24, { fontSize: 8, color: muted });

    // Right side: type + billing + close date
    txt(`Tipo Log: ${(ticket?.ticket_type || 'Assistenza')}`, pageWidth - margin - 3, yPos + 5, { fontSize: 8, align: 'right' });
    txt(`Data Chiusura: ${closedDate}`, pageWidth - margin - 3, yPos + 10, { fontSize: 8, align: 'right' });
    txt(`Addebito: ${billingLabel}`, pageWidth - margin - 3, yPos + 15, {
      fontSize: 8, fontStyle: 'bold', align: 'right',
      color: billingType === 'contratto' ? green : red,
    });
    if (contractNumber) txt(`Contratto: ${contractNumber}`, pageWidth - margin - 3, yPos + 20, { fontSize: 8, align: 'right' });

    drawLine(yPos + 26);
    yPos += 33;

    // ============ DATI CLIENTE (table style) ============
    txt('Dati cliente:', margin, yPos, { fontSize: 11, fontStyle: 'bold', color: navy });
    yPos += 7;

    const cl = fullTicket?.client;
    const clientRows: [string, string][] = [
      ['Cliente:', cl?.company_name || ticket?.client?.company_name || '-'],
      ...(cl?.vat_number ? [['P. IVA:', cl.vat_number] as [string, string]] : []),
      ['Indirizzo:', cl?.installation_address || cl?.legal_address || ticket?.client?.installation_address || '-'],
      ...(cl?.phone || cl?.tech_contact_phone
        ? [['Telefono:', `${cl?.phone || ''} ${cl?.tech_contact_phone ? '- Cell: ' + cl.tech_contact_phone : ''}`.trim()] as [string, string]]
        : []),
    ];

    // Draw client info as bordered table
    const rowH = 5.5;
    const labelW = 28;
    clientRows.forEach(([label, value]) => {
      doc.setDrawColor(border[0], border[1], border[2]);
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
        doc.setDrawColor(border[0], border[1], border[2]);
        doc.rect(margin, yPos - 3.5, labelW, rowH);
        doc.rect(margin + labelW, yPos - 3.5, contentWidth - labelW, rowH);
        txt(label, margin + 2, yPos, { fontSize: 8, fontStyle: 'bold' });
        txt(value, margin + labelW + 2, yPos, { fontSize: 8 });
        yPos += rowH;
      });
      yPos += 5;
    }

    // ============ OGGETTO RICHIESTA ============
    checkPage(15);
    txt('Oggetto Richiesta:', margin, yPos, { fontSize: 11, fontStyle: 'bold', color: navy });
    yPos += 6;
    const subjectLines = doc.splitTextToSize(ticket?.subject || 'Intervento tecnico', contentWidth);
    txt(subjectLines, margin, yPos, { fontSize: 9 });
    yPos += subjectLines.length * 4 + 3;

    // ============ DETTAGLIO RICHIESTA ============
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

    // ============ ATTIVITÀ (one per session) ============
    const sessions = allSessions.length > 0 ? allSessions : [{
      id: 'manual',
      started_at: startedAt,
      ended_at: endedAt,
      notes: notes,
      employee: employee ? { first_name: employee.first_name, last_name: employee.last_name } : null,
      status: 'completed',
      actual_distance_km: null,
      travel_duration_minutes: null,
    }];

    let totalLaborHours = 0;
    let totalTravelHours = 0;
    let totalDistanceKm = 0;

    // Pre-calculate totals from sessions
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
    let calcCallFee = fullTicket?.call_fee || fullTicket?.call_fee_applied || 0;
    let calcLaborCost = fullTicket?.labor_cost || 0;
    let calcTravelCost = fullTicket?.travel_cost || 0;
    let calcPartsCost = fullTicket?.parts_cost || totalMaterialsCost;
    let calcTotalCost = fullTicket?.total_cost || 0;
    const isForfait = fullTicket?.is_forfait === true;
    const forfaitAmount = fullTicket?.forfait_amount || 0;

    if (isForfait && forfaitAmount > 0) {
      // Forfait: use the fixed amount as total, don't break down costs
      calcCallFee = 0;
      calcLaborCost = 0;
      calcTravelCost = 0;
      calcPartsCost = 0;
      calcTotalCost = forfaitAmount;
    } else if (calcTotalCost === 0 && defaultPriceList) {
      const interventionType = ticket?.ticket_type === 'laboratorio' ? 'laboratory' : ticket?.ticket_type === 'remoto' ? 'remote' : 'on_site';
      const hourlyRate = interventionType === 'on_site'
        ? defaultPriceList.hourly_rate_onsite
        : interventionType === 'laboratory'
          ? defaultPriceList.hourly_rate_lab
          : defaultPriceList.hourly_rate_remote;

      calcCallFee = (interventionType === 'on_site' || (interventionType === 'laboratory' && defaultPriceList.call_fee_applies_lab))
        ? defaultPriceList.call_fee : 0;
      calcLaborCost = totalLaborHours * hourlyRate;

      if (interventionType === 'on_site' && totalDistanceKm > 0) {
        const totalKm = defaultPriceList.round_trip ? totalDistanceKm * 2 : totalDistanceKm;
        const billableKm = Math.max(0, totalKm - (defaultPriceList.km_threshold_free || 0));
        calcTravelCost = billableKm * (defaultPriceList.km_rate || 0);
      }

      calcPartsCost = totalMaterialsCost;
      calcTotalCost = calcCallFee + calcLaborCost + calcTravelCost + calcPartsCost;
    }

    // Reset for per-session rendering
    totalLaborHours = 0;
    totalTravelHours = 0;

    sessions.forEach((sess: any, idx: number) => {
      checkPage(45);

      const sStart = new Date(sess.started_at);
      const sEnd = new Date(sess.ended_at || new Date().toISOString());
      const durMs = sEnd.getTime() - sStart.getTime();
      const durH = Math.round((durMs / (1000 * 60 * 60)) * 100) / 100;
      const travelH = sess.travel_duration_minutes ? Math.round((sess.travel_duration_minutes / 60) * 100) / 100 : 0;
      totalLaborHours += durH;
      totalTravelHours += travelH;

      const techName = sess.employee ? `${sess.employee.first_name || ''} ${sess.employee.last_name || ''}`.trim() : 'Tecnico';
      const sStartStr = format(sStart, 'dd/MM/yyyy', { locale: it });
      const sStartTime = format(sStart, 'HH:mm', { locale: it });
      const sEndTime = format(sEnd, 'HH:mm', { locale: it });

      // Activity header
      txt(`Attività ${idx + 1}`, margin, yPos, { fontSize: 11, fontStyle: 'bold', color: navy });
      yPos += 6;

      // Activity meta line
      const metaLine = `Data Att.: ${sStartStr} - Ora Inizio: ${sStartTime} - Ora Fine: ${sEndTime} - Dur. Att.: ${durH.toFixed(2)} - T.V.: ${travelH.toFixed(2)}`;
      txt(metaLine, margin, yPos, { fontSize: 7.5, color: muted });
      yPos += 6;

      // Technician table
      doc.setFillColor(235, 235, 235);
      doc.rect(margin, yPos - 3.5, contentWidth, 6, 'F');
      const cols = [margin + 2, margin + 55, margin + 80, margin + 105, margin + 135];
      txt('Tecnico', cols[0], yPos, { fontSize: 8, fontStyle: 'bold' });
      txt('Dalle', cols[1], yPos, { fontSize: 8, fontStyle: 'bold' });
      txt('Alle', cols[2], yPos, { fontSize: 8, fontStyle: 'bold' });
      txt('Dur. Ris.', cols[3], yPos, { fontSize: 8, fontStyle: 'bold' });
      txt('Add.', cols[4], yPos, { fontSize: 8, fontStyle: 'bold' });
      yPos += 6;

      // Technician row
      doc.setDrawColor(border[0], border[1], border[2]);
      doc.rect(margin, yPos - 3.5, contentWidth, 5.5);
      txt(techName, cols[0], yPos, { fontSize: 8 });
      txt(sStartTime, cols[1], yPos, { fontSize: 8 });
      txt(sEndTime, cols[2], yPos, { fontSize: 8 });
      txt(durH.toFixed(2), cols[3], yPos, { fontSize: 8 });
      txt(billingType === 'contratto' ? 'C' : 'P', cols[4], yPos, { fontSize: 8 });
      yPos += 7;

      // Activity type + billing
      txt(`Classe di addebito: ${billingLabel}`, margin, yPos, { fontSize: 7.5, color: muted });
      txt(`Stato Attività: ${sess.status === 'completed' ? 'Chiusa' : 'In corso'}`, margin + 100, yPos, { fontSize: 7.5, color: muted });
      yPos += 6;

      // Activity notes
      const actNotes = sess.notes || (idx === 0 ? notes : '');
      if (actNotes) {
        txt('Attività Svolta:', margin, yPos, { fontSize: 8, fontStyle: 'bold' });
        yPos += 4;
        const noteLines = doc.splitTextToSize(actNotes, contentWidth);
        checkPage(noteLines.length * 3.5 + 10);
        txt(noteLines, margin, yPos, { fontSize: 8 });
        yPos += noteLines.length * 3.5 + 3;
      }

      // Per-activity cost line (show costs only on first activity)
      const actTotal = idx === 0 ? calcTotalCost : 0;

      if (isForfait) {
        txt(`Forfait: € ${forfaitAmount.toFixed(2)}`, margin, yPos, { fontSize: 7.5, color: muted });
      } else {
        txt(`Dir. ch.: € ${(idx === 0 ? calcCallFee : 0).toFixed(2)} - Rimb. Km: € ${(idx === 0 ? calcTravelCost : 0).toFixed(2)} - MP: € ${(idx === 0 ? calcPartsCost : 0).toFixed(2)} - Prest.: € ${(idx === 0 ? calcLaborCost : 0).toFixed(2)}`, margin, yPos, { fontSize: 7.5, color: muted });
      }
      yPos += 4;
      txt(`Totale Attività: € ${actTotal.toFixed(2)}`, pageWidth - margin - 3, yPos, { fontSize: 8, fontStyle: 'bold', align: 'right' });
      yPos += 8;

      drawLine(yPos);
      yPos += 7;
    });

    // ============ MATERIALI ============
    if (materials.length > 0) {
      checkPage(30);
      txt('Materiali Utilizzati:', margin, yPos, { fontSize: 11, fontStyle: 'bold', color: navy });
      yPos += 7;

      doc.setFillColor(235, 235, 235);
      doc.rect(margin, yPos - 3.5, contentWidth, 6, 'F');
      txt('Descrizione', margin + 2, yPos, { fontSize: 8, fontStyle: 'bold' });
      txt('Codice', margin + 70, yPos, { fontSize: 8, fontStyle: 'bold' });
      txt('Qtà', margin + 110, yPos, { fontSize: 8, fontStyle: 'bold' });
      txt('Prezzo', margin + 130, yPos, { fontSize: 8, fontStyle: 'bold' });
      txt('Totale', pageWidth - margin - 12, yPos, { fontSize: 8, fontStyle: 'bold' });
      yPos += 6;

      let totalMat = 0;
      materials.forEach((mat: any) => {
        checkPage(6);
        doc.setDrawColor(border[0], border[1], border[2]);
        doc.rect(margin, yPos - 3.5, contentWidth, 5.5);
        txt((mat.material_name || '').substring(0, 35), margin + 2, yPos, { fontSize: 7.5 });
        txt(mat.material_code || '-', margin + 70, yPos, { fontSize: 7.5 });
        txt((mat.quantity || 1).toString(), margin + 110, yPos, { fontSize: 7.5 });
        txt(`€ ${(mat.unit_cost || 0).toFixed(2)}`, margin + 130, yPos, { fontSize: 7.5 });
        txt(`€ ${(mat.total_cost || 0).toFixed(2)}`, pageWidth - margin - 12, yPos, { fontSize: 7.5 });
        totalMat += (mat.total_cost || 0);
        yPos += 5.5;
      });
      drawLine(yPos);
      yPos += 4;
      txt('Totale Materiali:', margin + 100, yPos, { fontSize: 8, fontStyle: 'bold' });
      txt(`€ ${totalMat.toFixed(2)}`, pageWidth - margin - 12, yPos, { fontSize: 8, fontStyle: 'bold' });
      yPos += 8;
      drawLine(yPos);
      yPos += 7;
    }

    // ============ RIEPILOGO "PER ACCETTAZIONE" ============
    checkPage(55);
    txt('Per accettazione', margin, yPos, { fontSize: 11, fontStyle: 'bold', color: navy });
    yPos += 8;

    const summaryLeft: [string, string][] = [
      ['Tot. Ore Viaggio:', totalTravelHours.toFixed(2)],
      ['Tot. Ore Manod.:', totalLaborHours.toFixed(2)],
      ['Tot. Ore Lavoro:', (totalLaborHours + totalTravelHours).toFixed(2)],
    ];

    const summaryRight: [string, string][] = [
      ['Dir. ch.:', `€ ${calcCallFee.toFixed(2)}`],
      ['Rimb. Km:', `€ ${calcTravelCost.toFixed(2)}`],
      ['MP:', `€ ${calcPartsCost.toFixed(2)}`],
      ['Prest.:', `€ ${calcLaborCost.toFixed(2)}`],
    ];

    const sumRowH = 5.5;
    const leftX = margin;
    const rightX = margin + contentWidth / 2 + 10;
    const maxRows = Math.max(summaryLeft.length, summaryRight.length);

    for (let i = 0; i < maxRows; i++) {
      if (summaryLeft[i]) {
        txt(summaryLeft[i][0], leftX + 2, yPos, { fontSize: 8, fontStyle: 'bold' });
        txt(summaryLeft[i][1], leftX + 40, yPos, { fontSize: 8 });
      }
      if (summaryRight[i]) {
        txt(summaryRight[i][0], rightX + 2, yPos, { fontSize: 8, fontStyle: 'bold' });
        txt(summaryRight[i][1], rightX + 30, yPos, { fontSize: 8 });
      }
      yPos += sumRowH;
    }

    yPos += 3;
    drawLine(yPos, navy);
    yPos += 5;

    // Total line
    const totalFinal = calcTotalCost;
    txt(`Tot. Log: € ${totalFinal.toFixed(2)} + IVA`, pageWidth - margin - 3, yPos, {
      fontSize: 11, fontStyle: 'bold', align: 'right', color: navy,
    });
    yPos += 12;

    // Determine which signature to use: prefer DB signature, fallback to session signature
    const finalSignatureImg = dbSignatureImg || customerSignature;
    const finalSignerName = dbSignerName || customerSigner;

    // ============ BLOCCO FIRMA OTP — PRESA VISIONE ============
    // Fetch OTP signature data for this ticket
    const { data: otpSignatures } = await supabase
      .from('ticket_report_signatures' as any)
      .select('*')
      .eq('ticket_id', ticketId)
      .order('created_at', { ascending: true });

    const presaVisioneSignatures = (otpSignatures || []).filter((s: any) => s.signature_type === 'presa_visione' && s.status === 'verified');
    const presaVisioneSign = presaVisioneSignatures.length > 0 ? presaVisioneSignatures[presaVisioneSignatures.length - 1] : null;
    const approvazioneExtraSign = (otpSignatures || []).find((s: any) => s.signature_type === 'approvazione_extra' && s.status === 'verified');
    const isGraphicSign = presaVisioneSign && (presaVisioneSign as any).signature_method === 'graphic';

    // Load graphic signature image if exists (using storage download to avoid CORS)
    let graphicSignatureImg: string | null = null;
    if (isGraphicSign && (presaVisioneSign as any).signature_image_url) {
      try {
        const sigUrl: string = (presaVisioneSign as any).signature_image_url;
        // Extract storage path from the full URL
        const bucketPath = sigUrl.split('/graphic-signatures/').pop();
        if (bucketPath) {
          const { data: blobData, error: dlError } = await supabase.storage
            .from('graphic-signatures')
            .download(bucketPath);
          if (!dlError && blobData) {
            graphicSignatureImg = await new Promise<string>((resolve) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve(reader.result as string);
              reader.readAsDataURL(blobData);
            });
          }
        }
      } catch (e) {
        console.warn('Failed to load graphic signature for PDF:', e);
      }
    }

    checkPage(70);
    drawLine(yPos);
    yPos += 6;

    // Legal attestation text block
    const attestText = 'Il sottoscritto, in qualità di personale presente presso la sede del Cliente, dichiara di aver preso visione del presente rapportino e attesta l\'avvenuta esecuzione dell\'intervento alle condizioni tecniche indicate.';
    doc.setFillColor(248, 250, 252);
    doc.rect(margin, yPos, contentWidth, 18, 'F');
    doc.setDrawColor(navy[0], navy[1], navy[2]);
    doc.setLineWidth(0.5);
    doc.line(margin, yPos, margin, yPos + 18);
    doc.setLineWidth(0.3);
    const attestLines = doc.splitTextToSize(attestText, contentWidth - 8);
    txt(attestLines, margin + 4, yPos + 5, { fontSize: 7.5, color: black });
    yPos += 22;

    // Signature boxes
    const sigBoxW = contentWidth / 2 - 5;

    // Customer signature box
    doc.setDrawColor(border[0], border[1], border[2]);

    if (isGraphicSign) {
      // GRAPHIC SIGNATURE BOX
      const sigBoxH = 62;
      doc.rect(margin, yPos, sigBoxW, sigBoxH);
      txt('FIRMA CLIENTE ✓', margin + sigBoxW / 2, yPos + 5, { fontSize: 8, fontStyle: 'bold', align: 'center', color: green });
      
      // Draw signature image
      if (graphicSignatureImg) {
        try { doc.addImage(graphicSignatureImg, 'PNG', margin + 10, yPos + 8, sigBoxW - 20, 20); } catch {}
      }

      const s = presaVisioneSign as any;
      txt(s.signer_name || '', margin + sigBoxW / 2, yPos + 32, { fontSize: 9, fontStyle: 'bold', align: 'center' });
      txt(`Ruolo: ${s.signer_role || '-'}`, margin + sigBoxW / 2, yPos + 37, { fontSize: 7, align: 'center', color: muted });
      
      const verifiedAt = s.otp_verified_at ? format(new Date(s.otp_verified_at), "dd/MM/yyyy HH:mm:ss", { locale: it }) : '-';
      txt(`Data: ${verifiedAt}`, margin + sigBoxW / 2, yPos + 42, { fontSize: 6.5, align: 'center', color: muted });
      if (s.ip_address) txt(`IP: ${s.ip_address}`, margin + sigBoxW / 2, yPos + 47, { fontSize: 6, align: 'center', color: muted });
      if (s.document_hash) {
        const fullHash = s.document_hash as string;
        const hashLine1 = `SHA256:${fullHash.substring(0, 32)}`;
        const hashLine2 = fullHash.substring(32);
        txt(hashLine1, margin + sigBoxW / 2, yPos + 51, { fontSize: 5, align: 'center', color: muted });
        txt(hashLine2, margin + sigBoxW / 2, yPos + 55, { fontSize: 5, align: 'center', color: muted });
      }

      // Technician box
      const techBoxX = margin + sigBoxW + 10;
      doc.rect(techBoxX, yPos, sigBoxW, sigBoxH);
      const techName = employee ? `${employee.first_name || ''} ${employee.last_name || ''}`.trim() : 'Tecnico';
      txt('Il Tecnico', techBoxX + sigBoxW / 2, yPos + 5, { fontSize: 9, fontStyle: 'bold', align: 'center' });
      txt(techName, techBoxX + sigBoxW / 2, yPos + 22, { fontSize: 11, fontStyle: 'bold', align: 'center' });
      doc.line(techBoxX + 10, yPos + 32, techBoxX + sigBoxW - 10, yPos + 32);
      txt('Firma', techBoxX + sigBoxW / 2, yPos + 38, { fontSize: 7, align: 'center', color: muted });

      yPos += sigBoxH + 10;
    } else if (presaVisioneSign) {
      // OTP SIGNATURE BOX (existing behavior)
      const sigBoxH = 52;
      doc.rect(margin, yPos, sigBoxW, sigBoxH);

      const s = presaVisioneSign as any;
      txt('FIRMA OTP VERIFICATA ✓', margin + sigBoxW / 2, yPos + 5, { fontSize: 8, fontStyle: 'bold', align: 'center', color: green });
      txt(s.signer_name || '', margin + sigBoxW / 2, yPos + 12, { fontSize: 9, fontStyle: 'bold', align: 'center' });
      txt(`Ruolo: ${s.signer_role || '-'}`, margin + sigBoxW / 2, yPos + 17, { fontSize: 7, align: 'center', color: muted });
      const contactLabel = s.otp_method === 'whatsapp' ? 'WhatsApp' : 'Email';
      txt(`${contactLabel}: ${s.signer_contact || '-'}`, margin + sigBoxW / 2, yPos + 22, { fontSize: 6.5, align: 'center', color: muted });
      const verifiedAt = s.otp_verified_at ? format(new Date(s.otp_verified_at), "dd/MM/yyyy HH:mm:ss", { locale: it }) : '-';
      txt(`Verificato: ${verifiedAt}`, margin + sigBoxW / 2, yPos + 27, { fontSize: 6.5, align: 'center', color: muted });
      if (s.ip_address) txt(`IP: ${s.ip_address}`, margin + sigBoxW / 2, yPos + 32, { fontSize: 6, align: 'center', color: muted });
      if (s.document_hash) {
        const fullHash = s.document_hash as string;
        const hashLine1 = `SHA256:${fullHash.substring(0, 32)}`;
        const hashLine2 = fullHash.substring(32);
        txt(hashLine1, margin + sigBoxW / 2, yPos + 36, { fontSize: 5, align: 'center', color: muted });
        txt(hashLine2, margin + sigBoxW / 2, yPos + 40, { fontSize: 5, align: 'center', color: muted });
      }
      txt(`Metodo: OTP via ${s.otp_method || 'email'}`, margin + sigBoxW / 2, yPos + 42, { fontSize: 6, align: 'center', color: muted });

      // Technician box
      const techBoxX = margin + sigBoxW + 10;
      doc.rect(techBoxX, yPos, sigBoxW, sigBoxH);
      const techName = employee ? `${employee.first_name || ''} ${employee.last_name || ''}`.trim() : 'Tecnico';
      txt('Il Tecnico', techBoxX + sigBoxW / 2, yPos + 5, { fontSize: 9, fontStyle: 'bold', align: 'center' });
      txt(techName, techBoxX + sigBoxW / 2, yPos + 22, { fontSize: 11, fontStyle: 'bold', align: 'center' });
      doc.line(techBoxX + 10, yPos + 32, techBoxX + sigBoxW - 10, yPos + 32);
      txt('Firma', techBoxX + sigBoxW / 2, yPos + 38, { fontSize: 7, align: 'center', color: muted });

      yPos += sigBoxH + 10;
    } else {
      // NO VERIFIED SIGNATURE - fallback graphic
      const sigBoxH = 40;
      doc.rect(margin, yPos, sigBoxW, sigBoxH);
      txt('Il cliente (Timbro e Firma)', margin + sigBoxW / 2, yPos + 5, { fontSize: 9, fontStyle: 'bold', align: 'center' });
      if (finalSignatureImg) {
        try { doc.addImage(finalSignatureImg, 'PNG', margin + 10, yPos + 10, sigBoxW - 20, 20); } catch {}
      }
      if (finalSignerName) txt(finalSignerName, margin + sigBoxW / 2, yPos + 36, { fontSize: 8, align: 'center', color: muted });
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.2);
      doc.line(margin + 10, yPos + 32, margin + sigBoxW - 10, yPos + 32);

      // Technician box
      const techBoxX = margin + sigBoxW + 10;
      doc.rect(techBoxX, yPos, sigBoxW, sigBoxH);
      const techName = employee ? `${employee.first_name || ''} ${employee.last_name || ''}`.trim() : 'Tecnico';
      txt('Il Tecnico', techBoxX + sigBoxW / 2, yPos + 5, { fontSize: 9, fontStyle: 'bold', align: 'center' });
      txt(techName, techBoxX + sigBoxW / 2, yPos + 22, { fontSize: 11, fontStyle: 'bold', align: 'center' });
      doc.line(techBoxX + 10, yPos + 32, techBoxX + sigBoxW - 10, yPos + 32);
      txt('Firma', techBoxX + sigBoxW / 2, yPos + 38, { fontSize: 7, align: 'center', color: muted });

      yPos += sigBoxH + 10;
    }

    // ============ BLOCCO FIRMA 2 — APPROVAZIONE EXTRA (solo se presente) ============
    if (approvazioneExtraSign) {
      checkPage(60);
      drawLine(yPos);
      yPos += 6;

      txt('APPROVAZIONE EXTRA FUORI CANONE', margin, yPos, { fontSize: 11, fontStyle: 'bold', color: navy });
      yPos += 8;

      const approvalText = 'Il sottoscritto, referente economico del Cliente, approva gli extra indicati (materiali/manodopera/spese) e autorizza la relativa fatturazione.';
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, yPos, contentWidth, 14, 'F');
      doc.setDrawColor(navy[0], navy[1], navy[2]);
      doc.setLineWidth(0.5);
      doc.line(margin, yPos, margin, yPos + 14);
      doc.setLineWidth(0.3);
      const approvalLines = doc.splitTextToSize(approvalText, contentWidth - 8);
      txt(approvalLines, margin + 4, yPos + 5, { fontSize: 7.5, color: black });
      yPos += 18;

      // Extra approval signature box
      doc.setDrawColor(border[0], border[1], border[2]);
      doc.rect(margin, yPos, contentWidth, 30);
      txt('APPROVAZIONE ECONOMICA OTP VERIFICATA ✓', margin + contentWidth / 2, yPos + 5, { fontSize: 8, fontStyle: 'bold', align: 'center', color: green });
      txt((approvazioneExtraSign as any).signer_name || '', margin + contentWidth / 2, yPos + 12, { fontSize: 9, fontStyle: 'bold', align: 'center' });
      txt(`Ruolo: ${(approvazioneExtraSign as any).signer_role || '-'}`, margin + contentWidth / 2, yPos + 17, { fontSize: 7, align: 'center', color: muted });
      const extraVerifiedAt = (approvazioneExtraSign as any).otp_verified_at ? format(new Date((approvazioneExtraSign as any).otp_verified_at), 'dd/MM/yyyy HH:mm', { locale: it }) : '-';
      txt(`Verificato: ${extraVerifiedAt} | OTP via ${(approvazioneExtraSign as any).otp_method || 'email'}`, margin + contentWidth / 2, yPos + 22, { fontSize: 7, align: 'center', color: muted });
      if ((approvazioneExtraSign as any).document_hash) {
        txt(`Hash: SHA256:${((approvazioneExtraSign as any).document_hash as string).substring(0, 16)}...`, margin + contentWidth / 2, yPos + 27, { fontSize: 5.5, align: 'center', color: muted });
      } else if ((approvazioneExtraSign as any).ip_address) {
        txt(`IP: ${(approvazioneExtraSign as any).ip_address}`, margin + contentWidth / 2, yPos + 27, { fontSize: 6, align: 'center', color: muted });
      }
      yPos += 35;
    }

    // ============ FOOTER ============
    const footerY = pageHeight - 8;
    txt(`Rapporto generato il ${format(new Date(), 'dd/MM/yyyy HH:mm', { locale: it })}`, margin, footerY, { fontSize: 7, color: muted });
    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      txt(`Pagina ${i} di ${totalPages}`, pageWidth - margin, pageHeight - 8, { fontSize: 7, color: muted, align: 'right' });
    }

    return doc.output('blob');
  };

  // Download report from session data (saved data)
  const handleDownloadSaved = async () => {
    setIsGenerating(true);
    try {
      const pdfBlob = await generateReportPDF(true);
      const url = URL.createObjectURL(pdfBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Rapporto_Intervento_${format(new Date(), 'yyyyMMdd_HHmm')}.pdf`;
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

  // Download report with manual input (offline mode)
  const handleDownloadOffline = async () => {
    setIsGenerating(true);
    try {
      const pdfBlob = await generateReportPDF(false);
      const url = URL.createObjectURL(pdfBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Rapporto_Intervento_${format(new Date(), 'yyyyMMdd_HHmm')}.pdf`;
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

  // Compute SHA-256 and save to all verified signatures missing a hash
  const saveDocumentHash = async (pdfBlob: Blob) => {
    try {
      const hash = await computeSHA256(pdfBlob);
      // Update all verified signatures for this ticket that don't have a hash yet
      await supabase
        .from('ticket_report_signatures' as any)
        .update({ document_hash: hash } as any)
        .eq('ticket_id', ticketId)
        .eq('status', 'verified')
        .is('document_hash', null);
    } catch (e) {
      console.error('Error saving document hash:', e);
    }
  };

  // Preview report (two-pass: compute hash, then regenerate with hash embedded)
  const handlePreview = async (useSaved: boolean) => {
    setIsGenerating(true);
    try {
      // First pass: generate PDF to compute hash
      const firstPassBlob = await generateReportPDF(useSaved);
      await saveDocumentHash(firstPassBlob);
      // Second pass: regenerate PDF with hash now in DB
      const pdfBlob = await generateReportPDF(useSaved);
      const url = URL.createObjectURL(pdfBlob);
      setPreviewUrl(url);
      setPreviewBlob(pdfBlob);
    } catch (error) {
      console.error('Error generating preview:', error);
      toast.error("Errore nella generazione dell'anteprima");
    } finally {
      setIsGenerating(false);
    }
  };

  // Save report to storage + DB, then send email
  const handleSendEmail = async () => {
    if (!customerEmail) {
      toast.error("Inserisci l'email del cliente");
      return;
    }
    setIsSending(true);
    try {
      // First pass: compute hash, then regenerate with hash embedded
      const firstPassBlob = await generateReportPDF(true);
      await saveDocumentHash(firstPassBlob);
      const pdfBlob = await generateReportPDF(true);

      // Save to storage + DB
      const savedReport = await saveReport.mutateAsync({
        ticketId,
        pdfBlob,
        reportType: 'intervention',
      });

      // Call edge function to send email
      const { data: emailResult, error } = await supabase.functions.invoke('send-report-email', {
        body: {
          to: customerEmail,
          customerName: (ticket as any)?.client?.company_name || '',
          ticketNumber: ticket?.ticket_number || '',
          ticketSubject: ticket?.subject || '',
          reportUrl: savedReport.report_url,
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
      if (emailResult && !emailResult.success) {
        throw new Error(emailResult.error || 'Errore invio email dal server');
      }

      // Mark as sent
      await markReportSent.mutateAsync({
        reportId: savedReport.id,
        ticketId,
        customerEmail,
      });

      toast.success('Rapportino inviato al cliente via email');
    } catch (error) {
      console.error('Error sending report email:', error);
      toast.error("Errore nell'invio dell'email");
    } finally {
      setIsSending(false);
    }
  };
  // Send email with explicit email parameter (for auto-action)
  const handleSendEmailDirect = async (email: string) => {
    if (!email) {
      toast.error("Inserisci l'email del cliente");
      return;
    }
    setIsSending(true);
    try {
      const firstPassBlob = await generateReportPDF(true);
      await saveDocumentHash(firstPassBlob);
      const pdfBlob = await generateReportPDF(true);

      const savedReport = await saveReport.mutateAsync({
        ticketId,
        pdfBlob,
        reportType: 'intervention',
      });

      const { data: emailResult, error } = await supabase.functions.invoke('send-report-email', {
        body: {
          to: email,
          customerName: (ticket as any)?.client?.company_name || '',
          ticketNumber: ticket?.ticket_number || '',
          ticketSubject: ticket?.subject || '',
          reportUrl: savedReport.report_url,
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
      if (emailResult && !emailResult.success) {
        throw new Error(emailResult.error || 'Errore invio email dal server');
      }

      await markReportSent.mutateAsync({
        reportId: savedReport.id,
        ticketId,
        customerEmail: email,
      });

      toast.success('Rapportino inviato al cliente via email');
    } catch (error) {
      console.error('Error sending report email:', error);
      toast.error("Errore nell'invio dell'email");
    } finally {
      setIsSending(false);
    }
  };


  const handleResend = async (reportUrl: string, reportId: string) => {
    if (!customerEmail) {
      toast.error("Inserisci l'email del cliente");
      return;
    }
    setIsSending(true);
    try {
      const { data: emailResult, error } = await supabase.functions.invoke('send-report-email', {
        body: {
          to: customerEmail,
          customerName: (ticket as any)?.client?.company_name || '',
          ticketNumber: ticket?.ticket_number || '',
          ticketSubject: ticket?.subject || '',
          reportUrl,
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
      if (emailResult && !emailResult.success) {
        throw new Error(emailResult.error || 'Errore invio email dal server');
      }

      await markReportSent.mutateAsync({
        reportId,
        ticketId,
        customerEmail,
      });

      toast.success('Rapportino re-inviato al cliente');
    } catch (error) {
      console.error('Error resending report:', error);
      toast.error("Errore nel re-invio dell'email");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Printer className="h-5 w-5" />
              Stampa Rapporto Intervento
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {/* Report History with status badges */}
            {reports.length > 0 && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Storico Report</CardTitle>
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
                          onClick={async () => {
                            try {
                              // Extract file path from URL
                              const urlParts = report.report_url.split('/ticket-reports/');
                              if (urlParts.length > 1) {
                                const filePath = decodeURIComponent(urlParts[1]);
                                const { data: signedData, error } = await supabase.storage
                                  .from('ticket-reports')
                                  .createSignedUrl(filePath, 3600);
                                if (error) throw error;
                                if (signedData?.signedUrl) {
                                  window.open(signedData.signedUrl, '_blank');
                                  return;
                                }
                              }
                              // Fallback to direct URL
                              window.open(report.report_url, '_blank');
                            } catch (e) {
                              console.error('Error getting signed URL:', e);
                              toast.error('Errore nel download del report');
                            }
                          }}
                          title="Scarica"
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                        {!report.sent_to_customer && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleResend(report.report_url, report.id)}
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

            {/* Email field */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Mail className="h-4 w-4" />
                  Invio Email
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <Label htmlFor="customerEmailPrint" className="text-xs">Email Cliente</Label>
                  <Input
                    id="customerEmailPrint"
                    type="email"
                    placeholder="email@cliente.it"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <Button
                  className="w-full"
                  onClick={handleSendEmail}
                  disabled={isSending || isGenerating || !customerEmail}
                >
                  {isSending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4 mr-2" />
                  )}
                  Genera e Invia al Cliente
                </Button>
              </CardContent>
            </Card>

            {/* Generate from Session Data */}
            {isThisTicketActive && activeSession && (
              <Card className="border-blue-200 bg-blue-50/50 dark:bg-blue-950/20">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <Save className="h-4 w-4" />
                    Genera da Sessione Attiva
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-xs text-muted-foreground">
                    Genera il report usando i dati dell'intervento in corso (note, firma, materiali).
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => handlePreview(true)}
                      disabled={isGenerating}
                    >
                      Anteprima
                    </Button>
                    <Button
                      size="sm"
                      className="flex-1"
                      onClick={handleDownloadSaved}
                      disabled={isGenerating}
                    >
                      {isGenerating ? (
                        <Loader2 className="h-4 w-4 animate-spin mr-1" />
                      ) : (
                        <Download className="h-4 w-4 mr-1" />
                      )}
                      Scarica
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Generate Offline (Manual Input) */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Printer className="h-4 w-4" />
                  Genera Manualmente (Offline)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-xs text-muted-foreground">
                  Compila manualmente i campi per generare il report senza connessione.
                </p>

                <div>
                  <Label htmlFor="activityNotes" className="text-xs">Attività Svolta</Label>
                  <Textarea
                    id="activityNotes"
                    placeholder="Descrivi il lavoro eseguito..."
                    value={activityNotes}
                    onChange={(e) => setActivityNotes(e.target.value)}
                    rows={3}
                    className="mt-1"
                  />
                </div>

                <div>
                  <Label htmlFor="signerName" className="text-xs">Nome Cliente (per firma)</Label>
                  <Input
                    id="signerName"
                    placeholder="Nome e cognome del firmatario"
                    value={signerName}
                    onChange={(e) => setSignerName(e.target.value)}
                    className="mt-1"
                  />
                </div>

                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => handlePreview(false)}
                    disabled={isGenerating}
                  >
                    Anteprima
                  </Button>
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={handleDownloadOffline}
                    disabled={isGenerating}
                  >
                    {isGenerating ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-1" />
                    ) : (
                      <Download className="h-4 w-4 mr-1" />
                    )}
                    Scarica
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </DialogContent>
      </Dialog>

      {/* Preview Modal */}
      {previewUrl && (
        <div className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-4">
          <div className="bg-background rounded-lg w-full max-w-3xl h-[85vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between p-3 border-b shrink-0">
              <h3 className="font-semibold text-sm">Anteprima Report</h3>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (previewBlob) {
                      const freshUrl = URL.createObjectURL(previewBlob);
                      const a = document.createElement('a');
                      a.href = freshUrl;
                      a.download = `Rapporto_Intervento_${format(new Date(), 'yyyyMMdd_HHmm')}.pdf`;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                      setTimeout(() => URL.revokeObjectURL(freshUrl), 1000);
                    }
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
                    setPreviewBlob(null);
                  }}
                >
                  Chiudi
                </Button>
              </div>
            </div>
            <div className="flex-1 overflow-hidden relative">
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
                  <div className="flex gap-2">
                    <Button
                      variant="default"
                      size="sm"
                      onClick={() => {
                        if (previewBlob) {
                          const freshUrl = URL.createObjectURL(previewBlob);
                          const a = document.createElement('a');
                          a.href = freshUrl;
                          a.download = `Rapporto_Intervento_${format(new Date(), 'yyyyMMdd_HHmm')}.pdf`;
                          document.body.appendChild(a);
                          a.click();
                          document.body.removeChild(a);
                          setTimeout(() => URL.revokeObjectURL(freshUrl), 1000);
                        }
                      }}
                    >
                      <Download className="h-4 w-4 mr-1" />
                      Scarica PDF
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        if (previewBlob) {
                          const reader = new FileReader();
                          reader.onload = () => {
                            const newWindow = window.open('', '_blank');
                            if (newWindow) {
                              newWindow.document.write(
                                `<html><head><title>Report</title></head><body style="margin:0"><iframe src="${reader.result}" style="width:100%;height:100%;border:none"></iframe></body></html>`
                              );
                              newWindow.document.close();
                            }
                          };
                          reader.readAsDataURL(previewBlob);
                        }
                      }}
                    >
                      Apri in nuova scheda
                    </Button>
                  </div>
                </div>
              </object>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
