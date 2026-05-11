import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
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
  Clock, 
  Plus, 
  Gift, 
  CreditCard, 
  ArrowDown, 
  ArrowUp,
  Loader2,
  History
} from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { 
  useCarnetTransactions, 
  useCarnetBalance, 
  useCreateCarnetTransaction,
  type CarnetTransactionType 
} from "@/hooks/useCarnetTransactions";
import { useCarnetPresets } from "@/hooks/useCarnetPresets";
import type { Contract } from "@/hooks/useContracts";

interface CarnetManagerProps {
  contract: Contract;
}

export function CarnetManager({ contract }: CarnetManagerProps) {
  const { data: transactions = [], isLoading: loadingTransactions } = useCarnetTransactions(contract.id);
  const { data: balance } = useCarnetBalance(contract.id);
  const { data: presets = [] } = useCarnetPresets();
  const createTransaction = useCreateCarnetTransaction();
  
  const [rechargeDialogOpen, setRechargeDialogOpen] = useState(false);
  const [rechargeType, setRechargeType] = useState<"recharge_paid" | "recharge_free">("recharge_paid");
  const [rechargeHours, setRechargeHours] = useState(0);
  const [rechargeDescription, setRechargeDescription] = useState("");

  const handleRecharge = async () => {
    if (rechargeHours <= 0) return;

    await createTransaction.mutateAsync({
      contract_id: contract.id,
      transaction_type: rechargeType,
      hours: rechargeHours,
      description: rechargeDescription || (rechargeType === "recharge_paid" ? "Ricarica a pagamento" : "Ricarica omaggio"),
    });

    setRechargeDialogOpen(false);
    setRechargeHours(0);
    setRechargeDescription("");
  };

  const getTransactionIcon = (type: CarnetTransactionType) => {
    switch (type) {
      case "initial":
        return <Clock className="h-4 w-4 text-blue-500" />;
      case "recharge_paid":
        return <CreditCard className="h-4 w-4 text-green-500" />;
      case "recharge_free":
        return <Gift className="h-4 w-4 text-purple-500" />;
      case "usage":
        return <ArrowDown className="h-4 w-4 text-red-500" />;
      default:
        return <History className="h-4 w-4" />;
    }
  };

  const getTransactionLabel = (type: CarnetTransactionType) => {
    switch (type) {
      case "initial":
        return "Carico iniziale";
      case "recharge_paid":
        return "Ricarica pagata";
      case "recharge_free":
        return "Ricarica omaggio";
      case "usage":
        return "Utilizzo";
      default:
        return type;
    }
  };

  const percentageUsed = balance ? ((balance.used / balance.total) * 100) : 0;

  return (
    <div className="space-y-4">
      {/* Balance Card */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Saldo Carnet
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-3xl font-bold text-primary">
                {balance?.remaining || 0}h
              </div>
              <div className="text-sm text-muted-foreground">
                ore disponibili su {balance?.total || 0}h totali
              </div>
            </div>
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => {
                  setRechargeType("recharge_free");
                  setRechargeDialogOpen(true);
                }}
              >
                <Gift className="h-4 w-4 mr-1" />
                Omaggio
              </Button>
              <Button 
                size="sm"
                onClick={() => {
                  setRechargeType("recharge_paid");
                  setRechargeDialogOpen(true);
                }}
              >
                <Plus className="h-4 w-4 mr-1" />
                Ricarica
              </Button>
            </div>
          </div>

          {/* Progress bar */}
          <div className="w-full bg-muted rounded-full h-2.5">
            <div 
              className="bg-primary h-2.5 rounded-full transition-all" 
              style={{ width: `${Math.min(100, 100 - percentageUsed)}%` }}
            />
          </div>
          <div className="flex justify-between text-xs text-muted-foreground mt-1">
            <span>Utilizzate: {balance?.used || 0}h</span>
            <span>Disponibili: {balance?.remaining || 0}h</span>
          </div>

          {contract.carnet_hourly_rate === 0 ? (
            <div className="mt-3 text-sm flex items-center gap-1.5 flex-wrap">
              <Badge variant="outline" className="text-xs text-green-600 border-green-300">
                OMAGGIO
              </Badge>
              {(() => {
                const preset = presets.find(p => p.hours === (balance?.total || 0));
                if (!preset) return null;
                const realRate = preset.price / preset.hours;
                return (
                  <span className="text-muted-foreground">
                    Tariffa: <strong>€{realRate.toFixed(2)}/h</strong> · Valore: <strong>€{preset.price.toFixed(2)}</strong>
                  </span>
                );
              })()}
            </div>
          ) : contract.carnet_hourly_rate > 0 ? (
            <div className="mt-3 text-sm text-muted-foreground">
              Tariffa oraria: <strong>€{contract.carnet_hourly_rate.toFixed(2)}</strong>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Transaction History */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <History className="h-5 w-5" />
            Storico Transazioni
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loadingTransactions ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : transactions.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              Nessuna transazione registrata
            </div>
          ) : (
            <ScrollArea className="h-[300px]">
              <div className="space-y-3">
                {transactions.map((t) => (
                  <div 
                    key={t.id} 
                    className="flex items-center justify-between p-3 bg-muted/50 rounded-lg"
                  >
                    <div className="flex items-center gap-3">
                      {getTransactionIcon(t.transaction_type)}
                      <div>
                        <div className="font-medium text-sm flex items-center gap-1.5">
                          {getTransactionLabel(t.transaction_type)}
                          {t.is_gift && (
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 text-green-600 border-green-300">
                              OMAGGIO
                              {(() => {
                                const preset = presets.find(p => p.hours === Math.abs(t.hours));
                                return preset ? ` (€${preset.price.toFixed(2)})` : "";
                              })()}
                            </Badge>
                          )}
                        </div>
                        {t.description && (
                          <div className="text-xs text-muted-foreground">
                            {t.description}
                          </div>
                        )}
                        <div className="text-xs text-muted-foreground">
                          {format(new Date(t.created_at), "dd/MM/yyyy HH:mm", { locale: it })}
                        </div>
                      </div>
                    </div>
                    <Badge 
                      variant={t.transaction_type === "usage" ? "destructive" : "default"}
                      className="font-mono"
                    >
                      {t.transaction_type === "usage" ? "-" : "+"}{Math.abs(t.hours)}h
                    </Badge>
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      {/* Recharge Dialog */}
      <Dialog open={rechargeDialogOpen} onOpenChange={setRechargeDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {rechargeType === "recharge_paid" ? (
                <>
                  <CreditCard className="h-5 w-5" />
                  Ricarica a Pagamento
                </>
              ) : (
                <>
                  <Gift className="h-5 w-5" />
                  Ricarica Omaggio
                </>
              )}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Tipo Ricarica</Label>
              <Select
                value={rechargeType}
                onValueChange={(v) => setRechargeType(v as "recharge_paid" | "recharge_free")}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="recharge_paid">
                    <div className="flex items-center gap-2">
                      <CreditCard className="h-4 w-4" />
                      A Pagamento
                    </div>
                  </SelectItem>
                  <SelectItem value="recharge_free">
                    <div className="flex items-center gap-2">
                      <Gift className="h-4 w-4" />
                      Omaggio
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Ore da aggiungere *</Label>
              <Input
                type="number"
                step="0.5"
                min="0.5"
                value={rechargeHours || ""}
                onChange={(e) => setRechargeHours(parseFloat(e.target.value) || 0)}
                placeholder="Es. 10"
              />
            </div>

            <div className="space-y-2">
              <Label>Descrizione (opzionale)</Label>
              <Input
                value={rechargeDescription}
                onChange={(e) => setRechargeDescription(e.target.value)}
                placeholder="Es. Ricarica annuale"
              />
            </div>

            {rechargeHours > 0 && contract.carnet_hourly_rate > 0 && rechargeType === "recharge_paid" && (
              <div className="bg-muted p-3 rounded-lg text-sm">
                <div className="flex justify-between">
                  <span>Valore ricarica:</span>
                  <span className="font-semibold">
                    €{(rechargeHours * contract.carnet_hourly_rate).toFixed(2)}
                  </span>
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setRechargeDialogOpen(false)}>
              Annulla
            </Button>
            <Button 
              onClick={handleRecharge} 
              disabled={rechargeHours <= 0 || createTransaction.isPending}
            >
              {createTransaction.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <ArrowUp className="h-4 w-4 mr-2" />
              )}
              Aggiungi {rechargeHours}h
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
