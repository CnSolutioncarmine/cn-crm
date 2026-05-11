import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Loader2, Plus, Pencil, Trash2, Ticket, Copy, Check } from "lucide-react";
import {
  useEcommerceCoupons,
  useCreateCoupon,
  useUpdateCoupon,
  useDeleteCoupon,
  EcommerceCoupon,
  CreateCouponInput,
} from "@/hooks/useEcommerceCoupons";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { toast } from "sonner";

interface EcommerceCouponManagerProps {
  companyId?: string;
}

const defaultFormData: CreateCouponInput = {
  code: "",
  description: "",
  discount_type: "percentage",
  discount_value: 10,
  min_order_amount: 0,
  max_uses: undefined,
  valid_from: new Date().toISOString().split("T")[0],
  valid_until: "",
  is_active: true,
};

export function EcommerceCouponManager({
  companyId,
}: EcommerceCouponManagerProps) {
  const { data: coupons, isLoading } = useEcommerceCoupons(companyId);
  const createCoupon = useCreateCoupon();
  const updateCoupon = useUpdateCoupon();
  const deleteCoupon = useDeleteCoupon();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<EcommerceCoupon | null>(null);
  const [formData, setFormData] = useState<CreateCouponInput>(defaultFormData);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleOpenDialog = (coupon?: EcommerceCoupon) => {
    if (coupon) {
      setEditingCoupon(coupon);
      setFormData({
        code: coupon.code,
        description: coupon.description || "",
        discount_type: coupon.discount_type,
        discount_value: coupon.discount_value,
        min_order_amount: coupon.min_order_amount,
        max_uses: coupon.max_uses || undefined,
        valid_from: coupon.valid_from.split("T")[0],
        valid_until: coupon.valid_until?.split("T")[0] || "",
        is_active: coupon.is_active,
      });
    } else {
      setEditingCoupon(null);
      setFormData({
        ...defaultFormData,
        code: generateCouponCode(),
      });
    }
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingCoupon(null);
    setFormData(defaultFormData);
  };

  const generateCouponCode = () => {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let code = "";
    for (let i = 0; i < 8; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const payload = {
      ...formData,
      code: formData.code.toUpperCase(),
      company_id: companyId,
      valid_from: formData.valid_from
        ? new Date(formData.valid_from).toISOString()
        : new Date().toISOString(),
      valid_until: formData.valid_until
        ? new Date(formData.valid_until).toISOString()
        : null,
      max_uses: formData.max_uses || null,
    };

    try {
      if (editingCoupon) {
        await updateCoupon.mutateAsync({ id: editingCoupon.id, ...payload });
      } else {
        await createCoupon.mutateAsync(payload);
      }
      handleCloseDialog();
    } catch (error) {
      // Error handled in hooks
    }
  };

  const handleDelete = async (id: string) => {
    await deleteCoupon.mutateAsync(id);
  };

  const handleCopyCode = (code: string, id: string) => {
    navigator.clipboard.writeText(code);
    setCopiedId(id);
    toast.success("Codice copiato!");
    setTimeout(() => setCopiedId(null), 2000);
  };

  const formatDiscount = (coupon: EcommerceCoupon) => {
    if (coupon.discount_type === "percentage") {
      return `${coupon.discount_value}%`;
    }
    return `€${coupon.discount_value.toFixed(2)}`;
  };

  const getCouponStatus = (coupon: EcommerceCoupon) => {
    if (!coupon.is_active) {
      return { label: "Disattivato", variant: "secondary" as const };
    }
    if (coupon.valid_until && new Date(coupon.valid_until) < new Date()) {
      return { label: "Scaduto", variant: "destructive" as const };
    }
    if (coupon.max_uses && coupon.current_uses >= coupon.max_uses) {
      return { label: "Esaurito", variant: "destructive" as const };
    }
    return { label: "Attivo", variant: "default" as const };
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Gestione Coupon</h3>
          <p className="text-sm text-muted-foreground">
            Crea e gestisci i codici sconto per il tuo e-commerce
          </p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => handleOpenDialog()}>
              <Plus className="w-4 h-4 mr-2" />
              Nuovo Coupon
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>
                {editingCoupon ? "Modifica Coupon" : "Nuovo Coupon"}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="code">Codice</Label>
                  <div className="flex gap-2">
                    <Input
                      id="code"
                      value={formData.code}
                      onChange={(e) =>
                        setFormData({ ...formData, code: e.target.value.toUpperCase() })
                      }
                      placeholder="ES: SCONTO10"
                      required
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() =>
                        setFormData({ ...formData, code: generateCouponCode() })
                      }
                    >
                      <Ticket className="w-4 h-4" />
                    </Button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="discount_type">Tipo Sconto</Label>
                  <Select
                    value={formData.discount_type}
                    onValueChange={(value: "percentage" | "fixed") =>
                      setFormData({ ...formData, discount_type: value })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="percentage">Percentuale (%)</SelectItem>
                      <SelectItem value="fixed">Fisso (€)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="discount_value">Valore Sconto</Label>
                  <Input
                    id="discount_value"
                    type="number"
                    min="0"
                    step={formData.discount_type === "percentage" ? "1" : "0.01"}
                    max={formData.discount_type === "percentage" ? "100" : undefined}
                    value={formData.discount_value}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        discount_value: parseFloat(e.target.value) || 0,
                      })
                    }
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="min_order_amount">Ordine Minimo (€)</Label>
                  <Input
                    id="min_order_amount"
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.min_order_amount}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        min_order_amount: parseFloat(e.target.value) || 0,
                      })
                    }
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Descrizione</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  placeholder="Descrizione del coupon..."
                  rows={2}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="valid_from">Valido Da</Label>
                  <Input
                    id="valid_from"
                    type="date"
                    value={formData.valid_from}
                    onChange={(e) =>
                      setFormData({ ...formData, valid_from: e.target.value })
                    }
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="valid_until">Valido Fino A</Label>
                  <Input
                    id="valid_until"
                    type="date"
                    value={formData.valid_until}
                    onChange={(e) =>
                      setFormData({ ...formData, valid_until: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="max_uses">Utilizzi Massimi</Label>
                  <Input
                    id="max_uses"
                    type="number"
                    min="1"
                    value={formData.max_uses || ""}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        max_uses: e.target.value ? parseInt(e.target.value) : undefined,
                      })
                    }
                    placeholder="Illimitato"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Stato</Label>
                  <div className="flex items-center gap-2 h-10">
                    <Switch
                      checked={formData.is_active}
                      onCheckedChange={(checked) =>
                        setFormData({ ...formData, is_active: checked })
                      }
                    />
                    <span className="text-sm">
                      {formData.is_active ? "Attivo" : "Disattivato"}
                    </span>
                  </div>
                </div>
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCloseDialog}
                >
                  Annulla
                </Button>
                <Button
                  type="submit"
                  disabled={createCoupon.isPending || updateCoupon.isPending}
                >
                  {(createCoupon.isPending || updateCoupon.isPending) && (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  )}
                  {editingCoupon ? "Salva Modifiche" : "Crea Coupon"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Coupons Table */}
      <Card>
        <CardContent className="p-0">
          {coupons && coupons.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Codice</TableHead>
                  <TableHead>Sconto</TableHead>
                  <TableHead>Ordine Min.</TableHead>
                  <TableHead>Utilizzi</TableHead>
                  <TableHead>Validità</TableHead>
                  <TableHead>Stato</TableHead>
                  <TableHead className="text-right">Azioni</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {coupons.map((coupon) => {
                  const status = getCouponStatus(coupon);
                  return (
                    <TableRow key={coupon.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <code className="bg-muted px-2 py-1 rounded text-sm font-mono">
                            {coupon.code}
                          </code>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => handleCopyCode(coupon.code, coupon.id)}
                          >
                            {copiedId === coupon.id ? (
                              <Check className="w-3 h-3 text-green-500" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </Button>
                        </div>
                        {coupon.description && (
                          <p className="text-xs text-muted-foreground mt-1">
                            {coupon.description}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="font-medium">
                        {formatDiscount(coupon)}
                      </TableCell>
                      <TableCell>
                        {coupon.min_order_amount > 0
                          ? `€${coupon.min_order_amount.toFixed(2)}`
                          : "-"}
                      </TableCell>
                      <TableCell>
                        {coupon.max_uses
                          ? `${coupon.current_uses}/${coupon.max_uses}`
                          : `${coupon.current_uses}`}
                      </TableCell>
                      <TableCell className="text-sm">
                        <div>
                          Dal{" "}
                          {format(new Date(coupon.valid_from), "dd/MM/yyyy", {
                            locale: it,
                          })}
                        </div>
                        {coupon.valid_until && (
                          <div className="text-muted-foreground">
                            Al{" "}
                            {format(new Date(coupon.valid_until), "dd/MM/yyyy", {
                              locale: it,
                            })}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={status.variant}>{status.label}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleOpenDialog(coupon)}
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="ghost" size="icon">
                                <Trash2 className="w-4 h-4 text-destructive" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>
                                  Eliminare il coupon?
                                </AlertDialogTitle>
                                <AlertDialogDescription>
                                  Questa azione non può essere annullata. Il coupon{" "}
                                  <strong>{coupon.code}</strong> verrà eliminato
                                  permanentemente.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Annulla</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => handleDelete(coupon.id)}
                                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                >
                                  Elimina
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Ticket className="w-12 h-12 text-muted-foreground mb-4" />
              <h4 className="font-medium mb-1">Nessun coupon</h4>
              <p className="text-sm text-muted-foreground mb-4">
                Crea il tuo primo coupon sconto per il tuo e-commerce
              </p>
              <Button onClick={() => handleOpenDialog()}>
                <Plus className="w-4 h-4 mr-2" />
                Crea Coupon
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
