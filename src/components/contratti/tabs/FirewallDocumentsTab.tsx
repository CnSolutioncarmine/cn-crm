import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Download, FileText, Package, Loader2, ShieldAlert } from "lucide-react";
import { PDF_GENERATORS, downloadSinglePdf, downloadAllAsZip, downloadBustaChiusa, downloadCopertinaBusta, type FirewallPdfData } from "@/components/contratti/firewall-docs/generateAllPdfs";
import { useFirewallChecklist } from "@/hooks/useFirewallChecklist";
import { useContractTermination } from "@/hooks/useContractTermination";
import { useAuthorizedTechnicians } from "@/hooks/useAuthorizedTechnicians";
import { useAuthorizedContacts } from "@/hooks/useAuthorizedContacts";
import { useActiveContractMachines } from "@/hooks/useContractMachines";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";

interface FirewallDocumentsTabProps {
  contract: any;
  client: any;
}

export function FirewallDocumentsTab({ contract, client }: FirewallDocumentsTabProps) {
  const { currentCompany } = useCompanyContext();
  const [downloading, setDownloading] = useState<string | null>(null);
  const { items: checklistItems } = useFirewallChecklist(contract.id);
  const { termination } = useContractTermination(contract.id);
  const { technicians } = useAuthorizedTechnicians();
  const { contacts } = useAuthorizedContacts(contract.id, "contract");
  const { activeMachines: contractMachines = [] } = useActiveContractMachines(contract.id);

  // Fetch credentials and network configs for all machines
  const machineIds = contractMachines.map(m => m.machine_id);
  const { data: allCredentials = [] } = useQuery({
    queryKey: ["firewall-creds-all", machineIds],
    queryFn: async () => {
      if (!machineIds.length) return [];
      const { data } = await supabase.from("firewall_access_credentials").select("*").in("machine_id", machineIds);
      return data || [];
    },
    enabled: machineIds.length > 0,
  });

  const { data: allNetworkConfigs = [] } = useQuery({
    queryKey: ["network-configs-all", machineIds],
    queryFn: async () => {
      if (!machineIds.length) return [];
      const { data } = await supabase.from("machine_network_config").select("*").in("machine_id", machineIds);
      return data || [];
    },
    enabled: machineIds.length > 0,
  });

  const buildPdfData = (): FirewallPdfData => ({
    contract,
    client,
    company: currentCompany ? {
      name: currentCompany.name || "CN SOLUTION S.R.L.",
      address: `${currentCompany.address || ""} - ${currentCompany.city || ""} (${currentCompany.province || ""})`.trim(),
      logo_url: currentCompany.logo_url,
    } : { name: "CN SOLUTION S.R.L.", address: "" },
    machines: contractMachines,
    credentials: allCredentials,
    networkConfigs: allNetworkConfigs,
    contacts,
    technicians,
    checklistItems,
    termination,
  });

  const handleSingle = async (genId: string) => {
    setDownloading(genId);
    try {
      const gen = PDF_GENERATORS.find(g => g.id === genId);
      if (!gen) return;
      const data = buildPdfData();
      await downloadSinglePdf(gen.generate, data, `${genId}_${contract.contract_number}.pdf`);
      toast.success(`PDF ${gen.label} scaricato`);
    } catch (e) {
      toast.error("Errore generazione PDF");
      console.error(e);
    }
    setDownloading(null);
  };

  const handleAll = async () => {
    setDownloading("all");
    try {
      const data = buildPdfData();
      await downloadAllAsZip(data, `Pacchetto_Firewall_${contract.contract_number}.zip`);
      toast.success("Pacchetto ZIP scaricato");
    } catch (e) {
      toast.error("Errore generazione pacchetto");
      console.error(e);
    }
    setDownloading(null);
  };

  const handleBustaChiusa = async () => {
    setDownloading("busta");
    try {
      const data = buildPdfData();
      await downloadBustaChiusa(data, `Busta_Chiusa_${contract.contract_number}.pdf`);
      toast.success("PDF Busta Chiusa scaricato");
    } catch (e) {
      toast.error("Errore generazione PDF");
      console.error(e);
    }
    setDownloading(null);
  };

  const handleCopertina = async () => {
    setDownloading("copertina");
    try {
      const data = buildPdfData();
      await downloadCopertinaBusta(data, `Copertina_Busta_${contract.contract_number}.pdf`);
      toast.success("Copertina Busta scaricata");
    } catch (e) {
      toast.error("Errore generazione copertina");
      console.error(e);
    }
    setDownloading(null);
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2 text-base">
          <FileText className="h-5 w-5" />
          Pacchetto Documentale Firewall
        </CardTitle>
        <Button onClick={handleAll} disabled={downloading === "all"} className="gap-2">
          {downloading === "all" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Package className="h-4 w-4" />}
          Scarica Pacchetto Completo (ZIP)
        </Button>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          {PDF_GENERATORS.map(gen => (
            <div key={gen.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/30 transition-colors">
              <div className="flex items-center gap-3">
                <Badge variant="outline" className="font-mono text-xs w-8 justify-center">{gen.id}</Badge>
                <span className="text-sm font-medium">{gen.label}</span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleSingle(gen.id)}
                disabled={downloading === gen.id}
                className="gap-2"
              >
                {downloading === gen.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                Scarica PDF
              </Button>
            </div>
          ))}

          {/* Busta Chiusa - special document */}
          <div className="flex items-center justify-between p-3 border-2 border-destructive/30 rounded-lg bg-destructive/5 hover:bg-destructive/10 transition-colors mt-4">
            <div className="flex items-center gap-3">
              <ShieldAlert className="h-5 w-5 text-destructive" />
              <div>
                <span className="text-sm font-semibold">Busta Chiusa — Credenziali di Emergenza</span>
                <p className="text-xs text-muted-foreground">PDF con credenziali A3/A4, firma digitale Carmine Zincone</p>
              </div>
            </div>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleBustaChiusa}
              disabled={downloading === "busta"}
              className="gap-2"
            >
              {downloading === "busta" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              Scarica Busta Chiusa
            </Button>
          </div>

          {/* Copertina Busta - envelope cover */}
          <div className="flex items-center justify-between p-3 border-2 border-amber-500/30 rounded-lg bg-amber-50/50 hover:bg-amber-50 transition-colors">
            <div className="flex items-center gap-3">
              <FileText className="h-5 w-5 text-amber-600" />
              <div>
                <span className="text-sm font-semibold">Copertina Busta — Formato Stampa</span>
                <p className="text-xs text-muted-foreground">PDF 23,3x16cm con logo e scritta TOP SECRET ruotati 90°</p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleCopertina}
              disabled={downloading === "copertina"}
              className="gap-2 border-amber-500 text-amber-700 hover:bg-amber-100"
            >
              {downloading === "copertina" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              Scarica Copertina
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
