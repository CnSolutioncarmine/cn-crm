import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Wrench, Plus, Trash2, Loader2 } from "lucide-react";
import { useTicketParts, useAddTicketPart, useDeleteTicketPart } from "@/hooks/useTicketParts";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

interface TicketPartsUsedProps {
  ticketId: string;
  companyId?: string;
  readOnly?: boolean;
}

const PART_TYPES = [
  { value: "spare_part", label: "Ricambio" },
  { value: "consumable", label: "Consumabile" },
  { value: "toner", label: "Toner" },
  { value: "accessory", label: "Accessorio" },
];

export function TicketPartsUsed({ ticketId, companyId, readOnly = false }: TicketPartsUsedProps) {
  const { data: parts = [], isLoading } = useTicketParts(ticketId);
  const addPart = useAddTicketPart();
  const deletePart = useDeleteTicketPart();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    part_type: "spare_part",
    part_name: "",
    part_code: "",
    quantity: 1,
    unit_cost: 0,
    is_billable: true,
    serial_number: "",
    notes: "",
  });

  const totalCost = parts.reduce((sum, p) => sum + (p.total_cost || 0), 0);

  const handleAdd = async () => {
    if (!form.part_name.trim()) return;
    try {
      await addPart.mutateAsync({
        ticket_id: ticketId,
        company_id: companyId,
        ...form,
        part_code: form.part_code || undefined,
        serial_number: form.serial_number || undefined,
        notes: form.notes || undefined,
      });
      setForm({ part_type: "spare_part", part_name: "", part_code: "", quantity: 1, unit_cost: 0, is_billable: true, serial_number: "", notes: "" });
      setOpen(false);
      toast.success("Ricambio aggiunto");
    } catch {
      toast.error("Errore nell'aggiunta");
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deletePart.mutateAsync({ id, ticketId });
      toast.success("Ricambio rimosso");
    } catch {
      toast.error("Errore nella rimozione");
    }
  };

  if (isLoading) return null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <Wrench className="h-5 w-5" />
            Ricambi e Materiali
          </CardTitle>
          <div className="flex items-center gap-2">
            {totalCost > 0 && (
              <Badge variant="secondary">€{totalCost.toFixed(2)}</Badge>
            )}
            {!readOnly && (
              <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" variant="outline">
                    <Plus className="h-4 w-4 mr-1" /> Aggiungi
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Aggiungi Ricambio/Materiale</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label>Tipo</Label>
                        <Select value={form.part_type} onValueChange={(v) => setForm(f => ({ ...f, part_type: v }))}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {PART_TYPES.map(t => (
                              <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label>Codice</Label>
                        <Input value={form.part_code} onChange={e => setForm(f => ({ ...f, part_code: e.target.value }))} placeholder="Opzionale" />
                      </div>
                    </div>
                    <div>
                      <Label>Nome *</Label>
                      <Input value={form.part_name} onChange={e => setForm(f => ({ ...f, part_name: e.target.value }))} placeholder="Nome ricambio" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label>Quantità</Label>
                        <Input type="number" min={0.01} step={0.01} value={form.quantity} onChange={e => setForm(f => ({ ...f, quantity: parseFloat(e.target.value) || 0 }))} />
                      </div>
                      <div>
                        <Label>Costo unitario (€)</Label>
                        <Input type="number" min={0} step={0.01} value={form.unit_cost} onChange={e => setForm(f => ({ ...f, unit_cost: parseFloat(e.target.value) || 0 }))} />
                      </div>
                    </div>
                    <div>
                      <Label>Seriale</Label>
                      <Input value={form.serial_number} onChange={e => setForm(f => ({ ...f, serial_number: e.target.value }))} placeholder="Opzionale" />
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch checked={form.is_billable} onCheckedChange={v => setForm(f => ({ ...f, is_billable: v }))} />
                      <Label>Fatturabile</Label>
                    </div>
                    <div>
                      <Label>Note</Label>
                      <Input value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
                    </div>
                    <Button onClick={handleAdd} disabled={!form.part_name.trim() || addPart.isPending} className="w-full">
                      {addPart.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
                      Aggiungi
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {parts.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">Nessun ricambio registrato</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tipo</TableHead>
                <TableHead>Nome</TableHead>
                <TableHead>Codice</TableHead>
                <TableHead className="text-right">Qtà</TableHead>
                <TableHead className="text-right">Costo</TableHead>
                <TableHead className="text-right">Totale</TableHead>
                {!readOnly && <TableHead />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {parts.map(p => (
                <TableRow key={p.id}>
                  <TableCell>
                    <Badge variant="outline" className="text-xs">
                      {PART_TYPES.find(t => t.value === p.part_type)?.label || p.part_type}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-medium">{p.part_name}</TableCell>
                  <TableCell className="text-muted-foreground">{p.part_code || '-'}</TableCell>
                  <TableCell className="text-right">{p.quantity}</TableCell>
                  <TableCell className="text-right">€{(p.unit_cost || 0).toFixed(2)}</TableCell>
                  <TableCell className="text-right font-medium">€{(p.total_cost || 0).toFixed(2)}</TableCell>
                  {!readOnly && (
                    <TableCell>
                      <Button size="icon" variant="ghost" onClick={() => handleDelete(p.id)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
