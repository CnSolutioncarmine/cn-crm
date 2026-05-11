import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from "@/components/ui/table";
import { ArrowLeftRight, Plus } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useMachineTransfers } from "@/hooks/useMachineTransfers";
import { TransferMifDialog } from "@/components/macchine/TransferMifDialog";

const REASON_LABELS: Record<string, string> = {
  cessione_attivita: "Cessione attività",
  richiesta_cliente: "Richiesta cliente",
  cliente_moroso: "Cliente moroso",
  trasloco_gruppo: "Trasloco gruppo",
  errore_anagrafica: "Correzione anagrafica",
  altro: "Altro",
};

const MODE_LABELS: Record<string, { label: string; variant: "default" | "secondary" | "outline" | "destructive" }> = {
  subentro: { label: "Subentro", variant: "default" },
  termina_e_nuovo: { label: "Risoluzione + nuovo", variant: "destructive" },
  solo_macchina: { label: "Solo macchina", variant: "outline" },
};

export default function TrasferimentiMIF() {
  const { data: transfers = [], isLoading } = useMachineTransfers();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return transfers;
    return transfers.filter((t) => {
      const blob = [
        t.machine?.brand, t.machine?.model, t.machine?.serial_number,
        t.from_client?.company_name, t.to_client?.company_name,
        t.notes, t.from_location, t.to_location,
      ].filter(Boolean).join(" ").toLowerCase();
      return blob.includes(q);
    });
  }, [transfers, search]);

  return (
    <div className="container mx-auto p-4 md:p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ArrowLeftRight className="h-6 w-6" />
            Trasferimenti MIF
          </h1>
          <p className="text-sm text-muted-foreground">
            Gestisci lo spostamento di macchine tra clienti e consulta lo storico.
          </p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Nuovo Trasferimento
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Storico trasferimenti</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Input
            placeholder="Cerca per cliente, modello, serial, motivazione..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="max-w-md"
          />

          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Macchina</TableHead>
                  <TableHead>Da Cliente</TableHead>
                  <TableHead>A Cliente</TableHead>
                  <TableHead>Modalità</TableHead>
                  <TableHead>Motivazione</TableHead>
                  <TableHead>Note</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Caricamento...</TableCell></TableRow>
                ) : filtered.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Nessun trasferimento registrato</TableCell></TableRow>
                ) : (
                  filtered.map((t) => {
                    const reasonCode = t.metadata?.reason_code as string | undefined;
                    const mode = t.metadata?.mode as string | undefined;
                    const modeInfo = mode ? MODE_LABELS[mode] : undefined;
                    return (
                      <TableRow key={t.id}>
                        <TableCell>{format(new Date(t.event_date), "dd/MM/yyyy", { locale: it })}</TableCell>
                        <TableCell>
                          {t.machine ? (
                            <div className="text-sm">
                              <div className="font-medium">{t.machine.brand} {t.machine.model}</div>
                              <div className="text-xs text-muted-foreground">SN: {t.machine.serial_number}</div>
                            </div>
                          ) : "—"}
                        </TableCell>
                        <TableCell>{t.from_client?.company_name || "—"}</TableCell>
                        <TableCell>{t.to_client?.company_name || "—"}</TableCell>
                        <TableCell>
                          {modeInfo ? <Badge variant={modeInfo.variant}>{modeInfo.label}</Badge> : <Badge variant="outline">—</Badge>}
                        </TableCell>
                        <TableCell>
                          {reasonCode ? (
                            <Badge variant="secondary">{REASON_LABELS[reasonCode] || reasonCode}</Badge>
                          ) : "—"}
                        </TableCell>
                        <TableCell className="max-w-xs truncate" title={t.notes || ""}>{t.notes || "—"}</TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <TransferMifDialog open={open} onOpenChange={setOpen} />
    </div>
  );
}