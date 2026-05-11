import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

// Lightweight MPS message translation for email notifications
const mpsNotifTranslations: Record<string, string> = {
  "ready": "Pronta", "idle": "Inattiva", "printing": "In stampa",
  "warming up": "In riscaldamento", "power save": "Risparmio energetico",
  "sleep": "In sospensione", "offline": "Non in linea", "online": "In linea",
  "busy": "Occupata", "stopped": "Ferma", "error": "Errore",
  "jam": "Inceppamento carta", "paper jam": "Inceppamento carta",
  "cover open": "Coperchio aperto", "toner empty": "Toner esaurito",
  "toner low": "Toner in esaurimento", "paper empty": "Carta esaurita",
  "maintenance required": "Manutenzione necessaria",
  "service required": "Assistenza necessaria",
  "waste toner full": "Vaschetta recupero toner piena",
};

function translateMPSNotification(message: string | null | undefined): string {
  if (!message) return "";
  const trimmed = message.trim();
  return mpsNotifTranslations[trimmed.toLowerCase()] || trimmed;
}

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

interface ResendEmailOptions {
  from: string;
  to: string[];
  subject: string;
  html: string;
}

async function sendEmail(options: ResendEmailOptions) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${RESEND_API_KEY}`,
    },
    body: JSON.stringify(options),
  });
  
  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to send email: ${error}`);
  }
  
  return response.json();
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface TicketNotificationRequest {
  ticketId: string;
  eventType: "opened" | "closed";
}

function formatDate(dateString: string | null): string {
  if (!dateString) return "";
  const date = new Date(dateString);
  return date.toLocaleDateString("it-IT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

 function formatDateOnly(dateString: string | null): string {
   if (!dateString) return "";
   const date = new Date(dateString);
   return date.toLocaleDateString("it-IT", {
     day: "2-digit",
     month: "2-digit",
     year: "numeric",
   });
 }
 
 function formatCurrency(amount: number | null): string {
   if (amount === null || amount === undefined) return "N/D";
   return new Intl.NumberFormat("it-IT", {
     style: "currency",
     currency: "EUR",
   }).format(amount);
 }
 
 function formatNumber(num: number | null): string {
   if (num === null || num === undefined) return "N/D";
   return new Intl.NumberFormat("it-IT").format(num);
 }
 
 function formatPercentage(value: number | null): string {
   if (value === null || value === undefined) return "N/D";
   return `${value}%`;
 }
 
function translatePriority(priority: string | null): string {
  const translations: Record<string, string> = {
    bassa: "Bassa",
    normale: "Normale",
    alta: "Alta",
    fermo_macchina: "Fermo Macchina",
  };
  return translations[priority || "normale"] || priority || "Normale";
}

function translateStatus(status: string | null): string {
  const translations: Record<string, string> = {
    aperto: "Aperto",
    assegnato: "Assegnato",
    in_lavorazione: "In Lavorazione",
    in_attesa_ricambi: "In Attesa Ricambi",
    risolto: "Risolto",
    chiuso: "Chiuso",
  };
  return translations[status || "aperto"] || status || "Aperto";
}

 function replaceVariables(content: string, ticket: any, mpsData: any, contract: any, company: any): string {
   const client = ticket.clients || {};
   const machine = ticket.machines || {};
   const technician = ticket.assignee || {};
 
   const vars: Record<string, string> = {
     // ═══════════════════════════════════════════════════════════
     // LEGACY VARIABLES (backward compatibility)
     // ═══════════════════════════════════════════════════════════
     ticket_number: ticket.ticket_number || "",
     subject: ticket.subject || "",
     client_name: client.company_name || "",
     machine_brand: machine.brand || "",
     machine_model: machine.model || "",
     machine_serial: machine.serial_number || "",
     technician_name: technician.first_name ? `${technician.first_name} ${technician.last_name}` : "Non assegnato",
     opened_at: formatDate(ticket.opened_at),
     closed_at: formatDate(ticket.closed_at),
     priority: translatePriority(ticket.priority),
     status: translateStatus(ticket.status),
     description: ticket.description || "",
     intervention_notes: ticket.intervention_notes || "",
     requester_name: ticket.requester_name || "",
 
     // ═══════════════════════════════════════════════════════════
     // CLIENTE - 35 variabili
     // ═══════════════════════════════════════════════════════════
     cliente_ragione_sociale: client.company_name || "",
     cliente_nome: client.tech_contact_name || client.company_name || "",
     cliente_email: client.email || "",
     cliente_telefono: client.tech_contact_phone || "",
     cliente_partita_iva: client.vat_number || "",
     cliente_codice_fiscale: client.fiscal_code || "",
     cliente_pec: client.pec || "",
     cliente_sdi: client.sdi || "",
     cliente_indirizzo_legale: client.legal_address || "",
     cliente_indirizzo_installazione: client.installation_address || "",
     cliente_settore: client.sector || "",
     cliente_dimensione: client.company_size || "",
     cliente_stato: client.status || "",
     cliente_tier: client.client_tier || "",
     cliente_codice_legacy: client.legacy_code || "",
     cliente_decisore_nome: client.decision_maker_name || "",
     cliente_decisore_email: client.decision_maker_email || "",
     cliente_decisore_telefono: client.decision_maker_phone || "",
     cliente_tecnico_nome: client.tech_contact_name || "",
     cliente_tecnico_email: client.tech_contact_email || "",
     cliente_tecnico_telefono: client.tech_contact_phone || "",
     cliente_admin_nome: client.admin_contact_name || "",
     cliente_admin_email: client.admin_contact_email || "",
     cliente_admin_telefono: client.admin_contact_phone || "",
     cliente_bloccato: client.block_type ? "Sì" : "No",
     cliente_blocco_tipo: client.block_type || "",
     cliente_blocco_motivo: client.block_reason || "",
     cliente_blocco_importo: formatCurrency(client.block_amount),
     cliente_note: client.notes || "",
 
     // ═══════════════════════════════════════════════════════════
     // TICKET - 30 variabili
     // ═══════════════════════════════════════════════════════════
     ticket_numero: ticket.ticket_number || "",
     ticket_oggetto: ticket.subject || "",
     ticket_descrizione: ticket.description || "",
     ticket_tipo: ticket.ticket_type || "",
     ticket_priorita: translatePriority(ticket.priority),
     ticket_stato: translateStatus(ticket.status),
     ticket_data_apertura: formatDate(ticket.opened_at),
     ticket_data_chiusura: formatDate(ticket.closed_at),
     ticket_note_intervento: ticket.intervention_notes || "",
     ticket_soluzione: ticket.resolution || ticket.intervention_notes || "",
     ticket_parti_usate: ticket.parts_used || "",
     ticket_ore_lavoro: ticket.labor_hours ? String(ticket.labor_hours) : "",
     ticket_km_percorsi: ticket.km_traveled ? String(ticket.km_traveled) : "",
     ticket_costo_manodopera: formatCurrency(ticket.labor_cost),
     ticket_costo_parti: formatCurrency(ticket.parts_cost),
     ticket_costo_trasferta: formatCurrency(ticket.travel_cost),
     ticket_costo_totale: formatCurrency((ticket.labor_cost || 0) + (ticket.parts_cost || 0) + (ticket.travel_cost || 0)),
     ticket_richiedente_nome: ticket.requester_name || "",
     ticket_richiedente_email: ticket.requester_email || "",
     ticket_richiedente_telefono: ticket.requester_phone || "",
     ticket_tecnico_nome: technician.first_name ? `${technician.first_name} ${technician.last_name}` : "Non assegnato",
     ticket_tecnico_email: technician.email || "",
     ticket_tipo_intervento: ticket.intervention_type || "On-site",
     ticket_sla_scadenza: formatDate(ticket.sla_due_at),
     ticket_sla_rispettato: ticket.sla_met !== null ? (ticket.sla_met ? "Sì" : "No") : "",
     ticket_fatturabile: ticket.is_billable ? "Sì" : "No",
     ticket_coperto_contratto: ticket.covered_by_contract ? "Sì" : "No",
     ticket_data_programmata: formatDate(ticket.scheduled_at),
     ticket_contatori_bn: formatNumber(ticket.counter_mono_at_close),
     ticket_contatori_colore: formatNumber(ticket.counter_color_at_close),
 
     // ═══════════════════════════════════════════════════════════
     // MACCHINA - 20 variabili
     // ═══════════════════════════════════════════════════════════
     macchina_marca: machine.brand || "",
     macchina_modello: machine.model || "",
     macchina_seriale: machine.serial_number || "",
     macchina_tipo: machine.machine_type || "",
     macchina_categoria: machine.category || "",
     macchina_stato: machine.status || "",
     macchina_proprieta: machine.ownership_type || "",
     macchina_data_installazione: formatDateOnly(machine.installation_date),
     macchina_indirizzo: machine.installation_address || client.installation_address || "",
     macchina_piano: machine.floor_location || "",
     macchina_contatore_iniziale_bn: formatNumber(machine.initial_counter_mono),
     macchina_contatore_iniziale_colore: formatNumber(machine.initial_counter_color),
     macchina_contatore_attuale_bn: formatNumber(machine.current_counter_mono),
     macchina_contatore_attuale_colore: formatNumber(machine.current_counter_color),
     macchina_ultima_lettura: formatDateOnly(machine.last_reading_date),
     macchina_note: machine.notes || "",
     macchina_ip: machine.ip_address || "",
     macchina_accessori: machine.accessories || "",
     macchina_garanzia_scadenza: formatDateOnly(machine.warranty_end_date),
     macchina_prossima_manutenzione: formatDateOnly(machine.next_maintenance_date),
 
     // ═══════════════════════════════════════════════════════════
     // MPS MONITOR - 28 variabili
     // ═══════════════════════════════════════════════════════════
     mps_stato: mpsData ? (mpsData.is_offline ? "Offline" : "Online") : "N/D",
     mps_ultimo_aggiornamento: formatDate(mpsData?.last_seen_at),
     mps_contatore_bn: formatNumber(mpsData?.counter_mono),
     mps_contatore_colore: formatNumber(mpsData?.counter_color),
     mps_contatore_totale: formatNumber((mpsData?.counter_mono || 0) + (mpsData?.counter_color || 0)),
     mps_volume_mensile_bn: formatNumber(mpsData?.monthly_volume_mono),
     mps_volume_mensile_colore: formatNumber(mpsData?.monthly_volume_color),
     mps_volume_mensile_totale: formatNumber((mpsData?.monthly_volume_mono || 0) + (mpsData?.monthly_volume_color || 0)),
     mps_toner_nero: formatPercentage(mpsData?.toner_black),
     mps_toner_ciano: formatPercentage(mpsData?.toner_cyan),
     mps_toner_magenta: formatPercentage(mpsData?.toner_magenta),
     mps_toner_giallo: formatPercentage(mpsData?.toner_yellow),
     mps_waste_toner: formatPercentage(mpsData?.waste_toner),
     mps_drum_nero: formatPercentage(mpsData?.drum_black),
     mps_drum_colore: formatPercentage(mpsData?.drum_color),
     mps_fusore: formatPercentage(mpsData?.fuser_life),
     mps_cinghia_trasferimento: formatPercentage(mpsData?.transfer_belt),
     mps_kit_manutenzione: formatPercentage(mpsData?.maintenance_kit),
     mps_ip_address: mpsData?.ip_address || "",
     mps_hostname: mpsData?.hostname || "",
     mps_mac_address: mpsData?.mac_address || "",
     mps_messaggio_pannello: mpsData?.panel_message ? translateMPSNotification(mpsData.panel_message) : "",
     mps_ultimo_errore: mpsData?.last_error ? translateMPSNotification(mpsData.last_error) : "",
     mps_alert_attivi: mpsData?.active_alerts || "",
     mps_durata_residua_toner: mpsData?.estimated_toner_pages ? `~${formatNumber(mpsData.estimated_toner_pages)} pagine` : "N/D",
     mps_data_esaurimento: mpsData?.estimated_toner_date ? `~${formatDateOnly(mpsData.estimated_toner_date)}` : "N/D",
     mps_firmware: mpsData?.firmware_version || "",
     mps_giorni_offline: mpsData?.days_offline ? String(mpsData.days_offline) : "0",
 
     // ═══════════════════════════════════════════════════════════
     // CONTRATTO - 25 variabili
     // ═══════════════════════════════════════════════════════════
     contratto_numero: contract?.contract_number || "",
     contratto_tipo: contract?.contract_type || "",
     contratto_stato: contract?.status || "",
     contratto_data_inizio: formatDateOnly(contract?.start_date),
     contratto_data_fine: formatDateOnly(contract?.end_date),
     contratto_durata_mesi: contract?.duration_months ? String(contract.duration_months) : "",
     contratto_mesi_rimanenti: contract?.months_remaining ? String(contract.months_remaining) : "",
     contratto_canone_mensile: formatCurrency(contract?.monthly_fee),
     contratto_canone_trimestrale: formatCurrency((contract?.monthly_fee || 0) * 3),
     contratto_copie_incluse_bn: formatNumber(contract?.included_copies_mono),
     contratto_copie_incluse_colore: formatNumber(contract?.included_copies_color),
     contratto_costo_extra_bn: contract?.extra_copy_cost_mono ? `€ ${contract.extra_copy_cost_mono.toFixed(4)}` : "",
     contratto_costo_extra_colore: contract?.extra_copy_cost_color ? `€ ${contract.extra_copy_cost_color.toFixed(4)}` : "",
     contratto_copie_eccedenti_bn: formatNumber(contract?.excess_copies_mono),
     contratto_copie_eccedenti_colore: formatNumber(contract?.excess_copies_color),
     contratto_sla: contract?.sla_hours ? `${contract.sla_hours}h` : "",
     contratto_toner_incluso: contract?.toner_included ? "Sì" : "No",
     contratto_assistenza_inclusa: contract?.assistance_included ? "Sì" : "No",
     contratto_carnet_ore_totali: contract?.carnet_hours_total ? String(contract.carnet_hours_total) : "",
     contratto_carnet_ore_residue: contract?.carnet_hours_remaining ? String(contract.carnet_hours_remaining) : "",
     contratto_carnet_ore_usate: contract?.carnet_hours_total && contract?.carnet_hours_remaining 
       ? String(contract.carnet_hours_total - contract.carnet_hours_remaining) : "",
     contratto_tariffa_oraria: formatCurrency(contract?.hourly_rate),
     contratto_frequenza_canone: contract?.billing_frequency || "",
     contratto_giorni_scadenza: contract?.end_date 
       ? String(Math.max(0, Math.ceil((new Date(contract.end_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))) : "",
     contratto_prossimo_rinnovo: formatDateOnly(contract?.next_renewal_date),
 
     // ═══════════════════════════════════════════════════════════
     // INTERVENTO (same as ticket for now)
     // ═══════════════════════════════════════════════════════════
     intervento_data: formatDateOnly(ticket.closed_at || ticket.opened_at),
     intervento_ora_inizio: ticket.started_at ? new Date(ticket.started_at).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" }) : "",
     intervento_ora_fine: ticket.closed_at ? new Date(ticket.closed_at).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" }) : "",
     intervento_durata: ticket.labor_hours ? String(ticket.labor_hours) : "",
     intervento_tecnico: technician.first_name ? `${technician.first_name} ${technician.last_name}` : "",
     intervento_tipo: ticket.intervention_type || "On-site",
     intervento_descrizione: ticket.description || "",
     intervento_attivita: ticket.intervention_notes || "",
     intervento_esito: ticket.status === "chiuso" ? "Completato con successo" : translateStatus(ticket.status),
     intervento_note: ticket.internal_notes || "",
     intervento_materiali: ticket.parts_used || "",
     intervento_costo: formatCurrency((ticket.labor_cost || 0) + (ticket.parts_cost || 0)),
     intervento_fatturabile: ticket.is_billable ? "Sì" : "No (coperto da contratto)",
     intervento_firma_cliente: ticket.signed_by || "",
     intervento_valutazione: ticket.customer_rating ? `${"⭐".repeat(ticket.customer_rating)} (${ticket.customer_rating}/5)` : "",
 
     // ═══════════════════════════════════════════════════════════
     // AZIENDA (operatore) - from company settings
     // ═══════════════════════════════════════════════════════════
     azienda_nome: company?.name || "CN Solution",
     azienda_email: company?.email || "",
     azienda_pec: company?.pec || "",
     azienda_telefono: company?.phone || "",
     azienda_indirizzo: company?.address ? `${company.address}, ${company.postal_code} ${company.city} ${company.province}` : "",
     azienda_partita_iva: company?.vat_number || "",
     azienda_whatsapp: company?.whatsapp || company?.phone || "",
     azienda_website: company?.website || "",
     azienda_link_portale: company?.portal_url || "",
     azienda_link_assistenza: company?.support_url || "",
     azienda_orari: company?.business_hours || "",
     azienda_social_linkedin: company?.linkedin || "",
   };
 
   return content.replace(/\{\{(\w+)\}\}/g, (_, key) => vars[key] || "");
}

Deno.serve(async (req: Request): Promise<Response> => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { ticketId, eventType }: TicketNotificationRequest = await req.json();

    if (!ticketId || !eventType) {
      throw new Error("ticketId and eventType are required");
    }

    console.log(`Processing ticket notification: ${eventType} for ticket ${ticketId}`);

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch ticket with relations
    const { data: ticket, error: ticketError } = await supabase
      .from("tickets")
      .select(`
        *,
        clients(id, company_name, email, tech_contact_email, tech_contact_name),
         clients(*),
         machines(*),
        assignee:employees!tickets_assigned_to_fkey(id, first_name, last_name)
      `)
      .eq("id", ticketId)
      .single();

    if (ticketError || !ticket) {
      console.error("Error fetching ticket:", ticketError);
      throw new Error("Ticket not found");
    }

    console.log(`Ticket found: ${ticket.ticket_number}`);

     // Fetch MPS data if machine is monitored
     let mpsData = null;
     if (ticket.machines?.id) {
       const { data: mps } = await supabase
         .from("mps_device_cache")
         .select("*")
         .eq("machine_id", ticket.machines.id)
         .maybeSingle();
       mpsData = mps;
     }
 
     // Fetch active contract for the machine or client
     let contract = null;
     if (ticket.machines?.id || ticket.client_id) {
       const { data: contractData } = await supabase
         .from("contracts")
         .select("*")
         .eq("client_id", ticket.client_id)
         .eq("status", "active")
         .maybeSingle();
       contract = contractData;
     }
 
     // Fetch company info
     let company = null;
     if (ticket.company_id) {
       const { data: companyData } = await supabase
         .from("companies")
         .select("*")
         .eq("id", ticket.company_id)
         .single();
       company = companyData;
     }

    // Determine trigger type
    const triggerType = eventType === "opened" ? "ticket_opened" : "ticket_closed";

    // Find active automations for this trigger
    const { data: automations, error: automationsError } = await supabase
      .from("marketing_automations")
      .select("*")
      .eq("trigger_type", triggerType)
      .eq("is_active", true)
      .eq("company_id", ticket.company_id);

    if (automationsError) {
      console.error("Error fetching automations:", automationsError);
      throw new Error("Failed to fetch automations");
    }

    if (!automations || automations.length === 0) {
      console.log(`No active automations found for trigger: ${triggerType}`);
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: "No active automations for this trigger",
          emailsSent: 0 
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Determine recipient email
    const recipientEmail =
      ticket.requester_email ||
      ticket.clients?.tech_contact_email ||
      ticket.clients?.email;

    if (!recipientEmail) {
      console.log("No recipient email found for ticket");
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: "No recipient email available",
          emailsSent: 0 
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Verify Resend API key is configured
    if (!RESEND_API_KEY) {
      console.error("RESEND_API_KEY not configured");
      throw new Error("Email service not configured");
    }

    // Get sender settings from app_settings
    const { data: settings } = await supabase
      .from("app_settings")
      .select("key, value")
      .in("key", ["sender_email", "sender_name"]);

    const settingsMap = (settings || []).reduce((acc: Record<string, string>, s: any) => {
      acc[s.key] = s.value;
      return acc;
    }, {});

    const senderEmail = "no-reply@cnsolution.it";
    const senderName = "CN Solution";

    let emailsSent = 0;

    // Process each automation
    for (const automation of automations) {
      const actions = automation.actions || [];
      const emailAction = actions.find((a: any) => a.type === "send_email");

      if (!emailAction?.template_id) {
        console.log(`Automation ${automation.id} has no email template configured`);
        continue;
      }

      // Fetch template
      const { data: template, error: templateError } = await supabase
        .from("email_templates")
        .select("*")
        .eq("id", emailAction.template_id)
        .single();

      if (templateError || !template) {
        console.error(`Template not found for automation ${automation.id}:`, templateError);
        continue;
      }

      // Replace variables in template
       const htmlContent = replaceVariables(template.html_content, ticket, mpsData, contract, company);
       const subject = replaceVariables(template.subject, ticket, mpsData, contract, company);

      // Check for delay
      const delayMinutes = emailAction.delay_minutes || 0;
      if (delayMinutes > 0) {
        console.log(`Delay of ${delayMinutes} minutes configured - email will be sent with delay`);
        // For now, we send immediately. A proper implementation would use a job queue.
      }

      // Send email via Resend
      try {
        const emailResponse = await sendEmail({
          from: `${senderName} <${senderEmail}>`,
          to: [recipientEmail],
          subject: subject,
          html: htmlContent,
        });

        console.log(`Email sent successfully:`, emailResponse);
        emailsSent++;

        // Update automation execution count
        await supabase
          .from("marketing_automations")
          .update({
            execution_count: (automation.execution_count || 0) + 1,
            last_executed_at: new Date().toISOString(),
          })
          .eq("id", automation.id);

        // Log to ticket activity
        await supabase.from("ticket_activity_log").insert([
          {
            ticket_id: ticketId,
            activity_type: "email_sent",
            description: `Email automatica inviata: ${subject}`,
            metadata: {
              automation_id: automation.id,
              template_id: template.id,
              recipient: recipientEmail,
              event_type: eventType,
            },
          },
        ]);
      } catch (emailError) {
        console.error(`Failed to send email for automation ${automation.id}:`, emailError);
      }
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: `Processed ${automations.length} automations`,
        emailsSent 
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    console.error("Error in send-ticket-notification:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
