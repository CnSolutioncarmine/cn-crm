import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const MPS_BASE_URL = "https://api.mpsmonitor.com/api3";

interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

async function getAccessToken(): Promise<string> {
  const clientId = Deno.env.get("MPS_MONITOR_CLIENT_ID");
  const clientSecret = Deno.env.get("MPS_MONITOR_CLIENT_SECRET");
  const username = Deno.env.get("MPS_MONITOR_USERNAME");
  const password = Deno.env.get("MPS_MONITOR_PASSWORD");

  if (!clientId || !clientSecret || !username || !password) {
    throw new Error("Missing MPS Monitor credentials");
  }

  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: "password",
    username: username,
    password: password,
    scope: "account",
  });

  const response = await fetch(`${MPS_BASE_URL}/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  if (!response.ok) {
    const raw = await response.text();
    throw new Error(`Token error: ${response.status} - ${raw.slice(0, 200)}`);
  }

  const data: TokenResponse = await response.json();
  return data.access_token;
}

async function mpsPostAllPages(endpoint: string, accessToken: string, baseParams: Record<string, string>) {
  const allResults: unknown[] = [];
  let pageNumber = 1;
  const pageSize = 500;
  
  while (true) {
    const params = {
      ...baseParams,
      PageNumber: String(pageNumber),
      PageRows: String(pageSize),
    };
    
    const body = new URLSearchParams(params).toString();
    const response = await fetch(`${MPS_BASE_URL}/${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "Authorization": `Bearer ${accessToken}`,
      },
      body,
    });

    if (!response.ok) {
      const raw = await response.text();
      throw new Error(`API error: ${response.status} - ${raw.slice(0, 300)}`);
    }

    const data = await response.json();
    
    if (data?.Result && Array.isArray(data.Result)) {
      allResults.push(...data.Result);
      if (data.Result.length < pageSize) break;
      pageNumber++;
    } else {
      break;
    }
    
    if (pageNumber > 50) break;
  }
  
  return allResults;
}

interface MPSDevice {
  Id?: string;
  SerialNumber?: string;
  CounterMono?: number;
  CounterColor?: number;
  LastUpdate?: string;
}

interface Machine {
  id: string;
  mps_device_id: string;
  current_counter_bw: number;
  current_counter_color: number;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { action } = await req.json();
    console.log("MPS Sync action:", action);
    
    if (action !== "syncAll") {
      throw new Error("Invalid action");
    }

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get MPS token
    const accessToken = await getAccessToken();
    const dealerId = Deno.env.get("MPS_MONITOR_DEALER_ID") || "";

    // Fetch all MPS devices
    const mpsDevices = await mpsPostAllPages("Device/List", accessToken, {
      FilterDealerId: dealerId,
      Status: "IsInsideProject",
    }) as MPSDevice[];
    
    console.log(`Found ${mpsDevices.length} MPS devices`);

    // Get all machines with mps_device_id
    const { data: machines, error: machinesError } = await supabase
      .from("machines")
      .select("id, mps_device_id, current_counter_bw, current_counter_color")
      .not("mps_device_id", "is", null);

    if (machinesError) throw machinesError;
    
    console.log(`Found ${machines?.length || 0} linked machines`);

    let synced = 0;
    let skipped = 0;
    const errors: string[] = [];

    // Process each linked machine
    for (const machine of (machines || []) as Machine[]) {
      try {
        const mpsDevice = mpsDevices.find((d) => d.Id === machine.mps_device_id);
        
        if (!mpsDevice) {
          console.log(`MPS device not found for machine ${machine.id}`);
          skipped++;
          continue;
        }

        const newCounterBw = mpsDevice.CounterMono || 0;
        const newCounterColor = mpsDevice.CounterColor || 0;

        // Skip if counters haven't changed or are lower
        if (newCounterBw <= machine.current_counter_bw && 
            newCounterColor <= machine.current_counter_color) {
          skipped++;
          continue;
        }

        // Get current timestamp for the reading
        const now = new Date();
        const readingAt = now.toISOString();
        const readingDate = readingAt.split("T")[0];
        
        const { data: prevReadings } = await supabase
          .from("meter_readings")
          .select("counter_bw, counter_color")
          .eq("machine_id", machine.id)
          .lt("reading_at", readingAt) // Only readings chronologically before now
          .order("reading_at", { ascending: false, nullsFirst: false })
          .limit(1);

        const prevReading = prevReadings?.[0];
        const delta_bw = prevReading 
          ? newCounterBw - prevReading.counter_bw 
          : newCounterBw;
        const delta_color = prevReading 
          ? newCounterColor - (prevReading.counter_color || 0)
          : newCounterColor;

        // Get contract for linking - NO excess calculation at reading level
        // Excess is calculated only at billing period level
        const { data: contractMachine } = await supabase
          .from("contract_machines")
          .select(`
            contract_id, 
            contracts!inner(status, start_date, end_date)
          `)
          .eq("machine_id", machine.id)
          .is("end_date", null)
          .eq("contracts.status", "attivo")
          .lte("contracts.start_date", readingDate)
          .or(`end_date.is.null,end_date.gte.${readingDate}`, { referencedTable: "contracts" })
          .maybeSingle();

        // Excess fields are always 0 at reading level
        // Actual excess is calculated at period close in copy_billing_periods
        const contractId: string | null = contractMachine?.contract_id || null;

        // Insert the reading - excess fields always 0 (calculated at period level)
        const { error: insertError } = await supabase
          .from("meter_readings")
          .insert({
            machine_id: machine.id,
            contract_id: contractId,
            reading_at: readingAt,
            reading_date: readingDate,
            counter_bw: newCounterBw,
            counter_color: newCounterColor,
            delta_bw,
            delta_color,
            excess_bw: 0,
            excess_color: 0,
            excess_cost: 0,
            source: "mps_monitor",
            notes: `Sincronizzazione automatica MPS Monitor`,
          });

        if (insertError) {
          errors.push(`Machine ${machine.id}: ${insertError.message}`);
          continue;
        }

        // Update machine counters
        await supabase
          .from("machines")
          .update({
            current_counter_bw: newCounterBw,
            current_counter_color: newCounterColor,
            last_reading_date: readingDate,
            mps_last_sync: readingAt,
          })
          .eq("id", machine.id);

        synced++;
        console.log(`Synced machine ${machine.id}: BW=${newCounterBw}, Color=${newCounterColor}`);
      } catch (err) {
        errors.push(`Machine ${machine.id}: ${err instanceof Error ? err.message : "Unknown error"}`);
      }
    }

    const result = {
      success: true,
      synced,
      skipped,
      errors: errors.length > 0 ? errors : undefined,
      timestamp: new Date().toISOString(),
    };

    console.log("Sync completed:", result);

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("MPS Sync error:", error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : "Unknown error" 
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
