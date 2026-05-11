import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface ScoreFactor {
  name: string;
  weight: number;
  score: number; // 0-100 (100 = best)
  detail: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { mps_device_id } = await req.json();
    if (!mps_device_id) {
      return new Response(JSON.stringify({ error: "mps_device_id required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: device } = await supabase
      .from("mps_device_cache")
      .select("*")
      .eq("mps_device_id", mps_device_id)
      .maybeSingle();

    if (!device) {
      return new Response(JSON.stringify({ error: "device not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const factors: ScoreFactor[] = [];

    // 1. Toner average (30%)
    const toners = [device.toner_black, device.toner_cyan, device.toner_magenta, device.toner_yellow]
      .filter((v: any) => v != null) as number[];
    if (toners.length > 0) {
      const avg = toners.reduce((a, b) => a + b, 0) / toners.length;
      const tonerScore = Math.min(100, Math.max(0, avg * 1.2)); // 80% = full score
      factors.push({
        name: "Livello toner",
        weight: 30,
        score: tonerScore,
        detail: `Media ${avg.toFixed(0)}%`,
      });
    } else {
      factors.push({ name: "Livello toner", weight: 30, score: 70, detail: "n/d" });
    }

    // 2. Errors last 30 days (20%)
    const since30 = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const { count: errorCount } = await supabase
      .from("agent_alerts")
      .select("id", { count: "exact", head: true })
      .eq("mps_device_id", mps_device_id)
      .gte("created_at", since30)
      .in("severity", ["critical", "warning"]);

    const errors = errorCount || 0;
    const errorScore = Math.max(0, 100 - errors * 8);
    factors.push({
      name: "Errori 30gg",
      weight: 20,
      score: errorScore,
      detail: `${errors} alert`,
    });

    // 3. Downtime / offline status (20%)
    const isOffline = device.is_offline;
    const lastUpdate = device.last_update ? new Date(device.last_update).getTime() : 0;
    const minutesSince = lastUpdate ? (Date.now() - lastUpdate) / 60000 : 9999;
    let uptimeScore = 100;
    if (isOffline) uptimeScore = 0;
    else if (minutesSince > 60) uptimeScore = 30;
    else if (minutesSince > 30) uptimeScore = 70;
    factors.push({
      name: "Disponibilità",
      weight: 20,
      score: uptimeScore,
      detail: isOffline ? "Offline" : `Sync ${Math.round(minutesSince)} min fa`,
    });

    // 4. Component age (15%) — fuser/transfer/maintenance kit
    const components = [device.fuser_unit, device.transfer_belt, device.maintenance_kit_black]
      .filter((v: any) => v != null) as number[];
    let componentScore = 80;
    let componentDetail = "n/d";
    if (components.length > 0) {
      const minComp = Math.min(...components);
      componentScore = Math.min(100, minComp * 1.2);
      componentDetail = `Min ${minComp}%`;
    }
    factors.push({
      name: "Età componenti",
      weight: 15,
      score: componentScore,
      detail: componentDetail,
    });

    // 5. Volume vs contract (15%) — placeholder: based on monthly volume presence
    const expectedMonthly = (device.monthly_mono_volume || 0) + (device.monthly_color_volume || 0);
    let volumeScore = 80;
    let volumeDetail = "Nella media";
    if (expectedMonthly > 0) {
      const since60 = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString();
      const { data: oldReadings } = await supabase
        .from("agent_readings_history")
        .select("counter_mono, counter_color, reading_at")
        .eq("mps_device_id", mps_device_id)
        .gte("reading_at", since60)
        .order("reading_at", { ascending: true })
        .limit(2);

      if (oldReadings && oldReadings.length === 2) {
        const totalDelta =
          ((oldReadings[1].counter_mono || 0) - (oldReadings[0].counter_mono || 0)) +
          ((oldReadings[1].counter_color || 0) - (oldReadings[0].counter_color || 0));
        const days =
          (new Date(oldReadings[1].reading_at).getTime() -
            new Date(oldReadings[0].reading_at).getTime()) /
          (1000 * 60 * 60 * 24);
        const monthlyActual = days > 0 ? (totalDelta / days) * 30 : 0;
        const ratio = monthlyActual / expectedMonthly;
        if (ratio > 1.5) {
          volumeScore = 50;
          volumeDetail = `+${Math.round((ratio - 1) * 100)}% sopra contratto`;
        } else if (ratio < 0.5) {
          volumeScore = 60;
          volumeDetail = `-${Math.round((1 - ratio) * 100)}% sotto contratto`;
        } else {
          volumeScore = 95;
          volumeDetail = `Allineato (${Math.round(ratio * 100)}%)`;
        }
      }
    }
    factors.push({
      name: "Volume vs contratto",
      weight: 15,
      score: volumeScore,
      detail: volumeDetail,
    });

    // Weighted score
    const totalWeight = factors.reduce((a, f) => a + f.weight, 0);
    const score = Math.round(
      factors.reduce((a, f) => a + (f.score * f.weight) / totalWeight, 0)
    );

    const status =
      score >= 80 ? "excellent" : score >= 60 ? "good" : score >= 40 ? "warning" : "critical";

    return new Response(
      JSON.stringify({ score, status, factors, computed_at: new Date().toISOString() }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e) {
    console.error("mps-health-score error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
