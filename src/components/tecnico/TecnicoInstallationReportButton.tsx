import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ClipboardCheck, Download, Loader2, Printer } from "lucide-react";
import { toast } from "sonner";
import { buildInstallationReportDataByContractId } from "@/lib/buildInstallationReportData";
import {
  downloadInstallationReportPdf,
  printInstallationReportPdf,
} from "@/lib/installationReportPdfGenerator";
import {
  downloadComputerInstallationReportPdf,
  printComputerInstallationReportPdf,
} from "@/lib/computerInstallationReportPdfGenerator";

interface Props {
  contractId: string | null | undefined;
}

/**
 * Mostra al tecnico la possibilità di stampare/scaricare il Verbale di
 * Consegna direttamente dalla scheda ticket, se il ticket è collegato
 * a un contratto di noleggio (stampanti o computer).
 */
export function TecnicoInstallationReportButton({ contractId }: Props) {
  const [contractType, setContractType] = useState<string | null>(null);
  const [contractNumber, setContractNumber] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!contractId) {
      setContractType(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("contracts")
        .select("contract_type, contract_number")
        .eq("id", contractId)
        .maybeSingle();
      if (cancelled) return;
      setContractType((data?.contract_type as string) || null);
      setContractNumber((data?.contract_number as string) || null);
    })();
    return () => {
      cancelled = true;
    };
  }, [contractId]);

  // Mostriamo il pulsante solo per contratti dove il verbale ha senso
  const supportedTypes = new Set([
    "noleggio",
    "noleggio_finanziato",
    "costo_copia",
    "noleggio_computer",
  ]);
  if (!contractId || !contractType || !supportedTypes.has(contractType)) {
    return null;
  }

  const isComputer = contractType === "noleggio_computer";

  const run = async (action: "print" | "download") => {
    if (!contractId) return;
    setLoading(true);
    try {
      const data = await buildInstallationReportDataByContractId(contractId);
      if (!data) {
        toast.error("Impossibile caricare i dati del contratto");
        return;
      }
      if (action === "print") {
        if (isComputer) await printComputerInstallationReportPdf(data as any);
        else await printInstallationReportPdf(data);
      } else {
        if (isComputer) await downloadComputerInstallationReportPdf(data as any);
        else await downloadInstallationReportPdf(data);
      }
    } catch (e) {
      console.error(e);
      toast.error("Errore durante la generazione del verbale");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <ClipboardCheck className="h-4 w-4" />
          Verbale di Consegna
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <p className="text-xs text-muted-foreground">
          {isComputer
            ? "Verbale di consegna computer"
            : "Verbale di installazione stampanti"}
          {contractNumber ? ` — Contratto ${contractNumber}` : ""}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            className="h-12"
            disabled={loading}
            onClick={() => run("download")}
          >
            {loading ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Download className="h-4 w-4 mr-2" />
            )}
            Scarica
          </Button>
          <Button
            variant="outline"
            className="h-12"
            disabled={loading}
            onClick={() => run("print")}
          >
            {loading ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Printer className="h-4 w-4 mr-2" />
            )}
            Stampa
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}