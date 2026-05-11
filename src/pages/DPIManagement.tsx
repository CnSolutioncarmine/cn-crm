import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Trash2, Edit, Check, X, HardHat, Hash, Package } from "lucide-react";
import { format } from "date-fns";
import {
  useDPITypes, useDPIAssignments, useDPIRequests,
  useDeleteDPIType, useHandleDPIRequest,
  DPI_CATEGORIES, getDPIStatusInfo, DPIType
} from "@/hooks/useDPI";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { DPITypeDialog } from "@/components/hr/DPITypeDialog";
import { DPIAssignmentDialog } from "@/components/hr/DPIAssignmentDialog";

export default function DPIManagement() {
  const { data: currentEmp } = useCurrentEmployee();
  const companyId = currentEmp?.company_id;

  const { data: types = [] } = useDPITypes(companyId);
  const { data: assignments = [] } = useDPIAssignments(companyId);
  const { data: requests = [] } = useDPIRequests(companyId);
  const deleteMut = useDeleteDPIType();
  const handleReqMut = useHandleDPIRequest();

  const { data: employees = [] } = useQuery({
    queryKey: ["employees_list", companyId],
    enabled: !!companyId,
    queryFn: async () => {
      const { data } = await supabase
        .from("employees")
        .select("id, first_name, last_name")
        .eq("company_id", companyId!)
        .order("last_name");
      return data || [];
    },
  });

  const [typeDialogOpen, setTypeDialogOpen] = useState(false);
  const [editType, setEditType] = useState<DPIType | null>(null);
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);

  // Stats
  const activeAssignments = assignments.filter(a => !["sostituito", "restituito"].includes(a.status));
  const expiredCount = activeAssignments.filter(a => {
    if (!a.expiry_date) return false;
    return new Date(a.expiry_date) < new Date();
  }).length;
  const expiringCount = activeAssignments.filter(a => {
    if (!a.expiry_date) return false;
    const days = Math.ceil((new Date(a.expiry_date).getTime() - Date.now()) / 86400000);
    return days >= 0 && days <= 30;
  }).length;
  const pendingReqs = requests.filter(r => r.status === "in_attesa").length;

  const urgencyBadge = (urgency: string | null) => {
    switch (urgency) {
      case "urgente": return <Badge variant="destructive" className="text-xs">Urgente</Badge>;
      case "alta": return <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400 text-xs">Alta</Badge>;
      case "bassa": return <Badge variant="secondary" className="text-xs">Bassa</Badge>;
      default: return null;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <HardHat className="h-7 w-7 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-foreground">Gestione Dotazioni</h1>
          <p className="text-sm text-muted-foreground">DPI, attrezzatura, dispositivi informatici e telefonia</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        <Card><CardContent className="pt-4"><div className="text-2xl font-bold">{types.length}</div><p className="text-sm text-muted-foreground">Catalogo</p></CardContent></Card>
        <Card><CardContent className="pt-4"><div className="text-2xl font-bold">{activeAssignments.length}</div><p className="text-sm text-muted-foreground">Assegnate</p></CardContent></Card>
        <Card><CardContent className="pt-4"><div className="text-2xl font-bold">{assignments.filter(a => a.serial_number).length}</div><p className="text-sm text-muted-foreground">Con Matricola</p></CardContent></Card>
        <Card className={expiredCount > 0 ? "border-destructive" : ""}>
          <CardContent className="pt-4"><div className="text-2xl font-bold text-destructive">{expiredCount}</div><p className="text-sm text-muted-foreground">Scadute</p></CardContent>
        </Card>
        <Card className={pendingReqs > 0 ? "border-amber-500" : ""}>
          <CardContent className="pt-4"><div className="text-2xl font-bold text-amber-600">{pendingReqs}</div><p className="text-sm text-muted-foreground">Richieste</p></CardContent>
        </Card>
      </div>

      <Tabs defaultValue="catalogo">
        <TabsList>
          <TabsTrigger value="catalogo">Catalogo</TabsTrigger>
          <TabsTrigger value="assegnazioni">Assegnazioni</TabsTrigger>
          <TabsTrigger value="richieste">
            Richieste {pendingReqs > 0 && <Badge variant="destructive" className="ml-1">{pendingReqs}</Badge>}
          </TabsTrigger>
        </TabsList>

        {/* CATALOGO */}
        <TabsContent value="catalogo" className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => { setEditType(null); setTypeDialogOpen(true); }}>
              <Plus className="h-4 w-4 mr-1" /> Nuova Dotazione
            </Button>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>Categoria</TableHead>
                <TableHead>Marca / Modello</TableHead>
                <TableHead>Matricola</TableHead>
                <TableHead>Scadenza</TableHead>
                <TableHead>Validità</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {types.map(t => (
                <TableRow key={t.id}>
                  <TableCell className="font-medium">
                    <div>{t.name}</div>
                    {t.sku && <span className="text-xs text-muted-foreground">SKU: {t.sku}</span>}
                  </TableCell>
                  <TableCell><Badge variant="outline">{DPI_CATEGORIES[t.category] || t.category}</Badge></TableCell>
                  <TableCell>
                    {t.brand || t.model ? (
                      <span className="text-sm">{[t.brand, t.model].filter(Boolean).join(" ")}</span>
                    ) : "-"}
                  </TableCell>
                  <TableCell>
                    {t.requires_serial ? (
                      <Badge variant="outline" className="gap-1"><Hash className="h-3 w-3" /> Richiesta</Badge>
                    ) : "-"}
                  </TableCell>
                  <TableCell>{t.requires_expiry ? "Sì" : "No"}</TableCell>
                  <TableCell>{t.validity_months ? `${t.validity_months} mesi` : "-"}</TableCell>
                  <TableCell className="text-right space-x-1">
                    <Button size="icon" variant="ghost" onClick={() => { setEditType(t); setTypeDialogOpen(true); }}>
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button size="icon" variant="ghost" onClick={() => deleteMut.mutate(t.id)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {types.length === 0 && (
                <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-8">Nessuna dotazione nel catalogo. Crea la prima!</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </TabsContent>

        {/* ASSEGNAZIONI */}
        <TabsContent value="assegnazioni" className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => setAssignDialogOpen(true)} disabled={types.length === 0}>
              <Plus className="h-4 w-4 mr-1" /> Assegna Dotazione
            </Button>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Dipendente</TableHead>
                <TableHead>Dotazione</TableHead>
                <TableHead>Matricola</TableHead>
                <TableHead>Consegna</TableHead>
                <TableHead>Scadenza</TableHead>
                <TableHead>Condizione</TableHead>
                <TableHead>Taglia</TableHead>
                <TableHead>Stato</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {assignments.map(a => {
                const statusInfo = getDPIStatusInfo(a);
                return (
                  <TableRow key={a.id}>
                    <TableCell>{a.employees?.first_name} {a.employees?.last_name}</TableCell>
                    <TableCell className="font-medium">
                      <div>{a.dpi_types?.name}</div>
                      {a.dpi_types?.brand && <span className="text-xs text-muted-foreground">{a.dpi_types.brand} {a.dpi_types.model || ""}</span>}
                    </TableCell>
                    <TableCell>
                      {a.serial_number ? (
                        <span className="font-mono text-xs">{a.serial_number}</span>
                      ) : "-"}
                      {a.asset_tag && <div className="text-xs text-muted-foreground">{a.asset_tag}</div>}
                    </TableCell>
                    <TableCell>{format(new Date(a.delivery_date), "dd/MM/yyyy")}</TableCell>
                    <TableCell>{a.expiry_date ? format(new Date(a.expiry_date), "dd/MM/yyyy") : "-"}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs capitalize">{a.condition || "nuovo"}</Badge>
                    </TableCell>
                    <TableCell>{a.size || "-"}</TableCell>
                    <TableCell><Badge className={statusInfo.color}>{statusInfo.label}</Badge></TableCell>
                  </TableRow>
                );
              })}
              {assignments.length === 0 && (
                <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-8">Nessuna assegnazione</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </TabsContent>

        {/* RICHIESTE */}
        <TabsContent value="richieste" className="space-y-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Dipendente</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Dotazione</TableHead>
                <TableHead>Urgenza</TableHead>
                <TableHead>Motivo</TableHead>
                <TableHead>Data</TableHead>
                <TableHead>Stato</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {requests.map(r => (
                <TableRow key={r.id}>
                  <TableCell>{r.employees?.first_name} {r.employees?.last_name}</TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {r.request_type === "nuovo" ? "Nuovo" : r.request_type === "sostituzione" ? "Sostituzione" : "Riparazione"}
                    </Badge>
                  </TableCell>
                  <TableCell>{r.dpi_types?.name || r.description || "-"}</TableCell>
                  <TableCell>{urgencyBadge(r.urgency)}</TableCell>
                  <TableCell className="max-w-48 truncate">{r.reason || "-"}</TableCell>
                  <TableCell>{format(new Date(r.created_at), "dd/MM/yyyy")}</TableCell>
                  <TableCell>
                    <Badge variant={r.status === "in_attesa" ? "secondary" : r.status === "approvata" ? "default" : "destructive"}>
                      {r.status === "in_attesa" ? "In attesa" : r.status === "approvata" ? "Approvata" : "Rifiutata"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right space-x-1">
                    {r.status === "in_attesa" && (
                      <>
                        <Button size="icon" variant="ghost" onClick={() => handleReqMut.mutate({ id: r.id, status: "approvata" })}>
                          <Check className="h-4 w-4 text-emerald-600" />
                        </Button>
                        <Button size="icon" variant="ghost" onClick={() => handleReqMut.mutate({ id: r.id, status: "rifiutata" })}>
                          <X className="h-4 w-4 text-destructive" />
                        </Button>
                      </>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {requests.length === 0 && (
                <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-8">Nessuna richiesta</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </TabsContent>
      </Tabs>

      {companyId && (
        <>
          <DPITypeDialog open={typeDialogOpen} onOpenChange={setTypeDialogOpen} companyId={companyId} editItem={editType} />
          <DPIAssignmentDialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen} companyId={companyId} dpiTypes={types} employees={employees} />
        </>
      )}
    </div>
  );
}
