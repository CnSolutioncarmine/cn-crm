import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface RenewalProposal {
  contractId: string;
  contractNumber: string;
  clientName: string;
  clientEmail: string | null;
  clientPhone: string | null;
  currentFee: number;
  proposedFee: number;
  istatAdjustment: number;
  daysUntilExpiry: number;
  renewalMonths: number;
  expiryDate: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { 
      action = "check", 
      companyId, 
      contractId,
      sendNotifications = false,
      istatRate = 2.5 // Default ISTAT rate
    } = await req.json();

    // Action: Check contracts expiring soon
    if (action === "check") {
      const now = new Date();
      const thirtyDaysLater = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
      const sixtyDaysLater = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);

      // Find contracts expiring in 60/30/15 days
      let query = supabase
        .from("contracts")
        .select(`
          id, contract_number, contract_type, monthly_fee, end_date,
          istat_indexed, istat_percentage, auto_renewal, renewal_months,
          client:clients(id, company_name, email, phone, decision_maker_email)
        `)
        .eq("status", "active")
        .lte("end_date", sixtyDaysLater.toISOString().split('T')[0])
        .gte("end_date", now.toISOString().split('T')[0]);

      if (companyId) {
        query = query.eq("company_id", companyId);
      }

      const { data: contracts, error } = await query;

      if (error) throw error;

      const renewalProposals: RenewalProposal[] = [];

      for (const contract of contracts || []) {
        const expiryDate = new Date(contract.end_date);
        const daysUntilExpiry = Math.ceil(
          (expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
        );

        // Calculate ISTAT adjustment if applicable
        const effectiveIstatRate = contract.istat_indexed 
          ? (contract.istat_percentage || istatRate) 
          : 0;
        
        const istatAdjustment = contract.monthly_fee * (effectiveIstatRate / 100);
        const proposedFee = contract.monthly_fee + istatAdjustment;

        const client = contract.client as any;
        
        renewalProposals.push({
          contractId: contract.id,
          contractNumber: contract.contract_number,
          clientName: client?.company_name || "Cliente",
          clientEmail: client?.decision_maker_email || client?.email,
          clientPhone: client?.phone,
          currentFee: contract.monthly_fee,
          proposedFee: Math.round(proposedFee * 100) / 100,
          istatAdjustment: Math.round(istatAdjustment * 100) / 100,
          daysUntilExpiry,
          renewalMonths: contract.renewal_months || 12,
          expiryDate: contract.end_date,
        });
      }

      // Group by urgency
      const critical = renewalProposals.filter(p => p.daysUntilExpiry <= 15);
      const urgent = renewalProposals.filter(p => p.daysUntilExpiry > 15 && p.daysUntilExpiry <= 30);
      const upcoming = renewalProposals.filter(p => p.daysUntilExpiry > 30);

      // Send notifications if requested
      if (sendNotifications && renewalProposals.length > 0) {
        const resendApiKey = Deno.env.get("RESEND_API_KEY");
        
        if (resendApiKey) {
          // Send notifications for critical (15 days) and urgent (30 days)
          for (const proposal of [...critical, ...urgent]) {
            if (proposal.clientEmail) {
              const urgencyLabel = proposal.daysUntilExpiry <= 15 ? "URGENTE" : "Promemoria";
              
              try {
                await fetch("https://api.resend.com/emails", {
                  method: "POST",
                  headers: {
                    Authorization: `Bearer ${resendApiKey}`,
                    "Content-Type": "application/json",
                  },
                  body: JSON.stringify({
                    from: "noreply@crmcnsolution.lovable.app",
                    to: [proposal.clientEmail],
                    subject: `[${urgencyLabel}] Rinnovo contratto ${proposal.contractNumber}`,
                    html: `
                      <h2>Promemoria Rinnovo Contratto</h2>
                      <p>Gentile ${proposal.clientName},</p>
                      <p>Il suo contratto <strong>${proposal.contractNumber}</strong> scadrà tra <strong>${proposal.daysUntilExpiry} giorni</strong> (${proposal.expiryDate}).</p>
                      
                      <h3>Proposta di Rinnovo</h3>
                      <ul>
                        <li>Canone attuale: €${proposal.currentFee.toFixed(2)}/mese</li>
                        ${proposal.istatAdjustment > 0 ? `<li>Adeguamento ISTAT: +€${proposal.istatAdjustment.toFixed(2)}/mese</li>` : ''}
                        <li><strong>Nuovo canone proposto: €${proposal.proposedFee.toFixed(2)}/mese</strong></li>
                        <li>Durata rinnovo: ${proposal.renewalMonths} mesi</li>
                      </ul>
                      
                      <p>Per procedere al rinnovo o per qualsiasi chiarimento, contattaci.</p>
                      
                      <p>Cordiali saluti,<br>Il Team Assistenza</p>
                    `,
                  }),
                });

                // Log notification sent
                await supabase.from("audit_logs").insert({
                  table_name: "contracts",
                  record_id: proposal.contractId,
                  action: "renewal_notification_sent",
                  new_data: {
                    email: proposal.clientEmail,
                    daysUntilExpiry: proposal.daysUntilExpiry,
                    proposedFee: proposal.proposedFee,
                  },
                });
              } catch (emailError) {
                console.error(`Failed to send email to ${proposal.clientEmail}:`, emailError);
              }
            }
          }
        }
      }

      return new Response(
        JSON.stringify({
          success: true,
          summary: {
            total: renewalProposals.length,
            critical: critical.length,
            urgent: urgent.length,
            upcoming: upcoming.length,
          },
          proposals: {
            critical,
            urgent,
            upcoming,
          },
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Action: Generate renewal proposal for specific contract
    if (action === "generate-proposal" && contractId) {
      const { data: contract, error: contractError } = await supabase
        .from("contracts")
        .select(`
          *,
          client:clients(id, company_name, email, phone, decision_maker_email),
          machines(id, brand, model, serial_number)
        `)
        .eq("id", contractId)
        .single();

      if (contractError || !contract) {
        throw new Error("Contratto non trovato");
      }

      // Calculate new fee with ISTAT
      const effectiveIstatRate = contract.istat_indexed 
        ? (contract.istat_percentage || istatRate) 
        : 0;
      
      const istatAdjustment = contract.monthly_fee * (effectiveIstatRate / 100);
      const proposedFee = contract.monthly_fee + istatAdjustment;
      const renewalMonths = contract.renewal_months || 12;

      // Calculate new dates
      const currentEndDate = new Date(contract.end_date);
      const newStartDate = new Date(currentEndDate);
      newStartDate.setDate(newStartDate.getDate() + 1);
      const newEndDate = new Date(newStartDate);
      newEndDate.setMonth(newEndDate.getMonth() + renewalMonths);

      const client = contract.client as any;

      return new Response(
        JSON.stringify({
          success: true,
          contract: {
            id: contract.id,
            contractNumber: contract.contract_number,
            contractType: contract.contract_type,
            currentFee: contract.monthly_fee,
            proposedFee: Math.round(proposedFee * 100) / 100,
            istatAdjustment: Math.round(istatAdjustment * 100) / 100,
            istatRate: effectiveIstatRate,
            currentEndDate: contract.end_date,
            proposedStartDate: newStartDate.toISOString().split('T')[0],
            proposedEndDate: newEndDate.toISOString().split('T')[0],
            renewalMonths,
            slaType: contract.sla_type,
            tonerIncluded: contract.toner_included,
            assistanceIncluded: contract.assistance_included,
            partsIncluded: contract.parts_included,
          },
          client: {
            id: client?.id,
            name: client?.company_name,
            email: client?.decision_maker_email || client?.email,
            phone: client?.phone,
          },
          machines: contract.machines || [],
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Action: Execute renewal (create new contract)
    if (action === "execute-renewal" && contractId) {
      const { newFee, renewalMonths = 12, notes } = await req.json();

      const { data: oldContract, error: oldError } = await supabase
        .from("contracts")
        .select("*")
        .eq("id", contractId)
        .single();

      if (oldError || !oldContract) {
        throw new Error("Contratto originale non trovato");
      }

      // Calculate new dates
      const currentEndDate = new Date(oldContract.end_date);
      const newStartDate = new Date(currentEndDate);
      newStartDate.setDate(newStartDate.getDate() + 1);
      const newEndDate = new Date(newStartDate);
      newEndDate.setMonth(newEndDate.getMonth() + renewalMonths);

      // Generate new contract number
      const newContractNumber = `${oldContract.contract_number}-R${new Date().getFullYear()}`;

      // Create renewed contract
      const { data: newContract, error: createError } = await supabase
        .from("contracts")
        .insert({
          ...oldContract,
          id: undefined,
          contract_number: newContractNumber,
          monthly_fee: newFee || oldContract.monthly_fee,
          start_date: newStartDate.toISOString().split('T')[0],
          end_date: newEndDate.toISOString().split('T')[0],
          duration_months: renewalMonths,
          status: "active",
          previous_contract_id: contractId,
          notes: notes || `Rinnovo da contratto ${oldContract.contract_number}`,
          created_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (createError) throw createError;

      // Update old contract status
      await supabase
        .from("contracts")
        .update({ status: "renewed", renewed_contract_id: newContract.id })
        .eq("id", contractId);

      // Update machines to new contract
      await supabase
        .from("machines")
        .update({ contract_id: newContract.id })
        .eq("contract_id", contractId);

      // Log renewal
      await supabase.from("audit_logs").insert({
        table_name: "contracts",
        record_id: newContract.id,
        action: "contract_renewed",
        old_data: { previousContractId: contractId, previousNumber: oldContract.contract_number },
        new_data: { newContractId: newContract.id, newNumber: newContractNumber },
      });

      return new Response(
        JSON.stringify({
          success: true,
          message: "Contratto rinnovato con successo",
          oldContract: {
            id: contractId,
            number: oldContract.contract_number,
          },
          newContract: {
            id: newContract.id,
            number: newContractNumber,
            startDate: newStartDate.toISOString().split('T')[0],
            endDate: newEndDate.toISOString().split('T')[0],
            monthlyFee: newContract.monthly_fee,
          },
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ error: "Azione non valida" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Contract renewal error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Errore del servizio" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
