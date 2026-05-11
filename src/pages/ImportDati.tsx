import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Loader2, Upload, CheckCircle } from "lucide-react";

interface ImportResults {
  clients: { inserted: number; errors: string[] };
  locations: { inserted: number; errors: string[] };
  machines: { inserted: number; errors: string[] };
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
  const parts = dateStr.split("/");
  if (parts.length === 3) {
    const [day, month, year] = parts;
    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  }
  return null;
}

export default function ImportDati() {
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<ImportResults | null>(null);
  const [progress, setProgress] = useState("");

  const companyIds = [
    "aaf43813-6d3c-471f-abe2-eeb95dd743aa", // CN SOLUTION
    "3141e394-f6dc-4f9d-90df-c17e1fe3b9dc", // ZINCONEOFFICE
  ];

  const importData = async () => {
    setLoading(true);
    setProgress("Caricamento file CSV...");
    
    const importResults: ImportResults = {
      clients: { inserted: 0, errors: [] },
      locations: { inserted: 0, errors: [] },
      machines: { inserted: 0, errors: [] },
    };

    try {
      // Fetch CSV files
      const [anagraficaRes, sediRes, mifRes] = await Promise.all([
        fetch("/data/ANAGRAFICA_CLIENTI.csv"),
        fetch("/data/SEDI_CLIENTI.csv"),
        fetch("/data/MIF.csv"),
      ]);

      const [anagraficaCsv, sediCsv, mifCsv] = await Promise.all([
        anagraficaRes.text(),
        sediRes.text(),
        mifRes.text(),
      ]);

      // Parse and import clients
      setProgress("Importazione clienti...");
      const anagraficaLines = anagraficaCsv.split("\n").filter((l) => l.trim());
      const clientCodeMap = new Map<string, string>();

      const clientsToInsert: any[] = [];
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
            decision_maker_name: cols[13]?.trim() || null,
            status: "attivo" as const,
          });
        }
      }

      // Insert in batches
      const batchSize = 50;
      for (let i = 0; i < clientsToInsert.length; i += batchSize) {
        setProgress(`Importazione clienti ${i + 1}/${clientsToInsert.length}...`);
        const batch = clientsToInsert.slice(i, i + batchSize);
        const { data, error } = await supabase
          .from("clients")
          .insert(batch)
          .select("id, legacy_code, company_id");

        if (error) {
          importResults.clients.errors.push(`Batch ${Math.floor(i / batchSize)}: ${error.message}`);
        } else if (data) {
          importResults.clients.inserted += data.length;
          data.forEach((c: any) => {
            clientCodeMap.set(`${c.company_id}_${c.legacy_code}`, c.id);
          });
        }
      }

      // Parse and import locations
      setProgress("Importazione sedi...");
      const sediLines = sediCsv.split("\n").filter((l) => l.trim());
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

      for (let i = 0; i < locationsToInsert.length; i += batchSize) {
        setProgress(`Importazione sedi ${i + 1}/${locationsToInsert.length}...`);
        const batch = locationsToInsert.slice(i, i + batchSize);
        const { error } = await supabase.from("client_locations").insert(batch);
        if (error) {
          importResults.locations.errors.push(`Batch ${Math.floor(i / batchSize)}: ${error.message}`);
        } else {
          importResults.locations.inserted += batch.length;
        }
      }

      // Parse and import machines
      setProgress("Importazione MIF...");
      const mifLines = mifCsv.split("\n").filter((l) => l.trim());

      // Get all clients for name matching
      const { data: allClients } = await supabase.from("clients").select("id, company_name, company_id");
      const clientNameMap = new Map<string, string>();
      if (allClients) {
        allClients.forEach((c: any) => {
          clientNameMap.set(`${c.company_id}_${c.company_name.trim().toUpperCase()}`, c.id);
        });
      }

      const machinesToInsert: any[] = [];
      for (let i = 2; i < mifLines.length; i++) {
        const cols = parseCSVLine(mifLines[i]);
        if (cols.length < 16 || !cols[1]?.trim()) continue;

        const clientName = cols[1]?.trim()?.toUpperCase();
        const model = cols[8]?.trim();
        const serialNumber = cols[9]?.trim();

        if (!model || !serialNumber) continue;

        // Mappatura verso enum DB: machine_type = mono | colore | mfp
        let machineType: "mono" | "colore" | "mfp" = "mono";
        const modelLower = model.toLowerCase();

        // Se sembra una multifunzione -> mfp
        if (modelLower.includes("mfc") || modelLower.includes("mfp") || modelLower.includes("multifun") || modelLower.includes("multifunzione")) {
          machineType = "mfp";
        }

        // Heuristica semplice per colore
        if (
          modelLower.includes("color") ||
          modelLower.includes("colour") ||
          modelLower.includes("c352") ||
          modelLower.includes("c454") ||
          modelLower.includes("c558")
        ) {
          machineType = "colore";
        }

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
            status: "attiva" as const,
            installation_date: parseDate(cols[6]?.trim()),
            installation_address: cols[13]?.trim() || null,
            installation_city: cols[14]?.trim() || null,
            installation_cap: cols[15]?.trim() || null,
            installation_province: cols[16]?.trim() || null,
            notes: cols[11]?.trim() || null,
          });
        }
      }

      for (let i = 0; i < machinesToInsert.length; i += batchSize) {
        setProgress(`Importazione MIF ${i + 1}/${machinesToInsert.length}...`);
        const batch = machinesToInsert.slice(i, i + batchSize);
        const { error } = await supabase.from("machines").insert(batch);
        if (error) {
          importResults.machines.errors.push(`Batch ${Math.floor(i / batchSize)}: ${error.message}`);
        } else {
          importResults.machines.inserted += batch.length;
        }
      }

      setResults(importResults);
      setProgress("Completato!");
      toast.success("Importazione completata!");
    } catch (error: any) {
      toast.error(`Errore: ${error.message}`);
      setProgress(`Errore: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mx-auto py-8 px-4">
      <Card className="max-w-2xl mx-auto">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="h-6 w-6" />
            Importazione Dati CSV
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="text-sm text-muted-foreground">
            <p>Questa pagina importerà i dati dai file CSV caricati:</p>
            <ul className="list-disc ml-6 mt-2">
              <li>ANAGRAFICA_CLIENTI.csv - Clienti</li>
              <li>SEDI_CLIENTI.csv - Sedi</li>
              <li>MIF.csv - Macchine</li>
            </ul>
            <p className="mt-2">I dati saranno importati per entrambe le aziende:</p>
            <ul className="list-disc ml-6 mt-2">
              <li>CN SOLUTION</li>
              <li>ZINCONEOFFICE</li>
            </ul>
          </div>

          {progress && (
            <div className="bg-muted p-4 rounded-lg">
              <p className="text-sm font-medium">{progress}</p>
            </div>
          )}

          {results && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-green-600">
                <CheckCircle className="h-5 w-5" />
                <span className="font-medium">Importazione completata</span>
              </div>
              
              <div className="grid gap-4">
                <div className="bg-muted p-4 rounded-lg">
                  <p className="font-medium">Clienti: {results.clients.inserted} inseriti</p>
                  {results.clients.errors.length > 0 && (
                    <p className="text-red-500 text-sm">{results.clients.errors.length} errori</p>
                  )}
                </div>
                
                <div className="bg-muted p-4 rounded-lg">
                  <p className="font-medium">Sedi: {results.locations.inserted} inserite</p>
                  {results.locations.errors.length > 0 && (
                    <p className="text-red-500 text-sm">{results.locations.errors.length} errori</p>
                  )}
                </div>
                
                <div className="bg-muted p-4 rounded-lg">
                  <p className="font-medium">MIF: {results.machines.inserted} inseriti</p>
                  {results.machines.errors.length > 0 && (
                    <p className="text-red-500 text-sm">{results.machines.errors.length} errori</p>
                  )}
                </div>
              </div>
            </div>
          )}

          <Button 
            onClick={importData} 
            disabled={loading}
            className="w-full"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Importazione in corso...
              </>
            ) : (
              <>
                <Upload className="mr-2 h-4 w-4" />
                Avvia Importazione
              </>
            )}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
