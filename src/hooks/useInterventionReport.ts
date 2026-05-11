import { supabase } from "@/integrations/supabase/client";
import { 
  generateInterventionReportPDF, 
  saveReportAsTicketAttachment,
  InterventionReportData 
} from "@/lib/interventionReportGenerator";
import { toast } from "sonner";
import { calculateTicketCosts, ServicePriceList } from "@/hooks/useServicePriceLists";

export async function generateAndSaveInterventionReport(
  sessionId: string,
  ticketId: string
): Promise<string | null> {
  try {
    // Fetch all required data
    const { data: session, error: sessionError } = await supabase
      .from("intervention_sessions")
      .select(`
        *,
        ticket:tickets(
          id,
          ticket_number,
          subject,
          description,
          ticket_type,
          ticket_category,
          priority,
          status,
          channel,
          created_at,
          opened_at,
          closed_at,
          resolved_at,
          contract_id,
          intervention_location,
          intervention_notes,
          intervention_type,
          km_traveled,
          travel_time_minutes,
          travel_cost,
          call_fee,
          call_fee_applied,
          labor_hours,
          labor_cost,
          parts_cost,
          total_cost,
          billable,
          is_forfait,
          forfait_amount,
          km_cost_applied,
          client:clients(
            company_name,
            installation_address,
            legal_address,
            vat_number,
            fiscal_code,
            phone,
            phone2,
            email,
            tech_contact_name,
            tech_contact_phone,
            tech_contact_email,
            admin_contact_name,
            admin_contact_phone
          ),
          machine:machines(
            brand,
            model,
            serial_number
          )
        ),
        employee:employees!employee_id(
          first_name,
          last_name,
          company:companies(
            id,
            name,
            address,
            city,
            postal_code,
            province,
            vat_number,
            fiscal_code,
            phone,
            email,
            website,
            logo_url
          )
        )
      `)
      .eq("id", sessionId)
      .single();

    if (sessionError || !session) {
      console.error("Error fetching session data:", sessionError);
      throw new Error("Impossibile recuperare i dati dell'intervento");
    }

    // Fetch all sessions for this ticket (for multi-session reports)
    const { data: allSessions = [] } = await supabase
      .from("intervention_sessions")
      .select(`
        *,
        employee:employees!employee_id(first_name, last_name)
      `)
      .eq("ticket_id", ticketId)
      .order("started_at", { ascending: true });

    // Fetch materials used and price list in parallel
    const [{ data: materials = [] }, { data: priceListData }] = await Promise.all([
      supabase
        .from("ticket_materials")
        .select("*")
        .eq("ticket_id", ticketId),
      supabase
        .from("service_price_lists")
        .select("*")
        .eq("company_id", session.employee?.company?.id || '')
        .eq("is_default", true)
        .maybeSingle()
    ]);

    // Check if contract exists to determine billing type
    let billingType: 'contratto' | 'pagamento' = 'pagamento';
    let contractNumber: string | undefined;

    if (session.ticket?.contract_id) {
      const { data: contract } = await supabase
        .from("contracts")
        .select("contract_number")
        .eq("id", session.ticket.contract_id)
        .single();
      
      if (contract) {
        billingType = 'contratto';
        contractNumber = contract.contract_number;
      }
    }

    const ticket = session.ticket;
    const client = ticket?.client;
    const machine = ticket?.machine;
    const employee = session.employee;
    const company = employee?.company;

    // Calculate costs from sessions + price list if ticket costs are 0
    let calculatedCallFee = ticket?.call_fee || ticket?.call_fee_applied || 0;
    let calculatedLaborCost = ticket?.labor_cost || 0;
    let calculatedKmCost = ticket?.km_cost_applied || ticket?.travel_cost || 0;
    let calculatedPartsCost = ticket?.parts_cost || 0;
    let calculatedTotalCost = ticket?.total_cost || 0;
    let calculatedLaborHours = ticket?.labor_hours || 0;

    // Calculate total hours from sessions
    const totalSessionHours = (allSessions || []).reduce((sum, s) => {
      if (s.started_at && s.ended_at) {
        const ms = new Date(s.ended_at).getTime() - new Date(s.started_at).getTime();
        return sum + Math.max(0, ms / 3600000);
      }
      // For in-progress sessions, use current time
      if (s.started_at && s.status === 'in_progress') {
        const ms = Date.now() - new Date(s.started_at).getTime();
        return sum + Math.max(0, ms / 3600000);
      }
      return sum;
    }, 0);

    const totalTravelKm = (allSessions || []).reduce((sum, s) => sum + (s.actual_distance_km || s.estimated_distance_km || 0), 0);
    const totalTravelMin = (allSessions || []).reduce((sum, s) => sum + (s.travel_duration_minutes || 0), 0);

    // If ticket costs are all zero, calculate from price list
    if (calculatedTotalCost === 0 && priceListData && totalSessionHours > 0) {
      const priceList = priceListData as ServicePriceList;
      const interventionType = ticket?.intervention_location === 'laboratorio' ? 'laboratory' 
        : ticket?.intervention_location === 'remoto' ? 'remote' : 'on_site';
      
      const costs = calculateTicketCosts(
        priceList,
        interventionType,
        totalSessionHours,
        totalTravelKm
      );

      calculatedCallFee = costs.callFee;
      calculatedLaborCost = costs.laborCost;
      calculatedKmCost = costs.kmCost;
      calculatedTotalCost = costs.totalCost;
      calculatedLaborHours = totalSessionHours;

      // Calculate materials cost
      calculatedPartsCost = (materials || []).reduce((sum, m) => sum + ((m.quantity || 0) * (m.unit_cost || 0)), 0);
      calculatedTotalCost += calculatedPartsCost;
    }

    // If still no labor hours calculated, use session totals
    if (!calculatedLaborHours && totalSessionHours > 0) {
      calculatedLaborHours = totalSessionHours;
    }

    // Prepare report data
    const reportData: InterventionReportData = {
      // Company info
      companyName: company?.name || "Azienda",
      companyAddress: company?.address || "",
      companyCity: company?.city || "",
      companyPostalCode: company?.postal_code || "",
      companyProvince: company?.province || "",
      companyVat: company?.vat_number || "",
      companyFiscalCode: company?.fiscal_code || "",
      companyPhone: company?.phone || "",
      companyEmail: company?.email || "",
      companyWebsite: company?.website || "",
      companyLogoUrl: company?.logo_url || undefined,

      // Ticket info
      ticketId: ticketId,
      ticketNumber: ticket?.ticket_number || `T-${ticketId.substring(0, 8).toUpperCase()}`,
      ticketSubject: ticket?.subject || "Intervento tecnico",
      ticketDescription: ticket?.description || "",
      ticketType: ticket?.ticket_type || "assistenza",
      ticketCategory: ticket?.ticket_category || "attivita",
      ticketPriority: ticket?.priority || "media",
      ticketStatus: ticket?.status || "chiuso",
      ticketChannel: ticket?.channel || "",
      ticketCreatedAt: ticket?.created_at || session.started_at,
      ticketOpenedAt: ticket?.opened_at || session.started_at,
      ticketClosedAt: ticket?.closed_at || session.ended_at || new Date().toISOString(),
      ticketResolvedAt: ticket?.resolved_at || undefined,

      // Client info
      clientName: client?.company_name || "Cliente",
      clientAddress: client?.installation_address || client?.legal_address || "",
      clientLegalAddress: client?.legal_address || "",
      clientVat: client?.vat_number || undefined,
      clientFiscalCode: client?.fiscal_code || undefined,
      clientPhone: client?.phone || client?.tech_contact_phone || undefined,
      clientPhone2: client?.phone2 || undefined,
      clientEmail: client?.email || client?.tech_contact_email || undefined,
      clientContactName: client?.tech_contact_name || client?.admin_contact_name || undefined,

      // Machine info
      machineBrand: machine?.brand || undefined,
      machineModel: machine?.model || undefined,
      machineSerialNumber: machine?.serial_number || undefined,

      // Intervention info - use calculated costs
      interventionLocation: ticket?.intervention_location || undefined,
      interventionType: ticket?.intervention_type || undefined,
      interventionNotes: ticket?.intervention_notes || session.notes || "",
      kmTraveled: ticket?.km_traveled || totalTravelKm || undefined,
      travelTimeMinutes: ticket?.travel_time_minutes || totalTravelMin || undefined,
      travelCost: calculatedKmCost || undefined,
      callFee: calculatedCallFee || undefined,
      laborHours: calculatedLaborHours || undefined,
      laborCost: calculatedLaborCost || undefined,
      partsCost: calculatedPartsCost || undefined,
      totalCost: calculatedTotalCost || undefined,
      kmCostApplied: calculatedKmCost || undefined,

      // Billing info
      isBillable: ticket?.billable !== false,
      contractNumber: contractNumber,
      billingType: billingType,
      isForfait: ticket?.is_forfait || false,
      forfaitAmount: ticket?.forfait_amount || undefined,

      // Sessions
      sessions: (allSessions || []).map(s => ({
        technicianName: `${s.employee?.first_name || ""} ${s.employee?.last_name || ""}`.trim() || "Tecnico",
        startedAt: s.started_at,
        endedAt: s.ended_at || new Date().toISOString(),
        notes: s.notes || "",
        actualDistanceKm: s.actual_distance_km || undefined,
        travelDurationMinutes: s.travel_duration_minutes || undefined,
        status: s.status,
      })),

      // Materials
      materials: (materials || []).map(m => ({
        name: m.material_name || "",
        code: m.material_code || undefined,
        quantity: m.quantity || 1,
        unitCost: m.unit_cost || 0,
        totalCost: m.total_cost || 0,
      })),

      // Signatures
      customerSignatureData: session.customer_signature || undefined,
      customerSignerName: session.customer_signer_name || undefined,
    };

    // Generate PDF
    const pdfBlob = await generateInterventionReportPDF(reportData);

    // Save as attachment
    const reportUrl = await saveReportAsTicketAttachment(ticketId, pdfBlob, reportData.ticketNumber);

    if (reportUrl) {
      toast.success("Rapporto intervento generato e salvato");

      // Auto-send email to client if signature and email are available
      const clientEmail = client?.email || client?.tech_contact_email;
      const hasSignature = !!session.customer_signature;

      if (clientEmail && hasSignature) {
        try {
          const techName = `${employee?.first_name || ""} ${employee?.last_name || ""}`.trim();
          const contactName = session.customer_signer_name || client?.tech_contact_name || client?.admin_contact_name || "";
          const productParts = [machine?.brand, machine?.model].filter(Boolean).join(" ");
          const machineInfo = machine?.serial_number
            ? `${productParts} - Matr. ${machine.serial_number}`
            : productParts;

          await supabase.functions.invoke("send-report-email", {
            body: {
              to: clientEmail,
              customerName: client?.company_name || "Cliente",
              ticketNumber: reportData.ticketNumber,
              ticketSubject: ticket?.subject || "Intervento tecnico",
              reportUrl,
              companyName: company?.name || undefined,
              companyEmail: company?.email || undefined,
              companyPhone: company?.phone || undefined,
              companyAddress: company ? `${company.address || ''}, ${company.postal_code || ''} ${company.city || ''} (${company.province || ''})` : undefined,
              companyVat: company?.vat_number || undefined,
              companyWebsite: company?.website || undefined,
              companyLogoUrl: company?.logo_url || undefined,
              technicianName: techName || undefined,
              contactName: contactName || undefined,
              machineBrand: machine?.brand || undefined,
              machineModel: machine?.model || undefined,
              machineSerial: machine?.serial_number || undefined,
              description: ticket?.description || undefined,
              solution: ticket?.intervention_notes || session.notes || undefined,
            },
          });
          console.log("Email chiusura attività inviata a:", clientEmail);
        } catch (emailError) {
          console.error("Errore invio email (non bloccante):", emailError);
        }
      }
    }

    return reportUrl;
  } catch (error) {
    console.error("Error generating intervention report:", error);
    toast.error("Errore nella generazione del rapporto");
    return null;
  }
}
