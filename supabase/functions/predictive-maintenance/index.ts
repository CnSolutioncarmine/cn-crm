import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface PredictionResult {
  machineId: string;
  machineName: string;
  serialNumber: string;
  clientName: string;
  riskScore: number; // 0-100
  riskLevel: "low" | "medium" | "high" | "critical";
  predictedIssues: string[];
  recommendedAction: string;
  estimatedDaysToIssue: number | null;
  factors: {
    name: string;
    weight: number;
    value: string;
  }[];
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { companyId, clientId, createAlerts = false } = await req.json();

    // Build query for machines
    let machinesQuery = supabase
      .from("machines")
      .select(`
        id, brand, model, serial_number, status, installation_date,
        client:clients(id, company_name, company_id)
      `)
      .eq("status", "installed");

    if (clientId) {
      machinesQuery = machinesQuery.eq("client_id", clientId);
    } else if (companyId) {
      machinesQuery = machinesQuery.eq("clients.company_id", companyId);
    }

    const { data: machines, error: machinesError } = await machinesQuery;

    if (machinesError) {
      throw machinesError;
    }

    const predictions: PredictionResult[] = [];
    const now = Date.now();
    const thirtyDaysAgo = new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString();
    const ninetyDaysAgo = new Date(now - 90 * 24 * 60 * 60 * 1000).toISOString();

    for (const machine of machines || []) {
      const factors: PredictionResult["factors"] = [];
      let riskScore = 0;
      const predictedIssues: string[] = [];

      // Factor 1: MPS Toner levels
      const { data: mpsReading } = await supabase
        .from("mps_readings")
        .select("toner_black, toner_cyan, toner_magenta, toner_yellow, read_at")
        .eq("machine_id", machine.id)
        .order("read_at", { ascending: false })
        .limit(1)
        .single();

      if (mpsReading) {
        const tonerLevels = [
          mpsReading.toner_black,
          mpsReading.toner_cyan,
          mpsReading.toner_magenta,
          mpsReading.toner_yellow,
        ].filter(Boolean);

        const minToner = Math.min(...tonerLevels.map(t => t || 100));
        const avgToner = tonerLevels.reduce((a, b) => a + (b || 100), 0) / tonerLevels.length;

        if (minToner < 10) {
          riskScore += 25;
          predictedIssues.push("Toner critico (< 10%)");
          factors.push({ name: "Toner critico", weight: 25, value: `${minToner}%` });
        } else if (minToner < 20) {
          riskScore += 15;
          predictedIssues.push("Toner basso (< 20%)");
          factors.push({ name: "Toner basso", weight: 15, value: `${minToner}%` });
        }
      }

      // Factor 2: Ticket frequency (last 30 days)
      const { count: recentTickets } = await supabase
        .from("tickets")
        .select("id", { count: "exact" })
        .eq("machine_id", machine.id)
        .gte("created_at", thirtyDaysAgo);

      if ((recentTickets || 0) >= 3) {
        riskScore += 30;
        predictedIssues.push("Alta frequenza ticket recenti");
        factors.push({ name: "Ticket ultimi 30gg", weight: 30, value: `${recentTickets}` });
      } else if ((recentTickets || 0) >= 2) {
        riskScore += 15;
        factors.push({ name: "Ticket ultimi 30gg", weight: 15, value: `${recentTickets}` });
      }

      // Factor 3: Machine age
      if (machine.installation_date) {
        const installDate = new Date(machine.installation_date);
        const ageMonths = Math.floor((now - installDate.getTime()) / (1000 * 60 * 60 * 24 * 30));
        
        if (ageMonths > 60) { // > 5 years
          riskScore += 20;
          predictedIssues.push("Macchina datata (> 5 anni)");
          factors.push({ name: "Età macchina", weight: 20, value: `${ageMonths} mesi` });
        } else if (ageMonths > 36) { // > 3 years
          riskScore += 10;
          factors.push({ name: "Età macchina", weight: 10, value: `${ageMonths} mesi` });
        }
      }

      // Factor 4: Historical ticket patterns
      const { data: historicalTickets } = await supabase
        .from("tickets")
        .select("ticket_type, priority")
        .eq("machine_id", machine.id)
        .gte("created_at", ninetyDaysAgo);

      if (historicalTickets) {
        const highPriorityCount = historicalTickets.filter(t => 
          t.priority === "alta" || t.priority === "fermo_macchina"
        ).length;

        if (highPriorityCount >= 2) {
          riskScore += 20;
          predictedIssues.push("Pattern ticket critici");
          factors.push({ name: "Ticket critici 90gg", weight: 20, value: `${highPriorityCount}` });
        }

        // Check for repeated issue types
        const typeCount: Record<string, number> = {};
        historicalTickets.forEach(t => {
          typeCount[t.ticket_type] = (typeCount[t.ticket_type] || 0) + 1;
        });

        const repeatedTypes = Object.entries(typeCount)
          .filter(([_, count]) => count >= 2)
          .map(([type]) => type);

        if (repeatedTypes.length > 0) {
          riskScore += 10;
          predictedIssues.push(`Problemi ricorrenti: ${repeatedTypes.join(", ")}`);
          factors.push({ name: "Problemi ricorrenti", weight: 10, value: repeatedTypes.join(", ") });
        }
      }

      // Factor 5: Counter growth rate (heavy usage)
      const { data: counterReadings } = await supabase
        .from("meter_readings")
        .select("counter_bw, counter_color, reading_date")
        .eq("machine_id", machine.id)
        .order("reading_date", { ascending: false })
        .limit(2);

      if (counterReadings && counterReadings.length === 2) {
        const [latest, previous] = counterReadings;
        const daysDiff = Math.max(1, 
          (new Date(latest.reading_date).getTime() - new Date(previous.reading_date).getTime()) 
          / (1000 * 60 * 60 * 24)
        );
        
        const totalGrowth = 
          ((latest.counter_bw || 0) - (previous.counter_bw || 0)) +
          ((latest.counter_color || 0) - (previous.counter_color || 0));
        
        const dailyUsage = totalGrowth / daysDiff;

        if (dailyUsage > 500) { // Heavy usage
          riskScore += 15;
          predictedIssues.push("Utilizzo intensivo");
          factors.push({ name: "Uso giornaliero", weight: 15, value: `${Math.round(dailyUsage)} copie/giorno` });
        }
      }

      // Cap risk score at 100
      riskScore = Math.min(100, riskScore);

      // Determine risk level
      let riskLevel: PredictionResult["riskLevel"];
      if (riskScore >= 70) riskLevel = "critical";
      else if (riskScore >= 50) riskLevel = "high";
      else if (riskScore >= 30) riskLevel = "medium";
      else riskLevel = "low";

      // Estimate days to potential issue
      let estimatedDaysToIssue: number | null = null;
      if (riskScore >= 70) estimatedDaysToIssue = 7;
      else if (riskScore >= 50) estimatedDaysToIssue = 14;
      else if (riskScore >= 30) estimatedDaysToIssue = 30;

      // Generate recommendation
      let recommendedAction = "Monitoraggio standard";
      if (riskScore >= 70) {
        recommendedAction = "Intervento preventivo immediato consigliato";
      } else if (riskScore >= 50) {
        recommendedAction = "Pianificare manutenzione preventiva entro 2 settimane";
      } else if (riskScore >= 30) {
        recommendedAction = "Verificare stato macchina al prossimo intervento";
      }

      predictions.push({
        machineId: machine.id,
        machineName: `${machine.brand} ${machine.model}`,
        serialNumber: machine.serial_number,
        clientName: (machine.client as any)?.company_name || "Unknown",
        riskScore,
        riskLevel,
        predictedIssues,
        recommendedAction,
        estimatedDaysToIssue,
        factors,
      });
    }

    // Sort by risk score descending
    predictions.sort((a, b) => b.riskScore - a.riskScore);

    // Create alerts for high-risk machines if requested
    if (createAlerts) {
      const highRiskMachines = predictions.filter(p => p.riskLevel === "critical" || p.riskLevel === "high");
      
      for (const prediction of highRiskMachines) {
        // Check if alert already exists (within last 7 days)
        const weekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString();
        
        const { data: existingAlerts } = await supabase
          .from("mps_alerts")
          .select("id")
          .eq("machine_id", prediction.machineId)
          .eq("alert_type", "predictive_maintenance")
          .gte("created_at", weekAgo)
          .limit(1);

        if (!existingAlerts?.length) {
          await supabase.from("mps_alerts").insert({
            machine_id: prediction.machineId,
            alert_type: "predictive_maintenance",
            alert_level: prediction.riskLevel === "critical" ? "critical" : "warning",
            message: `Manutenzione predittiva: ${prediction.predictedIssues.join(", ")}`,
            status: "open",
            metadata: {
              riskScore: prediction.riskScore,
              factors: prediction.factors,
              recommendedAction: prediction.recommendedAction,
            },
          });
        }
      }
    }

    // Summary stats
    const summary = {
      totalMachines: predictions.length,
      criticalCount: predictions.filter(p => p.riskLevel === "critical").length,
      highCount: predictions.filter(p => p.riskLevel === "high").length,
      mediumCount: predictions.filter(p => p.riskLevel === "medium").length,
      lowCount: predictions.filter(p => p.riskLevel === "low").length,
      avgRiskScore: predictions.length > 0 
        ? Math.round(predictions.reduce((sum, p) => sum + p.riskScore, 0) / predictions.length)
        : 0,
    };

    return new Response(
      JSON.stringify({ predictions, summary }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in predictive maintenance:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
