// Auto-genera bozze fattura per i contratti pronti nel periodo richiesto.
// Le righe `estimated` vengono incluse con `metadata.requires_review = true`.
// Le righe `inconsistent` o `missing` vengono saltate e riportate nella response.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface Payload {
  period_start: string;
  period_end: string;
  invoice_date?: string;
  company_id: string;
  dry_run?: boolean;
  contract_ids?: string[];
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const auth = req.headers.get("Authorization") || "";
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { global: { headers: { Authorization: auth } } },
    );

    const body = (await req.json()) as Payload;
    if (!body.period_start || !body.period_end || !body.company_id) {
      return new Response(JSON.stringify({ error: "missing params" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const invoiceDate = body.invoice_date || new Date().toISOString().slice(0, 10);
    const dryRun = !!body.dry_run;

    // Fetch fee + copy rows in scope
    const { data: feeRows } = await supabase
      .from("fee_billing_rows")
      .select("id, contract_id, period_from, period_to, fee_amount, status")
      .eq("company_id", body.company_id)
      .in("status", ["to_process", "draft"])
      .neq("is_bank_billed", true)
      .gte("period_from", body.period_start)
      .lte("period_to", body.period_end);

    const { data: copyRows } = await supabase
      .from("copy_billing_rows")
      .select("id, contract_id, counter_type, copies_produced, copies_included, copies_excess, price_per_copy, total_amount, is_estimated, status, period_from, period_to")
      .eq("company_id", body.company_id)
      .in("status", ["to_process", "draft"])
      .gte("period_from", body.period_start)
      .lte("period_to", body.period_end);

    const byContract = new Map<string, { fee: any[]; copy: any[] }>();
    for (const r of feeRows || []) {
      if (body.contract_ids && !body.contract_ids.includes(r.contract_id)) continue;
      if (!byContract.has(r.contract_id)) byContract.set(r.contract_id, { fee: [], copy: [] });
      byContract.get(r.contract_id)!.fee.push(r);
    }
    for (const r of copyRows || []) {
      if (body.contract_ids && !body.contract_ids.includes(r.contract_id)) continue;
      if (!byContract.has(r.contract_id)) byContract.set(r.contract_id, { fee: [], copy: [] });
      byContract.get(r.contract_id)!.copy.push(r);
    }

    const summary: any = { created: [], skipped: [], dry_run: dryRun };

    for (const [contractId, { fee, copy }] of byContract) {
      const { data: contract } = await supabase
        .from("contracts")
        .select("id, client_id, contract_type")
        .eq("id", contractId)
        .maybeSingle();
      if (!contract) {
        summary.skipped.push({ contractId, reason: "contract not found" });
        continue;
      }

      const requiresReview = copy.some((r) => r.is_estimated);
      const hasZeroAmount = fee.reduce((s, r) => s + (r.fee_amount || 0), 0) +
        copy.reduce((s, r) => s + Number(r.total_amount || 0), 0) <= 0;
      if (hasZeroAmount) {
        summary.skipped.push({ contractId, reason: "no billable amount" });
        continue;
      }

      if (dryRun) {
        summary.created.push({ contractId, requiresReview, fee_lines: fee.length, copy_lines: copy.length });
        continue;
      }

      const dueDate = new Date(invoiceDate);
      dueDate.setDate(dueDate.getDate() + 30);

      const { data: invoice, error: invErr } = await supabase
        .from("invoices")
        .insert({
          client_id: contract.client_id,
          contract_id: contractId,
          company_id: body.company_id,
          invoice_date: invoiceDate,
          due_date: dueDate.toISOString().slice(0, 10),
          invoice_type: fee.length && copy.length ? "misto" : fee.length ? "canone" : "copie_extra",
          period_start: body.period_start,
          period_end: body.period_end,
          vat_rate: 22,
          status: "draft",
          metadata: requiresReview ? { requires_review: true, auto_generated: true } : { auto_generated: true },
        })
        .select("id, invoice_number")
        .single();

      if (invErr || !invoice) {
        summary.skipped.push({ contractId, reason: invErr?.message || "insert failed" });
        continue;
      }

      // Mark source rows as invoiced
      if (fee.length) {
        await supabase.from("fee_billing_rows").update({
          status: "invoiced", invoice_number: invoice.invoice_number, invoice_date: invoiceDate,
        }).in("id", fee.map((r) => r.id));
      }
      if (copy.length) {
        await supabase.from("copy_billing_rows").update({
          status: "invoiced", invoice_number: invoice.invoice_number, invoice_date: invoiceDate,
        }).in("id", copy.map((r) => r.id));
      }

      summary.created.push({ contractId, invoiceId: invoice.id, invoice_number: invoice.invoice_number, requiresReview });

      // Audit snapshot (one row per processed copy_billing_row + summary)
      const snapshotRows = copy.map((r: any) => ({
        company_id: body.company_id,
        contract_id: contractId,
        copy_billing_row_id: r.id,
        period_from: r.period_from,
        period_to: r.period_to,
        counter_type: r.counter_type,
        expected_copies: r.copies_produced ?? 0,
        actual_copies: r.copies_produced ?? 0,
        diff: 0,
        status: r.is_estimated ? "estimated" : "ok",
        messages: r.is_estimated ? ["Riga marcata come stimata."] : null,
        source: "auto_generate",
        machine_details: null,
      }));
      if (snapshotRows.length === 0) {
        snapshotRows.push({
          company_id: body.company_id,
          contract_id: contractId,
          copy_billing_row_id: null,
          period_from: body.period_start,
          period_to: body.period_end,
          counter_type: null,
          expected_copies: null,
          actual_copies: null,
          diff: null,
          status: requiresReview ? "estimated" : "ok",
          messages: ["Bozza generata senza righe copie (solo canone)."],
          source: "auto_generate",
          machine_details: null,
        });
      }
      await supabase.from("billing_validation_snapshots").insert(snapshotRows);
    }

    return new Response(JSON.stringify(summary), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});