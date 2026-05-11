import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface CreateQuoteRequest {
  conversationId: string;
  clientId?: string;
  machineId?: string;
  companyId: string;
  customerName?: string;
  customerEmail?: string;
  oggetto: string;
  tipoIntervento: 'remoto' | 'onsite' | 'laboratorio';
  oreStimate: number;
  tariffa_oraria?: number;
  dirittoChiamata?: number;
}

interface AcceptQuoteRequest {
  token: string;
  customerName?: string;
  customerEmail?: string;
  customerNotes?: string;
  preferredDate?: string;
  preferredTimeSlot?: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const url = new URL(req.url);
    const action = url.searchParams.get("action") || "create";

    // CREATE: AI creates a new quote
    if (action === "create") {
      const body: CreateQuoteRequest = await req.json();
      
      // Fetch price list from company or client
      let priceList = null;
      if (body.clientId) {
        const { data: client } = await supabase
          .from('clients')
          .select('service_price_list_id')
          .eq('id', body.clientId)
          .single();
        
        if (client?.service_price_list_id) {
          const { data } = await supabase
            .from('service_price_lists')
            .select('*')
            .eq('id', client.service_price_list_id)
            .single();
          priceList = data;
        }
      }
      
      // Default pricing if no price list
      const hourlyRate = body.tariffa_oraria || priceList?.hourly_rate_onsite || 45;
      const callFee = body.dirittoChiamata ?? priceList?.call_fee ?? 25;
      
      // Calculate totals
      const manodopera = body.oreStimate * hourlyRate;
      const imponibile = manodopera + callFee;
      const iva = imponibile * 0.22;
      const totale = imponibile + iva;
      
      // Generate quote number
      const now = new Date();
      const quoteNumber = `AI-PRV-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
      
      // Create the quote record
      const { data: quote, error } = await supabase
        .from('ai_quotes')
        .insert({
          company_id: body.companyId,
          conversation_id: body.conversationId,
          client_id: body.clientId || null,
          machine_id: body.machineId || null,
          quote_number: quoteNumber,
          oggetto: body.oggetto,
          tipo_intervento: body.tipoIntervento,
          ore_stimate: body.oreStimate,
          tariffa_oraria: hourlyRate,
          diritto_chiamata: callFee,
          manodopera,
          imponibile,
          iva,
          totale,
          customer_name: body.customerName,
          customer_email: body.customerEmail,
          status: 'pending',
        })
        .select()
        .single();
      
      if (error) throw error;
      
      // Get machine info for display
      let machineInfo = null;
      if (body.machineId) {
        const { data } = await supabase
          .from('machines')
          .select('brand, model, serial_number')
          .eq('id', body.machineId)
          .single();
        machineInfo = data;
      }
      
      // Build acceptance URL
      const baseUrl = Deno.env.get("PUBLIC_SITE_URL") || "https://crmcnsolution.lovable.app";
      const acceptUrl = `${baseUrl}/preventivo/${quote.acceptance_token}`;
      
      return new Response(
        JSON.stringify({
          success: true,
          quote: {
            id: quote.id,
            quoteNumber,
            oggetto: body.oggetto,
            tipoIntervento: body.tipoIntervento,
            oreStimate: body.oreStimate,
            tariffaOraria: hourlyRate,
            dirittoChiamata: callFee,
            manodopera,
            imponibile,
            iva,
            totale,
            acceptUrl,
            expiresAt: quote.expires_at,
          },
          machineInfo,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // SEND: Mark quote as sent and optionally send email
    if (action === "send") {
      const { quoteId, sendEmail } = await req.json();
      
      const { data: quote, error } = await supabase
        .from('ai_quotes')
        .update({ 
          status: 'sent', 
          sent_at: new Date().toISOString() 
        })
        .eq('id', quoteId)
        .select('*, clients(company_name, email), machines(brand, model, serial_number)')
        .single();
      
      if (error) throw error;
      
      // Send email if requested
      if (sendEmail && quote.customer_email) {
        const baseUrl = Deno.env.get("PUBLIC_SITE_URL") || "https://crmcnsolution.lovable.app";
        const acceptUrl = `${baseUrl}/preventivo/${quote.acceptance_token}`;
        
        // Get company info
        const { data: company } = await supabase
          .from('companies')
          .select('name, email, phone, logo_url')
          .eq('id', quote.company_id)
          .single();
        
        // Call email function (Resend)
        try {
          await supabase.functions.invoke('send-quote-email', {
            body: {
              to: quote.customer_email,
              customerName: quote.customer_name || quote.clients?.company_name,
              quoteNumber: quote.quote_number,
              oggetto: quote.oggetto,
              totale: quote.totale,
              acceptUrl,
              companyName: company?.name,
              companyEmail: company?.email,
              companyPhone: company?.phone,
              machineInfo: quote.machines ? `${quote.machines.brand} ${quote.machines.model}` : null,
              companyLogoUrl: company?.logo_url || null,
            }
          });
        } catch (emailError) {
          console.error('Email send failed:', emailError);
          // Continue anyway - quote is still created
        }
      }
      
      return new Response(
        JSON.stringify({ success: true, quote }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // VIEW: Customer opens the quote link
    if (action === "view") {
      const token = url.searchParams.get("token");
      if (!token) throw new Error("Token required");
      
      const { data: quote, error } = await supabase
        .from('ai_quotes')
        .select(`
          *,
          clients(company_name, email, phone, legal_address),
          machines(brand, model, serial_number, installation_address)
        `)
        .eq('acceptance_token', token)
        .single();
      
      if (error || !quote) {
        return new Response(
          JSON.stringify({ success: false, error: "Preventivo non trovato" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      // Mark as viewed if first time
      if (!quote.viewed_at) {
        await supabase
          .from('ai_quotes')
          .update({ viewed_at: new Date().toISOString(), status: 'viewed' })
          .eq('id', quote.id);
      }
      
      // Get company info for display
      const { data: company } = await supabase
        .from('companies')
        .select('name, logo_url, address, city, postal_code, province, phone, email, vat_number, bank_name, bank_iban')
        .eq('id', quote.company_id)
        .single();
      
      // Check expiration
      const isExpired = new Date(quote.expires_at) < new Date();
      
      return new Response(
        JSON.stringify({ 
          success: true, 
          quote: { ...quote, isExpired },
          company,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ACCEPT: Customer accepts the quote
    if (action === "accept") {
      const body: AcceptQuoteRequest = await req.json();
      
      // Find quote by token
      const { data: existingQuote } = await supabase
        .from('ai_quotes')
        .select('*, clients(company_name)')
        .eq('acceptance_token', body.token)
        .single();
      
      if (!existingQuote) {
        return new Response(
          JSON.stringify({ success: false, error: "Preventivo non trovato" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      // Check if already responded
      if (existingQuote.status === 'accepted' || existingQuote.status === 'rejected') {
        return new Response(
          JSON.stringify({ success: false, error: "Questo preventivo ha già ricevuto risposta" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      // Check expiration
      if (new Date(existingQuote.expires_at) < new Date()) {
        return new Response(
          JSON.stringify({ success: false, error: "Questo preventivo è scaduto" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      // Update quote status
      const { data: quote, error } = await supabase
        .from('ai_quotes')
        .update({
          status: 'accepted',
          responded_at: new Date().toISOString(),
          customer_name: body.customerName || existingQuote.customer_name,
          customer_email: body.customerEmail || existingQuote.customer_email,
          customer_response_notes: body.customerNotes,
          preferred_date: body.preferredDate,
          preferred_time_slot: body.preferredTimeSlot,
        })
        .eq('acceptance_token', body.token)
        .select()
        .single();
      
      if (error) throw error;
      
      // Create ticket automatically
      const preferredDateStr = body.preferredDate 
        ? new Date(body.preferredDate).toLocaleDateString('it-IT')
        : 'Da concordare';
      
      const { data: ticket, error: ticketError } = await supabase
        .from('tickets')
        .insert({
          company_id: quote.company_id,
          client_id: quote.client_id,
          machine_id: quote.machine_id,
          subject: `[PREVENTIVO ACCETTATO] ${quote.oggetto}`,
          description: `Il cliente ha accettato il preventivo ${quote.quote_number}.

**Dettagli Preventivo:**
- Tipo intervento: ${quote.tipo_intervento}
- Ore stimate: ${quote.ore_stimate}
- Totale: €${quote.totale.toFixed(2)}

**Preferenza cliente:**
- Data preferita: ${preferredDateStr}
- Fascia oraria: ${body.preferredTimeSlot || 'Non specificata'}
${body.customerNotes ? `- Note: ${body.customerNotes}` : ''}

*Preventivo generato da AI Chat*`,
          status: 'open',
          priority: 'medium',
          channel: 'ai_chat',
          source_ai_conversation_id: quote.conversation_id,
        })
        .select()
        .single();
      
      if (!ticketError && ticket) {
        // Link ticket to quote
        await supabase
          .from('ai_quotes')
          .update({ ticket_id: ticket.id })
          .eq('id', quote.id);
        
        // Create notification for operators
        await supabase.from('notifications').insert({
          company_id: quote.company_id,
          type: 'system',
          title: '✅ Preventivo Accettato',
          message: `${existingQuote.clients?.company_name || quote.customer_name} ha accettato il preventivo ${quote.quote_number} (€${quote.totale.toFixed(2)}). Data preferita: ${preferredDateStr}`,
          reference_type: 'ticket',
          reference_id: ticket.id,
        });
      }
      
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: "Preventivo accettato con successo! Sarai contattato per confermare l'appuntamento.",
          ticketId: ticket?.id,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // REJECT: Customer rejects the quote
    if (action === "reject") {
      const { token, reason } = await req.json();
      
      const { data: quote, error } = await supabase
        .from('ai_quotes')
        .update({
          status: 'rejected',
          responded_at: new Date().toISOString(),
          customer_response_notes: reason,
        })
        .eq('acceptance_token', token)
        .select('*, clients(company_name)')
        .single();
      
      if (error) throw error;
      
      // Notify operators
      await supabase.from('notifications').insert({
        company_id: quote.company_id,
        type: 'system',
        title: '❌ Preventivo Rifiutato',
        message: `${quote.clients?.company_name || quote.customer_name} ha rifiutato il preventivo ${quote.quote_number}. ${reason ? `Motivo: ${reason}` : ''}`,
        reference_type: 'ai_quote',
        reference_id: quote.id,
      });
      
      return new Response(
        JSON.stringify({ success: true, message: "Grazie per la risposta. Ti contatteremo per capire come possiamo aiutarti." }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    throw new Error(`Unknown action: ${action}`);
    
  } catch (error) {
    console.error("Error in ai-quote-manager:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
