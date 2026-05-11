import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { company_id, period_from, period_to } = await req.json();
    if (!company_id) throw new Error('company_id is required');

    const fromDate = period_from || new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1).toISOString().split('T')[0];
    const toDate = period_to || new Date(new Date().getFullYear(), new Date().getMonth(), 0).toISOString().split('T')[0];

    console.log(`[mps-billing-sync] Processing period ${fromDate} to ${toDate} for company ${company_id}`);

    // Get active contracts with MPS machines
    const { data: contracts, error: cErr } = await supabase
      .from('contracts')
      .select('id, client_id, machine_id, included_copies_bw, included_copies_color, extra_copy_cost_bw, extra_copy_cost_color, monthly_fee, billing_frequency, contract_number, machines(serial_number, model, brand)')
      .eq('company_id', company_id)
      .eq('status', 'attivo')
      .not('machine_id', 'is', null);

    if (cErr) throw cErr;
    if (!contracts?.length) {
      return new Response(JSON.stringify({ success: true, message: 'No active contracts', invoices_created: 0 }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    let invoicesCreated = 0;
    const errors: string[] = [];

    for (const contract of contracts) {
      try {
        // Get unbilled readings for this machine in the period
        const { data: readings } = await supabase
          .from('meter_readings')
          .select('*')
          .eq('machine_id', contract.machine_id)
          .gte('reading_at', fromDate)
          .lte('reading_at', toDate + 'T23:59:59')
          .eq('billed', false)
          .order('reading_at', { ascending: true });

        if (!readings?.length || readings.length < 2) continue;

        const firstReading = readings[0];
        const lastReading = readings[readings.length - 1];

        const copiesBW = Math.max(0, (lastReading.counter_bw || 0) - (firstReading.counter_bw || 0));
        const copiesColor = Math.max(0, (lastReading.counter_color || 0) - (firstReading.counter_color || 0));

        const includedBW = contract.included_copies_bw || 0;
        const includedColor = contract.included_copies_color || 0;
        const excessBW = Math.max(0, copiesBW - includedBW);
        const excessColor = Math.max(0, copiesColor - includedColor);

        if (excessBW === 0 && excessColor === 0) {
          // Mark readings as billed even if no excess
          const readingIds = readings.map(r => r.id);
          await supabase.from('meter_readings').update({ billed: true }).in('id', readingIds);
          continue;
        }

        const costBW = excessBW * (contract.extra_copy_cost_bw || 0);
        const costColor = excessColor * (contract.extra_copy_cost_color || 0);
        const subtotal = Number((costBW + costColor).toFixed(2));
        const vatRate = 22;
        const vatAmount = Number((subtotal * vatRate / 100).toFixed(2));
        const totalAmount = Number((subtotal + vatAmount).toFixed(2));

        const machine = contract.machines as any;
        const machineLabel = machine ? `${machine.brand || ''} ${machine.model || ''} (${machine.serial_number || ''})` : '';

        // Create draft invoice
        const { data: invoice, error: invErr } = await supabase
          .from('invoices')
          .insert({
            company_id,
            client_id: contract.client_id,
            contract_id: contract.id,
            invoice_number: `TEMP-${Date.now()}`,
            invoice_date: new Date().toISOString().split('T')[0],
            due_date: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
            subtotal,
            vat_rate: vatRate,
            vat_amount: vatAmount,
            total_amount: totalAmount,
            status: 'bozza',
            notes: `Eccedenze copie ${fromDate} - ${toDate}\n${machineLabel}\nContratto: ${contract.contract_number || contract.id.slice(0, 8)}`,
          })
          .select('id')
          .single();

        if (invErr) {
          errors.push(`Contract ${contract.id}: ${invErr.message}`);
          continue;
        }

        // Create invoice lines
        const lines: any[] = [];
        if (excessBW > 0) {
          lines.push({
            invoice_id: invoice.id,
            description: `Eccedenza copie B/N - ${machineLabel}`,
            quantity: excessBW,
            unit_price: contract.extra_copy_cost_bw || 0,
            discount_percent: 0,
            line_total: costBW,
          });
        }
        if (excessColor > 0) {
          lines.push({
            invoice_id: invoice.id,
            description: `Eccedenza copie Colore - ${machineLabel}`,
            quantity: excessColor,
            unit_price: contract.extra_copy_cost_color || 0,
            discount_percent: 0,
            line_total: costColor,
          });
        }

        if (lines.length > 0) {
          await supabase.from('invoice_lines').insert(lines);
        }

        // Mark readings as billed
        const readingIds = readings.map(r => r.id);
        await supabase.from('meter_readings').update({ billed: true }).in('id', readingIds);

        invoicesCreated++;
      } catch (e: any) {
        errors.push(`Contract ${contract.id}: ${e.message}`);
      }
    }

    return new Response(JSON.stringify({
      success: true,
      invoices_created: invoicesCreated,
      contracts_processed: contracts.length,
      period: { from: fromDate, to: toDate },
      errors: errors.length > 0 ? errors : undefined,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  } catch (error: any) {
    console.error('[mps-billing-sync] Error:', error);
    return new Response(JSON.stringify({ success: false, error: error.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
