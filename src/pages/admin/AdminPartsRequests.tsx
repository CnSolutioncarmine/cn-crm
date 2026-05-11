import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Package, RefreshCw, Search } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";

type Status = "pending" | "approved" | "ordered" | "shipped" | "delivered" | "cancelled";
type Priority = "low" | "normal" | "urgent";

interface PartsRequest {
  id: string;
  ticket_id: string | null;
  client_id: string | null;
  machine_id: string | null;
  part_code: string | null;
  part_description: string;
  quantity: number;
  priority: Priority;
  status: Status;
  shipping_address: string | null;
  technician_notes: string | null;
  warehouse_notes: string | null;
  tracking_code: string | null;
  requested_by: string;
  created_at: string;
  shipped_at: string | null;
}

const STATUS_LABELS: Record<Status, string> = {
  pending: "In attesa",
  approved: "Approvata",
  ordered: "Ordinata",
  shipped: "Spedita",
  delivered: "Consegnata",
  cancelled: "Annullata",
};

const STATUS_VARIANTS: Record<Status, "default" | "secondary" | "destructive" | "outline"> = {
  pending: "outline",
  approved: "secondary",
  ordered: "secondary",
  shipped: "default",
  delivered: "default",
  cancelled: "destructive",
};

const PRIORITY_LABELS: Record<Priority, string> = {
  low: "Bassa",
  normal: "Normale",
  urgent: "Urgente",
};

export default function AdminPartsRequests() {
  const { toast } = useToast();
  const [items, setItems] = useState<PartsRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<Status | "all">("pending");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<PartsRequest | null>(null);
  const [editStatus, setEditStatus] = useState<Status>("pending");
  const [editTracking, setEditTracking] = useState("");
  const [editNotes, setEditNotes] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      let q = supabase
        .from("parts_requests")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500);
      if (statusFilter !== "all") q = q.eq("status", statusFilter);
      const { data, error } = await q;
      if (error) throw error;
      setItems((data ?? []) as PartsRequest[]);
    } catch (err) {
      toast({
        title: "Errore caricamento",
        description: err instanceof Error ? err.message : String(err),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); /* eslint-disable-next-line */ }, [statusFilter]);

  const filtered = useMemo(() => {
    if (!search.trim()) return items;
    const s = search.toLowerCase();
    return items.filter((r) =>
      r.part_description.toLowerCase().includes(s) ||
      (r.part_code?.toLowerCase().includes(s) ?? false) ||
      (r.shipping_address?.toLowerCase().includes(s) ?? false)
    );
  }, [items, search]);

  const openEdit = (r: PartsRequest) => {
    setEditing(r);
    setEditStatus(r.status);
    setEditTracking(r.tracking_code ?? "");
    setEditNotes(r.warehouse_notes ?? "");
  };

  const saveEdit = async () => {
    if (!editing) return;
    try {
      const { data: auth } = await supabase.auth.getUser();
      const userId = auth.user?.id;
      const patch: Record<string, unknown> = {
        status: editStatus,
        tracking_code: editTracking.trim() || null,
        warehouse_notes: editNotes.trim() || null,
      };
      if (editStatus === "approved" && !editing.requested_by) patch.approved_by = userId;
      if (editStatus === "shipped") {
        patch.shipped_by = userId;
        patch.shipped_at = new Date().toISOString();
      }
      if (editStatus === "delivered" && !editing.shipped_at) {
        patch.delivered_at = new Date().toISOString();
      }
      const { error } = await supabase
        .from("parts_requests")
        .update(patch as never)
        .eq("id", editing.id);
      if (error) throw error;
      toast({ title: "Richiesta aggiornata" });
      setEditing(null);
      void load();
    } catch (err) {
      toast({
        title: "Errore aggiornamento",
        description: err instanceof Error ? err.message : String(err),
        variant: "destructive",
      });
    }
  };

  return (
    <div className="container mx-auto py-6 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Package className="h-6 w-6" /> Richieste Ricambi
          </h1>
          <p className="text-sm text-muted-foreground">
            Gestisci le richieste arrivate dai tecnici sul campo.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as Status | "all")}>
            <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tutti gli stati</SelectItem>
              <SelectItem value="pending">In attesa</SelectItem>
              <SelectItem value="approved">Approvate</SelectItem>
              <SelectItem value="ordered">Ordinate</SelectItem>
              <SelectItem value="shipped">Spedite</SelectItem>
              <SelectItem value="delivered">Consegnate</SelectItem>
              <SelectItem value="cancelled">Annullate</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-1 ${loading ? "animate-spin" : ""}`} />
            Aggiorna
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Search className="h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cerca codice / descrizione / indirizzo..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="max-w-md"
            />
            <Badge variant="outline">{filtered.length} richieste</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Ricambio</TableHead>
                <TableHead className="text-center">Qtà</TableHead>
                <TableHead>Priorità</TableHead>
                <TableHead>Stato</TableHead>
                <TableHead>Tracking</TableHead>
                <TableHead className="text-right">Azioni</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                    Nessuna richiesta
                  </TableCell>
                </TableRow>
              ) : filtered.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="text-xs whitespace-nowrap">
                    {format(new Date(r.created_at), "dd MMM HH:mm", { locale: it })}
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">{r.part_description}</div>
                    {r.part_code && (
                      <div className="text-xs font-mono text-muted-foreground">{r.part_code}</div>
                    )}
                  </TableCell>
                  <TableCell className="text-center">{r.quantity}</TableCell>
                  <TableCell>
                    <Badge variant={r.priority === "urgent" ? "destructive" : "outline"}>
                      {PRIORITY_LABELS[r.priority]}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={STATUS_VARIANTS[r.status]}>{STATUS_LABELS[r.status]}</Badge>
                  </TableCell>
                  <TableCell className="text-xs font-mono">{r.tracking_code ?? "—"}</TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline" onClick={() => openEdit(r)}>
                      Gestisci
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Aggiorna richiesta</DialogTitle>
          </DialogHeader>
          {editing && (
            <div className="space-y-3">
              <div className="text-sm">
                <div className="font-medium">{editing.part_description}</div>
                {editing.part_code && (
                  <div className="text-xs font-mono text-muted-foreground">{editing.part_code}</div>
                )}
                <div className="text-xs text-muted-foreground mt-1">
                  Qtà {editing.quantity} · {PRIORITY_LABELS[editing.priority]}
                </div>
              </div>
              {editing.shipping_address && (
                <div className="text-xs bg-muted p-2 rounded">
                  <div className="font-medium">Indirizzo:</div>
                  {editing.shipping_address}
                </div>
              )}
              {editing.technician_notes && (
                <div className="text-xs bg-amber-50 border border-amber-200 p-2 rounded">
                  <div className="font-medium">Note tecnico:</div>
                  {editing.technician_notes}
                </div>
              )}
              <div>
                <label className="text-sm font-medium">Stato</label>
                <Select value={editStatus} onValueChange={(v) => setEditStatus(v as Status)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">In attesa</SelectItem>
                    <SelectItem value="approved">Approvata</SelectItem>
                    <SelectItem value="ordered">Ordinata</SelectItem>
                    <SelectItem value="shipped">Spedita</SelectItem>
                    <SelectItem value="delivered">Consegnata</SelectItem>
                    <SelectItem value="cancelled">Annullata</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium">Tracking</label>
                <Input value={editTracking} onChange={(e) => setEditTracking(e.target.value)} placeholder="Codice tracking corriere" />
              </div>
              <div>
                <label className="text-sm font-medium">Note magazzino</label>
                <Textarea value={editNotes} onChange={(e) => setEditNotes(e.target.value)} rows={2} />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Annulla</Button>
            <Button onClick={saveEdit}>Salva</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}