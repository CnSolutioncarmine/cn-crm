import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { 
  Package, 
  MoreVertical, 
  Check, 
  Truck, 
  PackageCheck,
  X,
  AlertTriangle,
  Clock,
  RefreshCw
} from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { it } from "date-fns/locale";
import {
  useTonerOrders,
  useTonerOrderStats,
  useApproveTonerOrder,
  useMarkOrderShipped,
  useMarkOrderDelivered,
  useCancelTonerOrder,
} from "@/hooks/useTonerOrders";
import { Loader2 } from "lucide-react";

const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline"; icon: React.ReactNode }> = {
  pending: { label: "In attesa", variant: "secondary", icon: <Clock className="h-3 w-3" /> },
  approved: { label: "Approvato", variant: "default", icon: <Check className="h-3 w-3" /> },
  ordered: { label: "Ordinato", variant: "default", icon: <Package className="h-3 w-3" /> },
  shipped: { label: "Spedito", variant: "default", icon: <Truck className="h-3 w-3" /> },
  delivered: { label: "Consegnato", variant: "outline", icon: <PackageCheck className="h-3 w-3" /> },
  cancelled: { label: "Annullato", variant: "destructive", icon: <X className="h-3 w-3" /> },
};

const priorityConfig: Record<string, { label: string; color: string }> = {
  low: { label: "Bassa", color: "text-muted-foreground" },
  normal: { label: "Normale", color: "text-foreground" },
  high: { label: "Alta", color: "text-amber-600" },
  critical: { label: "Critica", color: "text-destructive" },
};

const supplyTypeLabels: Record<string, string> = {
  toner_black: "Toner Nero",
  toner_cyan: "Toner Ciano",
  toner_magenta: "Toner Magenta",
  toner_yellow: "Toner Giallo",
  drum_black: "Tamburo Nero",
  drum_cyan: "Tamburo Ciano",
  drum_magenta: "Tamburo Magenta",
  drum_yellow: "Tamburo Giallo",
  fuser_unit: "Fusore",
  transfer_belt: "Cinghia Transfer",
  waste_toner: "Vaschetta Recupero",
  maintenance_kit: "Kit Manutenzione",
};

export function TonerOrdersTab() {
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const { data: orders, isLoading, refetch } = useTonerOrders(statusFilter);
  const { data: stats } = useTonerOrderStats();
  const approveOrder = useApproveTonerOrder();
  const markShipped = useMarkOrderShipped();
  const markDelivered = useMarkOrderDelivered();
  const cancelOrder = useCancelTonerOrder();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-900/30">
                <Clock className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">In Attesa</p>
                <p className="text-2xl font-bold">{stats?.pending || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Package className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Ordinati</p>
                <p className="text-2xl font-bold">{(stats?.approved || 0) + (stats?.ordered || 0)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/30">
                <Truck className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">In Spedizione</p>
                <p className="text-2xl font-bold">{stats?.shipped || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className={stats?.critical ? "border-destructive" : ""}>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-destructive/10">
                <AlertTriangle className="h-5 w-5 text-destructive" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Critici</p>
                <p className="text-2xl font-bold text-destructive">{stats?.critical || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters and Table */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">Ordini Consumabili</CardTitle>
            <div className="flex items-center gap-2">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="Stato" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tutti</SelectItem>
                  <SelectItem value="pending">In attesa</SelectItem>
                  <SelectItem value="approved">Approvati</SelectItem>
                  <SelectItem value="shipped">Spediti</SelectItem>
                  <SelectItem value="delivered">Consegnati</SelectItem>
                </SelectContent>
              </Select>
              <Button variant="outline" size="icon" onClick={() => refetch()}>
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {orders && orders.length > 0 ? (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Consumabile</TableHead>
                    <TableHead>Macchina</TableHead>
                    <TableHead>Cliente</TableHead>
                    <TableHead>Livello</TableHead>
                    <TableHead>Priorità</TableHead>
                    <TableHead>Stato</TableHead>
                    <TableHead>Data</TableHead>
                    <TableHead className="w-[50px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orders.map((order) => {
                    const status = statusConfig[order.status] || statusConfig.pending;
                    const priority = priorityConfig[order.priority] || priorityConfig.normal;

                    return (
                      <TableRow key={order.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">
                              {supplyTypeLabels[order.supply_type] || order.supply_type}
                            </p>
                            {order.auto_generated && (
                              <Badge variant="outline" className="text-xs mt-1">
                                Auto
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div>
                            <p className="font-medium">
                              {order.machine?.brand} {order.machine?.model}
                            </p>
                            <p className="text-xs text-muted-foreground font-mono">
                              {order.machine?.serial_number}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>
                          {order.client?.company_name || "-"}
                        </TableCell>
                        <TableCell>
                          {order.current_level !== null && (
                            <div className="flex items-center gap-2">
                              <div className="w-16 h-2 bg-muted rounded-full overflow-hidden">
                                <div 
                                  className={`h-full ${order.current_level < 10 ? "bg-destructive" : order.current_level < 20 ? "bg-amber-500" : "bg-primary"}`}
                                  style={{ width: `${order.current_level}%` }}
                                />
                              </div>
                              <span className="text-sm">{order.current_level}%</span>
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          <span className={`font-medium ${priority.color}`}>
                            {priority.label}
                          </span>
                        </TableCell>
                        <TableCell>
                          <Badge variant={status.variant} className="gap-1">
                            {status.icon}
                            {status.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {formatDistanceToNow(new Date(order.created_at), { 
                            addSuffix: true, 
                            locale: it 
                          })}
                        </TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon">
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {order.status === "pending" && (
                                <DropdownMenuItem
                                  onClick={() => approveOrder.mutate(order.id)}
                                >
                                  <Check className="h-4 w-4 mr-2" />
                                  Approva
                                </DropdownMenuItem>
                              )}
                              {(order.status === "approved" || order.status === "ordered") && (
                                <DropdownMenuItem
                                  onClick={() => markShipped.mutate(order.id)}
                                >
                                  <Truck className="h-4 w-4 mr-2" />
                                  Segna Spedito
                                </DropdownMenuItem>
                              )}
                              {order.status === "shipped" && (
                                <DropdownMenuItem
                                  onClick={() => markDelivered.mutate(order.id)}
                                >
                                  <PackageCheck className="h-4 w-4 mr-2" />
                                  Segna Consegnato
                                </DropdownMenuItem>
                              )}
                              {order.status !== "cancelled" && order.status !== "delivered" && (
                                <AlertDialog>
                                  <AlertDialogTrigger asChild>
                                    <DropdownMenuItem
                                      onSelect={(e) => e.preventDefault()}
                                      className="text-destructive"
                                    >
                                      <X className="h-4 w-4 mr-2" />
                                      Annulla
                                    </DropdownMenuItem>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader>
                                      <AlertDialogTitle>Annullare l'ordine?</AlertDialogTitle>
                                      <AlertDialogDescription>
                                        Questa azione non può essere annullata.
                                      </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel>No</AlertDialogCancel>
                                      <AlertDialogAction
                                        onClick={() => cancelOrder.mutate(order.id)}
                                      >
                                        Sì, annulla
                                      </AlertDialogAction>
                                    </AlertDialogFooter>
                                  </AlertDialogContent>
                                </AlertDialog>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>Nessun ordine trovato</p>
              <p className="text-sm">Gli ordini verranno creati automaticamente quando i consumabili sono in esaurimento</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
