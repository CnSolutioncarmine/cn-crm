import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface Body {
  ticket_id: string;
  mode: "invoice_draft" | "carnet_usage" | "skip";
  hours?: number;
  hourly_rate?: number;
  notes?: string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const auth = req.headers.get("Authorization") ?? "";
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: auth } } },
    );
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: userData } = await supabase.auth.getUser();
    const user = userData?.user;
    if (!user) {
      return new Response(JSON.stringify({ error: "unauthenticated" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = (await req.json()) as Body;
    if (!body?.ticket_id || !body?.mode) {
      return new Response(JSON.stringify({ error: "missing fields" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: ticket, error: tErr } = await admin
      .from("tickets")
      .select("id, ticket_number, client_id, contract_id, machine_id, company_id, billable, billing_status, carnet_transaction_id")
      .eq("id", body.ticket_id)
      .single();
    if (tErr || !ticket) throw new Error(tErr?.message ?? "ticket not found");

    if (body.mode === "skip") {
      return new Response(JSON.stringify({ ok: true, action: "skipped" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (body.mode === "carnet_usage") {
      const hours = Math.max(0.25, Number(body.hours ?? 0));
      if (!ticket.contract_id) throw new Error("ticket without contract for carnet usage");
      if (ticket.carnet_transaction_id) {
        return new Response(
          JSON.stringify({ ok: true, action: "carnet_already_used" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      const { data: tx, error: cErr } = await admin
        .from("carnet_transactions")
        .insert({
          contract_id: ticket.contract_id,
          ticket_id: ticket.id,
          company_id: ticket.company_id,
          transaction_type: "usage",
          hours: -Math.abs(hours),
          description: body.notes ?? `Scarico carnet ticket ${ticket.ticket_number}`,
          created_by: user.id,
        })
        .select("id")
        .single();
      if (cErr) throw cErr;

      await admin
        .from("tickets")
        .update({
          carnet_transaction_id: tx.id,
          carnet_hours_used: hours,
          billing_status: "billed",
        })
        .eq("id", ticket.id);

      return new Response(
        JSON.stringify({ ok: true, action: "carnet_usage", transaction_id: tx.id, hours }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // invoice_draft
    const hours = Math.max(0.25, Number(body.hours ?? 1));
    const rate = Math.max(0, Number(body.hourly_rate ?? 0));
    const subtotal = +(hours * rate).toFixed(2);
    const vat = +((subtotal * 22) / 100).toFixed(2);
    const total = +(subtotal + vat).toFixed(2);

    const { data: inv, error: iErr } = await admin
      .from("invoices")
      .insert({
        company_id: ticket.company_id,
        client_id: ticket.client_id,
        contract_id: ticket.contract_id,
        invoice_type: "intervento",
        status: "bozza",
        subtotal,
        vat_rate: 22,
        vat_amount: vat,
        total_amount: total,
        internal_notes: `Bozza generata da chiusura intervento ticket ${ticket.ticket_number}`,
        invoice_number: `BOZZA-${ticket.ticket_number ?? ticket.id.slice(0, 8)}`,
      })
      .select("id, invoice_number")
      .single();
    if (iErr) throw iErr;

    await admin.from("invoice_lines").insert({
      invoice_id: inv.id,
      contract_id: ticket.contract_id,
      machine_id: ticket.machine_id,
      ticket_id: ticket.id,
      line_type: "intervento",
      description: body.notes ?? `Intervento tecnico ticket ${ticket.ticket_number}`,
      quantity: hours,
      unit_price: rate,
      line_total: subtotal,
      position: 0,
    });

    await admin
      .from("tickets")
      .update({ billing_status: "ready" })
      .eq("id", ticket.id);

    return new Response(
      JSON.stringify({
        ok: true,
        action: "invoice_draft",
        invoice_id: inv.id,
        invoice_number: inv.invoice_number,
        total,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("[field-finalize] error", e);
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});