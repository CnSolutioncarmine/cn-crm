import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Download, FileText, CheckCircle, Ban, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { toast } from "sonner";
import { useRentalDDTs, useUpdateRentalDDT, useDeleteRentalDDT, useRentalDDTLines } from "@/hooks/useRentalDDTs";
import { RentalDDTFormDialog } from "@/components/ddt-noleggio/RentalDDTFormDialog";
import { generateRentalDDTPdf } from "@/lib/rentalDDTPdfGenerator";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { supabase } from "@/integrations/supabase/client";

const STATUS_BADGE: Record<string, { label: string; className: string }> = {
  draft: { label: "Bozza", className: "bg-muted text-muted-foreground" },
  confirmed: { label: "Confermato", className: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" },
  cancelled: { label: "Annullato", className: "bg-destructive/10 text-destructive border-destructive/20" },
};

export default function RentalDDTs() {
  const { currentCompany } = useCompanyContext();
  const { data: ddts = [], isLoading } = useRentalDDTs();
  const updateDDT = useUpdateRentalDDT();
  const deleteDDT = useDeleteRentalDDT();
  const [openForm, setOpenForm] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const handleDownload = async (ddtId: string) => {
    setDownloadingId(ddtId);
    try {
      const ddt = ddts.find((d) => d.id === ddtId);
      if (!ddt) return;
      const { data: lines } = await supabase.from("rental_ddt_lines" as any).select("*").eq("ddt_id", ddtId).order("position");
      const companyInfo = currentCompany ? {
        name: (currentCompany as any).name || (currentCompany as any).company_name || "",
        address: [(currentCompany as any).address, (currentCompany as any).city].filter(Boolean).join(" - "),
        phone: (currentCompany as any).phone,
        email: (currentCompany as any).email,
        vat: (currentCompany as any).vat_number ? `P.IVA ${(currentCompany as any).vat_number}` : undefined,
        logo_url: (currentCompany as any).logo_url,
      } : undefined;
      const pdf = await generateRentalDDTPdf(ddt, (lines as any) || [], companyInfo as any);
      pdf.save(`${ddt.ddt_number.replace("/", "-")}.pdf`);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setDownloadingId(null);
    }
  };

  const handleConfirm = async (id: string) => {
    try {
      await updateDDT.mutateAsync({ id, status: "confirmed" });
      toast.success("DDT confermato — costo registrato sul contratto");
    } catch (e: any) { toast.error(e.message); }
  };

  const handleCancel = async (id: string) => {
    if (!confirm("Annullare il DDT? Il costo verrà rimosso dal contratto.")) return;
    try {
      await updateDDT.mutateAsync({ id, status: "cancelled" });
      toast.success("DDT annullato");
    } catch (e: any) { toast.error(e.message); }
  };

  return (
    <div className="space-y-4 p-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">DDT Conto Noleggio</h1>
          <p className="text-sm text-muted-foreground">Documenti di trasporto associati a contratti di noleggio</p>
        </div>
        <Button onClick={() => setOpenForm(true)}><Plus className="h-4 w-4 mr-1" />Nuovo DDT</Button>
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Elenco DDT ({ddts.length})</CardTitle></CardHeader>
        <CardContent>
          {isLoading ? <div className="flex justify-center p-6"><Loader2 className="h-5 w-5 animate-spin" /></div> : (
            <Table>
              <TableHeader><TableRow>
                <TableHead>N° DDT</TableHead><TableHead>Data</TableHead><TableHead>Cliente</TableHead>
                <TableHead>Contratto</TableHead><TableHead className="text-right">Totale</TableHead>
                <TableHead>Stato</TableHead><TableHead className="text-right">Azioni</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {ddts.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-6">Nessun DDT</TableCell></TableRow>
                ) : ddts.map((d) => {
                  const st = STATUS_BADGE[d.status];
                  return (
                    <TableRow key={d.id}>
                      <TableCell className="font-mono font-semibold">
                        <div>{d.ddt_number}</div>
                        {d.external_ddt_number && (
                          <div className="text-[10px] text-muted-foreground font-normal">BC: {d.external_ddt_number}</div>
                        )}
                      </TableCell>
                      <TableCell>{format(new Date(d.ddt_date), "dd/MM/yyyy", { locale: it })}</TableCell>
                      <TableCell>{d.client?.company_name || "—"}</TableCell>
                      <TableCell className="font-mono text-xs">{d.contract?.contract_number || "—"}</TableCell>
                      <TableCell className="text-right font-mono">€ {Number(d.total_amount).toFixed(2)}</TableCell>
                      <TableCell><Badge variant="outline" className={st.className}>{st.label}</Badge></TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button size="icon" variant="ghost" onClick={() => handleDownload(d.id)} disabled={downloadingId === d.id} title="Scarica PDF">
                            {downloadingId === d.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                          </Button>
                          {d.status === "draft" && (
                            <Button size="icon" variant="ghost" onClick={() => handleConfirm(d.id)} title="Conferma">
                              <CheckCircle className="h-4 w-4 text-emerald-600" />
                            </Button>
                          )}
                          {d.status !== "cancelled" && (
                            <Button size="icon" variant="ghost" onClick={() => handleCancel(d.id)} title="Annulla">
                              <Ban className="h-4 w-4 text-destructive" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {openForm && <RentalDDTFormDialog open={openForm} onOpenChange={setOpenForm} />}
    </div>
  );
}
