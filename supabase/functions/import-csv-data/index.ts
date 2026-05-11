import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface ClientData {
  legacy_code: string;
  company_name: string;
  city: string;
  postal_code: string;
  province: string;
  address: string;
  phone: string;
  vat_number: string;
  fiscal_code: string;
  pec: string;
}

interface LocationData {
  location_code: string;
  client_legacy_code: string;
  location_name: string;
  location_type: string;
  is_primary: boolean;
  city: string;
  postal_code: string;
  province: string;
  address: string;
  phone: string;
  phone2: string;
}

interface MachineData {
  client_name: string;
  model: string;
  serial_number: string;
  address: string;
  city: string;
  postal_code: string;
  province: string;
  installation_date: string;
}

function parseCSVLine(line: string, separator = ";"): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === separator && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

function parseDate(dateStr: string): string | null {
  if (!dateStr) return null;
  // Format: DD/MM/YYYY
  const parts = dateStr.split("/");
  if (parts.length === 3) {
    const [day, month, year] = parts;
    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  }
  return null;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { anagraficaCsv, sediCsv, mifCsv, companyIds } = await req.json();

    const results = {
      clients: { inserted: 0, errors: [] as string[] },
      locations: { inserted: 0, errors: [] as string[] },
      machines: { inserted: 0, errors: [] as string[] },
    };

    // Parse ANAGRAFICA_CLIENTI
    const anagraficaLines = anagraficaCsv.split("\n").filter((l: string) => l.trim());
    const clientsToInsert: any[] = [];
    const clientCodeMap = new Map<string, string>(); // legacy_code -> id

    for (let i = 2; i < anagraficaLines.length; i++) {
      const cols = parseCSVLine(anagraficaLines[i]);
      if (cols.length < 13 || !cols[2]?.trim()) continue;

      const legacyCode = cols[0]?.trim();
      const companyName = cols[2]?.trim();
      
      if (!companyName) continue;

      for (const companyId of companyIds) {
        clientsToInsert.push({
          company_id: companyId,
          legacy_code: legacyCode,
          company_name: companyName,
          legal_address: cols[10]?.trim() || null,
          vat_number: cols[11]?.trim() || null,
          fiscal_code: cols[12]?.trim() || null,
          pec: cols[18]?.trim() || null,
          sector: cols[19]?.trim() || null,
          decision_maker_name: cols[13]?.trim() || null,
          status: "attivo",
        });
      }
    }

    // Insert clients in batches
    const batchSize = 100;
    for (let i = 0; i < clientsToInsert.length; i += batchSize) {
      const batch = clientsToInsert.slice(i, i + batchSize);
      const { data, error } = await supabase
        .from("clients")
        .insert(batch)
        .select("id, legacy_code, company_id");

      if (error) {
        results.clients.errors.push(`Batch ${i / batchSize}: ${error.message}`);
      } else if (data) {
        results.clients.inserted += data.length;
        data.forEach((c: any) => {
          clientCodeMap.set(`${c.company_id}_${c.legacy_code}`, c.id);
        });
      }
    }

    // Parse SEDI_CLIENTI
    const sediLines = sediCsv.split("\n").filter((l: string) => l.trim());
    const locationsToInsert: any[] = [];

    for (let i = 1; i < sediLines.length; i++) {
      const cols = parseCSVLine(sediLines[i]);
      if (cols.length < 12 || !cols[2]?.trim()) continue;

      const clientLegacyCode = cols[2]?.trim();
      
      for (const companyId of companyIds) {
        const clientId = clientCodeMap.get(`${companyId}_${clientLegacyCode}`);
        if (!clientId) continue;

        locationsToInsert.push({
          client_id: clientId,
          location_code: cols[0]?.trim(),
          location_name: cols[4]?.trim() || null,
          location_type: cols[6]?.trim() || null,
          is_primary: cols[7]?.trim()?.toLowerCase() === "si",
          city: cols[8]?.trim() || null,
          postal_code: cols[9]?.trim() || null,
          province: cols[10]?.trim() || null,
          address: cols[11]?.trim() || null,
          phone: cols[12]?.trim() || null,
          phone2: cols[13]?.trim() || null,
        });
      }
    }

    // Insert locations in batches
    for (let i = 0; i < locationsToInsert.length; i += batchSize) {
      const batch = locationsToInsert.slice(i, i + batchSize);
      const { data, error } = await supabase.from("client_locations").insert(batch);

      if (error) {
        results.locations.errors.push(`Batch ${i / batchSize}: ${error.message}`);
      } else {
        results.locations.inserted += batch.length;
      }
    }

    // Parse MIF (machines)
    const mifLines = mifCsv.split("\n").filter((l: string) => l.trim());
    const machinesToInsert: any[] = [];

    // Create a map for client name to id
    const { data: allClients } = await supabase.from("clients").select("id, company_name, company_id");
    const clientNameMap = new Map<string, string>();
    if (allClients) {
      allClients.forEach((c: any) => {
        clientNameMap.set(`${c.company_id}_${c.company_name.trim().toUpperCase()}`, c.id);
      });
    }

    for (let i = 2; i < mifLines.length; i++) {
      const cols = parseCSVLine(mifLines[i]);
      if (cols.length < 16 || !cols[1]?.trim()) continue;

      const clientName = cols[1]?.trim()?.toUpperCase();
      const model = cols[8]?.trim();
      const serialNumber = cols[9]?.trim();

      if (!model || !serialNumber) continue;

      // Determine machine type based on model
      let machineType = "printer";
      const modelLower = model.toLowerCase();
      if (modelLower.includes("multifunzione") || modelLower.includes("mf")) {
        machineType = "multifunction";
      } else if (modelLower.includes("scanner")) {
        machineType = "scanner";
      } else if (modelLower.includes("plotter")) {
        machineType = "plotter";
      } else if (modelLower.includes("fax")) {
        machineType = "fax";
      } else if (modelLower.includes("pc") || modelLower.includes("i3") || modelLower.includes("i5") || modelLower.includes("i7")) {
        machineType = "other";
      }

      // Parse brand from model
      let brand = "Altro";
      if (modelLower.includes("kyocera")) brand = "Kyocera";
      else if (modelLower.includes("canon")) brand = "Canon";
      else if (modelLower.includes("hp") || modelLower.includes("hewlett")) brand = "HP";
      else if (modelLower.includes("epson")) brand = "Epson";
      else if (modelLower.includes("brother")) brand = "Brother";
      else if (modelLower.includes("ricoh")) brand = "Ricoh";
      else if (modelLower.includes("xerox")) brand = "Xerox";
      else if (modelLower.includes("samsung")) brand = "Samsung";
      else if (modelLower.includes("yashi")) brand = "Yashi";

      for (const companyId of companyIds) {
        const clientId = clientNameMap.get(`${companyId}_${clientName}`);
        if (!clientId) continue;

        machinesToInsert.push({
          company_id: companyId,
          client_id: clientId,
          brand,
          model,
          serial_number: serialNumber,
          machine_type: machineType,
          status: "active",
          installation_date: parseDate(cols[6]?.trim()),
          installation_address: cols[13]?.trim() || null,
          installation_city: cols[14]?.trim() || null,
          installation_cap: cols[15]?.trim() || null,
          installation_province: cols[16]?.trim() || null,
          notes: cols[11]?.trim() || null,
        });
      }
    }

    // Insert machines in batches
    for (let i = 0; i < machinesToInsert.length; i += batchSize) {
      const batch = machinesToInsert.slice(i, i + batchSize);
      const { error } = await supabase.from("machines").insert(batch);

      if (error) {
        results.machines.errors.push(`Batch ${i / batchSize}: ${error.message}`);
      } else {
        results.machines.inserted += batch.length;
      }
    }

    return new Response(JSON.stringify(results), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    console.error("Error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
