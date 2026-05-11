import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { delivery_id } = await req.json();
    if (!delivery_id) {
      return new Response(JSON.stringify({ error: "delivery_id required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: delivery } = await supabase
      .from("agent_supply_deliveries")
      .select("id, serial_number, created_at, ddt_number")
      .eq("id", delivery_id)
      .maybeSingle();

    if (!delivery) {
      return new Response(JSON.stringify({ error: "Delivery not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (delivery.ddt_number) {
      return new Response(JSON.stringify({ ok: true, message: "DDT already linked" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!delivery.serial_number) {
      return new Response(JSON.stringify({ error: "No serial to match" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Search testmag for DDT (tipodoc='D') in ±15 days range
    const fromDate = new Date(new Date(delivery.created_at).getTime() - 15 * 86400000).toISOString().slice(0, 10);
    const toDate = new Date(new Date(delivery.created_at).getTime() + 15 * 86400000).toISOString().slice(0, 10);

    // testmag table may not exist in all environments; best-effort
    const { data: ddts } = await supabase
      .from("testmag" as any)
      .select("numdoc, datadoc")
      .eq("tipodoc", "D")
      .gte("datadoc", fromDate)
      .lte("datadoc", toDate)
      .limit(50);

    // Filter by serial in movmag
    let matched: any = null;
    for (const d of (ddts as any[]) || []) {
      const { data: rows } = await supabase
        .from("movmag" as any)
        .select("matricola")
        .eq("numdoc", d.numdoc)
        .ilike("matricola", `%${delivery.serial_number}%`)
        .limit(1);
      if (rows && rows.length > 0) {
        matched = d;
        break;
      }
    }

    if (matched) {
      await supabase
        .from("agent_supply_deliveries")
        .update({
          ddt_number: String(matched.numdoc),
          ddt_date: matched.datadoc,
        } as any)
        .eq("id", delivery_id);

      return new Response(JSON.stringify({ ok: true, ddt: matched.numdoc, date: matched.datadoc }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ ok: false, message: "No matching DDT found" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("link-ddt-to-delivery error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
