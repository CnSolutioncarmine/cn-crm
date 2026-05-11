import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ShieldCheck, Plus, AlertTriangle, Hash } from "lucide-react";
import { format } from "date-fns";
import { useMyDPIAssignments, useMyDPIRequests, useDPITypes, getDPIStatusInfo, DPI_CATEGORIES } from "@/hooks/useDPI";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { DPIRequestDialog } from "@/components/hr/DPIRequestDialog";

export default function DPIMieDotazioni() {
  const { data: assignments = [], isLoading } = useMyDPIAssignments();
  const { data: requests = [] } = useMyDPIRequests();
  const { data: currentEmp } = useCurrentEmployee();
  const { data: dpiTypes = [] } = useDPITypes(currentEmp?.company_id);
  const [requestOpen, setRequestOpen] = useState(false);

  const active = assignments.filter(a => !["sostituito", "restituito"].includes(a.status));
  const expiredCount = active.filter(a => a.expiry_date && new Date(a.expiry_date) < new Date()).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-7 w-7 text-primary" />
          <h1 className="text-2xl font-bold text-foreground">Le Mie Dotazioni</h1>
        </div>
        <Button onClick={() => setRequestOpen(true)}>
          <Plus className="h-4 w-4 mr-1" /> Richiedi Dotazione
        </Button>
      </div>

      {expiredCount > 0 && (
        <Card className="border-destructive bg-destructive/5">
          <CardContent className="pt-4 flex items-center gap-3">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            <p className="text-sm text-destructive font-medium">
              Hai {expiredCount} dotazion{expiredCount === 1 ? "e scaduta" : "i scadute"}. Richiedi la sostituzione.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Active Assignments */}
      <div>
        <h2 className="text-lg font-semibold mb-3 text-foreground">Dotazioni Attive</h2>
        {active.length === 0 && !isLoading && (
          <p className="text-muted-foreground text-sm">Nessuna dotazione assegnata.</p>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {active.map(a => {
            const statusInfo = getDPIStatusInfo(a);
            return (
              <Card key={a.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between">
                    <CardTitle className="text-base">{a.dpi_types?.name}</CardTitle>
                    <Badge className={statusInfo.color}>{statusInfo.label}</Badge>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {a.dpi_types?.category && (
                      <Badge variant="outline" className="w-fit text-xs">{DPI_CATEGORIES[a.dpi_types.category] || a.dpi_types.category}</Badge>
                    )}
                    {a.condition && a.condition !== "nuovo" && (
                      <Badge variant="outline" className="w-fit text-xs capitalize">{a.condition}</Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-1 text-sm">
                  {(a.dpi_types?.brand || a.dpi_types?.model) && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Marca/Modello</span>
                      <span>{[a.dpi_types?.brand, a.dpi_types?.model].filter(Boolean).join(" ")}</span>
                    </div>
                  )}
                  {a.serial_number && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground flex items-center gap-1"><Hash className="h-3 w-3" /> Matricola</span>
                      <span className="font-mono text-xs">{a.serial_number}</span>
                    </div>
                  )}
                  {a.asset_tag && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Cespite</span>
                      <span className="text-xs">{a.asset_tag}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Consegnato</span>
                    <span>{format(new Date(a.delivery_date), "dd/MM/yyyy")}</span>
                  </div>
                  {a.expiry_date && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Scadenza</span>
                      <span>{format(new Date(a.expiry_date), "dd/MM/yyyy")}</span>
                    </div>
                  )}
                  {a.size && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Taglia</span>
                      <span>{a.size}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Quantità</span>
                    <span>{a.quantity}</span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      {/* My Requests */}
      {requests.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold mb-3 text-foreground">Le Mie Richieste</h2>
          <div className="space-y-2">
            {requests.map(r => (
              <Card key={r.id}>
                <CardContent className="pt-4 flex items-center justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">
                        {r.request_type === "nuovo" ? "Nuovo" : r.request_type === "sostituzione" ? "Sostituzione" : "Riparazione"}
                      </Badge>
                      <span className="font-medium text-foreground">{r.dpi_types?.name || r.description || "Dotazione generica"}</span>
                      {r.urgency === "urgente" && <Badge variant="destructive" className="text-xs">Urgente</Badge>}
                      {r.urgency === "alta" && <Badge className="bg-amber-100 text-amber-800 text-xs">Alta</Badge>}
                    </div>
                    {r.reason && <p className="text-sm text-muted-foreground">{r.reason}</p>}
                    <p className="text-xs text-muted-foreground">{format(new Date(r.created_at), "dd/MM/yyyy HH:mm")}</p>
                  </div>
                  <Badge variant={r.status === "in_attesa" ? "secondary" : r.status === "approvata" ? "default" : "destructive"}>
                    {r.status === "in_attesa" ? "In attesa" : r.status === "approvata" ? "Approvata" : "Rifiutata"}
                  </Badge>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      <DPIRequestDialog open={requestOpen} onOpenChange={setRequestOpen} dpiTypes={dpiTypes} />
    </div>
  );
}
