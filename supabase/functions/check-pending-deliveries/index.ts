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

    const now = new Date();
    const ranges = [
      { days: 30, label: "30 giorni" },
      { days: 60, label: "60 giorni" },
      { days: 90, label: "90 giorni" },
    ];

    const results: any[] = [];

    for (const r of ranges) {
      const cutoff = new Date(now.getTime() - r.days * 24 * 60 * 60 * 1000).toISOString();
      const { data: pending } = await supabase
        .from("agent_supply_deliveries")
        .select("id, client_name, supply_name, supply_type, serial_number, created_at, created_by, company_id")
        .eq("status", "pending")
        .lte("created_at", cutoff);

      if (!pending || pending.length === 0) continue;

      // Group by created_by per single email
      const byOperator: Record<string, any[]> = {};
      for (const p of pending) {
        const key = p.created_by || "unassigned";
        (byOperator[key] = byOperator[key] || []).push(p);
      }

      for (const [operatorId, items] of Object.entries(byOperator)) {
        // Get operator email from employees
        let email: string | null = null;
        if (operatorId !== "unassigned") {
          const { data: emp } = await supabase
            .from("employees")
            .select("work_email, personal_email")
            .eq("user_id", operatorId)
            .maybeSingle();
          email = emp?.work_email || emp?.personal_email || null;
        }

        // Create notification record (best-effort)
        try {
          await supabase.from("notifications").insert({
            user_id: operatorId !== "unassigned" ? operatorId : null,
            title: `⚠️ ${items.length} consegne in sospeso da ${r.label}+`,
            message: `Verifica: ${items.slice(0, 3).map((i) => i.client_name || i.serial_number).join(", ")}${items.length > 3 ? "..." : ""}`,
            type: "warning",
          } as any);
        } catch (e) {
          console.warn("notifications insert skipped:", e);
        }

        results.push({ operatorId, email, count: items.length, range: r.label });
      }
    }

    return new Response(JSON.stringify({ ok: true, results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("check-pending-deliveries error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
