import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { 
  Plus, 
  CreditCard, 
  Building2, 
  Trash2, 
  Star, 
  StarOff,
  ShoppingCart,
  Pencil,
  Banknote,
  Wallet,
  Receipt
} from "lucide-react";

interface ClientPaymentMethodsTabProps {
  clientId: string;
  companyId?: string;
}

interface PaymentMethod {
  id: string;
  client_id: string;
  payment_type: string;
  bank_name: string | null;
  iban: string | null;
  bic_swift: string | null;
  account_holder: string | null;
  stripe_card_last4: string | null;
  stripe_card_brand: string | null;
  default_payment_terms: string | null;
  is_default: boolean;
  is_ecommerce_default: boolean;
  is_active: boolean;
  sync_to_ecommerce: boolean;
  ecommerce_enabled: boolean;
  ecommerce_max_order_amount: number | null;
  ecommerce_requires_approval: boolean;
  label: string | null;
  notes: string | null;
  created_at: string;
}

const PAYMENT_TYPES = [
  { value: "bonifico", label: "Bonifico Bancario", icon: Building2 },
  { value: "riba", label: "Ri.Ba.", icon: Receipt },
  { value: "rid", label: "RID/SDD", icon: Banknote },
  { value: "contanti", label: "Contanti", icon: Wallet },
  { value: "assegno", label: "Assegno", icon: Receipt },
  { value: "carta", label: "Carta di Credito", icon: CreditCard },
  { value: "stripe", label: "Stripe", icon: CreditCard },
  { value: "paypal", label: "PayPal", icon: Wallet },
  { value: "altro", label: "Altro", icon: Wallet },
];

const PAYMENT_TERMS = [
  { value: "pronta_cassa", label: "Pronta Cassa" },
  { value: "30gg_df", label: "30gg d.f." },
  { value: "30gg_fm", label: "30gg f.m." },
  { value: "60gg_df", label: "60gg d.f." },
  { value: "60gg_fm", label: "60gg f.m." },
  { value: "90gg_df", label: "90gg d.f." },
  { value: "90gg_fm", label: "90gg f.m." },
  { value: "120gg_df", label: "120gg d.f." },
];

export function ClientPaymentMethodsTab({ clientId, companyId }: ClientPaymentMethodsTabProps) {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingMethod, setEditingMethod] = useState<PaymentMethod | null>(null);
  const [formData, setFormData] = useState({
    payment_type: "bonifico",
    bank_name: "",
    iban: "",
    bic_swift: "",
    account_holder: "",
    default_payment_terms: "",
    label: "",
    notes: "",
    is_default: false,
    is_ecommerce_default: false,
    sync_to_ecommerce: false,
    ecommerce_enabled: false,
    ecommerce_max_order_amount: "",
    ecommerce_requires_approval: false,
  });

  const { data: paymentMethods, isLoading } = useQuery({
    queryKey: ["client-payment-methods", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("client_payment_methods")
        .select("*")
        .eq("client_id", clientId)
        .order("is_default", { ascending: false })
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as PaymentMethod[];
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const { error } = await supabase.from("client_payment_methods").insert({
        client_id: clientId,
        company_id: companyId || null,
        payment_type: data.payment_type,
        bank_name: data.bank_name || null,
        iban: data.iban || null,
        bic_swift: data.bic_swift || null,
        account_holder: data.account_holder || null,
        default_payment_terms: data.default_payment_terms || null,
        label: data.label || null,
        notes: data.notes || null,
        is_default: data.is_default,
        is_ecommerce_default: data.is_ecommerce_default,
        sync_to_ecommerce: data.sync_to_ecommerce,
        ecommerce_enabled: data.ecommerce_enabled,
        ecommerce_max_order_amount: data.ecommerce_max_order_amount ? parseFloat(data.ecommerce_max_order_amount) : null,
        ecommerce_requires_approval: data.ecommerce_requires_approval,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-payment-methods", clientId] });
      toast.success("Metodo di pagamento aggiunto");
      setDialogOpen(false);
      resetForm();
    },
    onError: (error: any) => {
      toast.error(error.message || "Errore durante il salvataggio");
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<typeof formData> }) => {
      const updateData: any = { ...data };
      if (data.ecommerce_max_order_amount !== undefined) {
        updateData.ecommerce_max_order_amount = data.ecommerce_max_order_amount 
          ? parseFloat(data.ecommerce_max_order_amount as string) 
          : null;
      }
      const { error } = await supabase
        .from("client_payment_methods")
        .update(updateData)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-payment-methods", clientId] });
      toast.success("Metodo di pagamento aggiornato");
      setDialogOpen(false);
      setEditingMethod(null);
      resetForm();
    },
    onError: (error: any) => {
      toast.error(error.message || "Errore durante l'aggiornamento");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("client_payment_methods")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-payment-methods", clientId] });
      toast.success("Metodo di pagamento eliminato");
    },
    onError: (error: any) => {
      toast.error(error.message || "Errore durante l'eliminazione");
    },
  });

  const setDefaultMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("client_payment_methods")
        .update({ is_default: true })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-payment-methods", clientId] });
      toast.success("Metodo di pagamento predefinito aggiornato");
    },
  });

  const toggleEcommerceMutation = useMutation({
    mutationFn: async ({ id, field, value }: { id: string; field: string; value: boolean }) => {
      const { error } = await supabase
        .from("client_payment_methods")
        .update({ [field]: value })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-payment-methods", clientId] });
    },
  });

  const resetForm = () => {
    setFormData({
      payment_type: "bonifico",
      bank_name: "",
      iban: "",
      bic_swift: "",
      account_holder: "",
      default_payment_terms: "",
      label: "",
      notes: "",
      is_default: false,
      is_ecommerce_default: false,
      sync_to_ecommerce: false,
      ecommerce_enabled: false,
      ecommerce_max_order_amount: "",
      ecommerce_requires_approval: false,
    });
  };

  const openEditDialog = (method: PaymentMethod) => {
    setEditingMethod(method);
    setFormData({
      payment_type: method.payment_type,
      bank_name: method.bank_name || "",
      iban: method.iban || "",
      bic_swift: method.bic_swift || "",
      account_holder: method.account_holder || "",
      default_payment_terms: method.default_payment_terms || "",
      label: method.label || "",
      notes: method.notes || "",
      is_default: method.is_default,
      is_ecommerce_default: method.is_ecommerce_default,
      sync_to_ecommerce: method.sync_to_ecommerce,
      ecommerce_enabled: method.ecommerce_enabled,
      ecommerce_max_order_amount: method.ecommerce_max_order_amount?.toString() || "",
      ecommerce_requires_approval: method.ecommerce_requires_approval,
    });
    setDialogOpen(true);
  };

  const setEcommerceDefaultMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("client_payment_methods")
        .update({ is_ecommerce_default: true })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-payment-methods", clientId] });
      toast.success("Metodo predefinito e-commerce aggiornato");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingMethod) {
      updateMutation.mutate({ id: editingMethod.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const getPaymentTypeInfo = (type: string) => {
    return PAYMENT_TYPES.find((t) => t.value === type) || PAYMENT_TYPES[PAYMENT_TYPES.length - 1];
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Metodi di Pagamento</h3>
          <p className="text-sm text-muted-foreground">
            Gestisci i metodi di pagamento del cliente e le preferenze e-commerce
          </p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) {
            setEditingMethod(null);
            resetForm();
          }
        }}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Aggiungi Metodo
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingMethod ? "Modifica Metodo di Pagamento" : "Nuovo Metodo di Pagamento"}
              </DialogTitle>
              <DialogDescription>
                Configura i dettagli del metodo di pagamento
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Tipo</Label>
                  <Select
                    value={formData.payment_type}
                    onValueChange={(v) => setFormData((prev) => ({ ...prev, payment_type: v }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PAYMENT_TYPES.map((type) => (
                        <SelectItem key={type.value} value={type.value}>
                          <div className="flex items-center gap-2">
                            <type.icon className="h-4 w-4" />
                            {type.label}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Etichetta</Label>
                  <Input
                    placeholder="es: Conto principale"
                    value={formData.label}
                    onChange={(e) => setFormData((prev) => ({ ...prev, label: e.target.value }))}
                  />
                </div>
              </div>

              {["bonifico", "riba", "rid"].includes(formData.payment_type) && (
                <>
                  <div className="space-y-2">
                    <Label>Nome Banca</Label>
                    <Input
                      placeholder="es: Intesa Sanpaolo"
                      value={formData.bank_name}
                      onChange={(e) => setFormData((prev) => ({ ...prev, bank_name: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>IBAN</Label>
                    <Input
                      placeholder="IT60X0542811101000000123456"
                      value={formData.iban}
                      onChange={(e) => setFormData((prev) => ({ ...prev, iban: e.target.value.toUpperCase() }))}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>BIC/SWIFT</Label>
                      <Input
                        placeholder="BCITITMM"
                        value={formData.bic_swift}
                        onChange={(e) => setFormData((prev) => ({ ...prev, bic_swift: e.target.value.toUpperCase() }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Intestatario</Label>
                      <Input
                        placeholder="Ragione sociale"
                        value={formData.account_holder}
                        onChange={(e) => setFormData((prev) => ({ ...prev, account_holder: e.target.value }))}
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="space-y-2">
                <Label>Termini di Pagamento Predefiniti</Label>
                <Select
                  value={formData.default_payment_terms}
                  onValueChange={(v) => setFormData((prev) => ({ ...prev, default_payment_terms: v }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Seleziona termini" />
                  </SelectTrigger>
                  <SelectContent>
                    {PAYMENT_TERMS.map((term) => (
                      <SelectItem key={term.value} value={term.value}>
                        {term.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center justify-between py-2 border-t">
                <div>
                  <Label>Metodo Predefinito CRM</Label>
                  <p className="text-xs text-muted-foreground">
                    Usa come metodo predefinito per fatture e contratti
                  </p>
                </div>
                <Switch
                  checked={formData.is_default}
                  onCheckedChange={(v) => setFormData((prev) => ({ ...prev, is_default: v }))}
                />
              </div>

              <div className="border rounded-lg p-4 space-y-4 bg-muted/30">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <ShoppingCart className="h-4 w-4" />
                  Impostazioni E-commerce
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <Label>Sincronizza con E-commerce</Label>
                    <p className="text-xs text-muted-foreground">
                      Rendi questo metodo visibile nell'e-commerce
                    </p>
                  </div>
                  <Switch
                    checked={formData.sync_to_ecommerce}
                    onCheckedChange={(v) => setFormData((prev) => ({ ...prev, sync_to_ecommerce: v }))}
                  />
                </div>

                {formData.sync_to_ecommerce && (
                  <>
                    <div className="flex items-center justify-between">
                      <div>
                        <Label>Predefinito E-commerce</Label>
                        <p className="text-xs text-muted-foreground">
                          Usa come metodo predefinito negli ordini online
                        </p>
                      </div>
                      <Switch
                        checked={formData.is_ecommerce_default}
                        onCheckedChange={(v) => setFormData((prev) => ({ ...prev, is_ecommerce_default: v }))}
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <Label>Abilita per Ordini Online</Label>
                        <p className="text-xs text-muted-foreground">
                          Il cliente può usare questo metodo per pagare
                        </p>
                      </div>
                      <Switch
                        checked={formData.ecommerce_enabled}
                        onCheckedChange={(v) => setFormData((prev) => ({ ...prev, ecommerce_enabled: v }))}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Limite Importo Ordine (€)</Label>
                      <Input
                        type="number"
                        placeholder="Nessun limite"
                        value={formData.ecommerce_max_order_amount}
                        onChange={(e) => setFormData((prev) => ({ ...prev, ecommerce_max_order_amount: e.target.value }))}
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <Label>Richiedi Approvazione</Label>
                        <p className="text-xs text-muted-foreground">
                          Gli ordini richiedono approvazione manuale
                        </p>
                      </div>
                      <Switch
                        checked={formData.ecommerce_requires_approval}
                        onCheckedChange={(v) => setFormData((prev) => ({ ...prev, ecommerce_requires_approval: v }))}
                      />
                    </div>
                  </>
                )}
              </div>

              <div className="space-y-2">
                <Label>Note</Label>
                <Input
                  placeholder="Note aggiuntive..."
                  value={formData.notes}
                  onChange={(e) => setFormData((prev) => ({ ...prev, notes: e.target.value }))}
                />
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                  Annulla
                </Button>
                <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                  {editingMethod ? "Salva Modifiche" : "Aggiungi"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {paymentMethods?.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            <CreditCard className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>Nessun metodo di pagamento configurato</p>
            <p className="text-sm">Aggiungi un metodo di pagamento per questo cliente</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {paymentMethods?.map((method) => {
            const typeInfo = getPaymentTypeInfo(method.payment_type);
            const Icon = typeInfo.icon;

            return (
              <Card key={method.id} className={method.is_default || method.is_ecommerce_default ? "ring-2 ring-primary" : ""}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-primary/10 rounded-lg">
                        <Icon className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <CardTitle className="text-base flex items-center gap-2 flex-wrap">
                          {method.label || typeInfo.label}
                          {method.is_default && (
                            <Badge variant="default" className="text-xs">
                              <Star className="h-3 w-3 mr-1" />
                              CRM
                            </Badge>
                          )}
                          {method.is_ecommerce_default && (
                            <Badge variant="secondary" className="text-xs">
                              <ShoppingCart className="h-3 w-3 mr-1" />
                              E-commerce
                            </Badge>
                          )}
                        </CardTitle>
                        <CardDescription>{typeInfo.label}</CardDescription>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      {!method.is_default && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDefaultMutation.mutate(method.id)}
                          title="Imposta come predefinito CRM"
                        >
                          <StarOff className="h-4 w-4" />
                        </Button>
                      )}
                      {method.sync_to_ecommerce && !method.is_ecommerce_default && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setEcommerceDefaultMutation.mutate(method.id)}
                          title="Imposta come predefinito e-commerce"
                        >
                          <ShoppingCart className="h-4 w-4" />
                        </Button>
                      )}
                      <Button variant="ghost" size="icon" onClick={() => openEditDialog(method)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive"
                        onClick={() => {
                          if (confirm("Eliminare questo metodo di pagamento?")) {
                            deleteMutation.mutate(method.id);
                          }
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {method.iban && (
                    <div className="text-sm">
                      <span className="text-muted-foreground">IBAN:</span>{" "}
                      <span className="font-mono">{method.iban}</span>
                    </div>
                  )}
                  {method.bank_name && (
                    <div className="text-sm">
                      <span className="text-muted-foreground">Banca:</span> {method.bank_name}
                    </div>
                  )}
                  {method.default_payment_terms && (
                    <div className="text-sm">
                      <span className="text-muted-foreground">Termini:</span>{" "}
                      {PAYMENT_TERMS.find((t) => t.value === method.default_payment_terms)?.label || method.default_payment_terms}
                    </div>
                  )}

                  <div className="flex items-center gap-4 pt-2 border-t">
                    <div className="flex items-center gap-2">
                      <Switch
                        id={`sync-${method.id}`}
                        checked={method.sync_to_ecommerce}
                        onCheckedChange={(v) =>
                          toggleEcommerceMutation.mutate({ id: method.id, field: "sync_to_ecommerce", value: v })
                        }
                      />
                      <Label htmlFor={`sync-${method.id}`} className="text-sm cursor-pointer">
                        Sincronizza E-commerce
                      </Label>
                    </div>

                    {method.sync_to_ecommerce && (
                      <div className="flex items-center gap-2">
                        <Switch
                          id={`enabled-${method.id}`}
                          checked={method.ecommerce_enabled}
                          onCheckedChange={(v) =>
                            toggleEcommerceMutation.mutate({ id: method.id, field: "ecommerce_enabled", value: v })
                          }
                        />
                        <Label htmlFor={`enabled-${method.id}`} className="text-sm cursor-pointer">
                          Attivo
                        </Label>
                      </div>
                    )}

                    {method.sync_to_ecommerce && method.ecommerce_max_order_amount && (
                      <Badge variant="outline" className="text-xs">
                        Max €{method.ecommerce_max_order_amount.toLocaleString("it-IT")}
                      </Badge>
                    )}

                    {method.ecommerce_requires_approval && (
                      <Badge variant="secondary" className="text-xs">
                        Richiede approvazione
                      </Badge>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
