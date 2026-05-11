import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, Pencil, Trash2, PlayCircle, RefreshCw } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import type { PreferredDays } from "@/hooks/useContractServices";
import { useContractServices, useDeleteContractService, ContractService } from "@/hooks/useContractServices";
import { useContractServicePlanning, useGenerateServicePlanning, useUpdateServicePlanning, ServicePlanningFilters } from "@/hooks/useContractServicePlanning";
import { ServiceFormDialog } from "../ServiceFormDialog";
import { GeneratePlanningDialog } from "../GeneratePlanningDialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface ContractPlannedServicesTabProps {
  contractId: string;
  contractStartDate?: string;
  contractEndDate?: string;
}

export function ContractPlannedServicesTab({ 
  contractId, 
  contractStartDate, 
  contractEndDate 
}: ContractPlannedServicesTabProps) {
  const [serviceDialogOpen, setServiceDialogOpen] = useState(false);
  const [generateDialogOpen, setGenerateDialogOpen] = useState(false);
  const [selectedService, setSelectedService] = useState<ContractService | null>(null);
  const [deleteServiceId, setDeleteServiceId] = useState<string | null>(null);

  const [filters, setFilters] = useState<ServicePlanningFilters>({
    executionStatus: "all",
    billingStatus: "all",
  });

  const { data: services = [], isLoading: loadingServices } = useContractServices(contractId);
  const { data: plannings = [], isLoading: loadingPlannings } = useContractServicePlanning(contractId, filters);
  const deleteService = useDeleteContractService();
  const updatePlanning = useUpdateServicePlanning();

  const handleEditService = (service: ContractService) => {
    setSelectedService(service);
    setServiceDialogOpen(true);
  };

  const handleDeleteService = async () => {
    if (deleteServiceId) {
      await deleteService.mutateAsync({ id: deleteServiceId, contractId });
      setDeleteServiceId(null);
    }
  };

  const handleMarkExecuted = async (planningId: string) => {
    const today = new Date();
    await updatePlanning.mutateAsync({
      id: planningId,
      contractId,
      executed_date: format(today, "yyyy-MM-dd"),
      executed_year: today.getFullYear(),
      executed_month: today.getMonth() + 1,
      executed_day: today.getDate(),
      execution_status: "executed",
    });
  };

  const getRecurrenceLabel = (recurrence: string) => {
    const labels: Record<string, string> = {
      daily: "Giornaliero",
      weekly: "Settimanale",
      monthly: "Mensile",
      quarterly: "Trimestrale",
      yearly: "Annuale",
    };
    return labels[recurrence] || recurrence;
  };

  const getPreferredDaysLabel = (days: PreferredDays) => {
    const dayLabels: Record<string, string> = {
      mon: "L", tue: "M", wed: "M", thu: "G", fri: "V", sat: "S", sun: "D", holiday: "F"
    };
    return Object.entries(days)
      .filter(([_, v]) => v)
      .map(([k]) => dayLabels[k])
      .join(", ") || "-";
  };

  const getExecutionStatusBadge = (status: string) => {
    switch (status) {
      case "executed":
        return <Badge variant="default" className="bg-green-500">Eseguito</Badge>;
      case "cancelled":
        return <Badge variant="destructive">Annullato</Badge>;
      default:
        return <Badge variant="secondary">Da eseguire</Badge>;
    }
  };

  const getBillingStatusBadge = (status: string) => {
    switch (status) {
      case "billed":
        return <Badge variant="default" className="bg-blue-500">Fatturato</Badge>;
      case "pending":
        return <Badge variant="outline">In attesa</Badge>;
      case "external":
        return <Badge variant="secondary">Fatt. Esterna</Badge>;
      case "no_charge":
        return <Badge variant="secondary">Nessun add.</Badge>;
      default:
        return <Badge variant="destructive">Da fatturare</Badge>;
    }
  };

  const totalAmount = plannings.reduce((sum, p) => sum + (p.amount || 0), 0);

  return (
    <div className="space-y-6">
      {/* Services Definition Section */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">Servizi</CardTitle>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setGenerateDialogOpen(true)}
              disabled={services.length === 0}
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              Genera Pianificazione
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setSelectedService(null);
                setServiceDialogOpen(true);
              }}
            >
              <Plus className="h-4 w-4 mr-2" />
              Aggiungi Servizio
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">Qtà</TableHead>
                <TableHead>Cod. Servizio</TableHead>
                <TableHead>Cod. Servizio II</TableHead>
                <TableHead>Servizio</TableHead>
                <TableHead>Ricorrenza</TableHead>
                <TableHead>GG pref.</TableHead>
                <TableHead>Tipo fatt.</TableHead>
                <TableHead>Prezzo</TableHead>
                <TableHead className="w-24">Azioni</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loadingServices ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                    Caricamento...
                  </TableCell>
                </TableRow>
              ) : services.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                    Nessun servizio definito
                  </TableCell>
                </TableRow>
              ) : (
                services.map((service) => (
                  <TableRow key={service.id}>
                    <TableCell>{service.quantity}</TableCell>
                    <TableCell className="font-mono">{service.service_code}</TableCell>
                    <TableCell className="font-mono">{service.service_code_2 || "-"}</TableCell>
                    <TableCell>{service.service_name}</TableCell>
                    <TableCell>{getRecurrenceLabel(service.recurrence)}</TableCell>
                    <TableCell>{getPreferredDaysLabel(service.preferred_days)}</TableCell>
                    <TableCell>{service.billing_type}</TableCell>
                    <TableCell>€ {service.unit_price.toFixed(2)}</TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEditService(service)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteServiceId(service.id)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Filters Section */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Planning Period Filters */}
            <div className="space-y-2">
              <Label className="font-medium">Filtri periodo pianificazione</Label>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs text-muted-foreground">Dal</Label>
                  <Input
                    type="date"
                    value={filters.plannedFrom || ""}
                    onChange={(e) => setFilters({ ...filters, plannedFrom: e.target.value })}
                  />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Al</Label>
                  <Input
                    type="date"
                    value={filters.plannedTo || ""}
                    onChange={(e) => setFilters({ ...filters, plannedTo: e.target.value })}
                  />
                </div>
              </div>
            </div>

            {/* Execution Period Filters */}
            <div className="space-y-2">
              <Label className="font-medium">Filtri periodo esecuzione</Label>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs text-muted-foreground">Dal</Label>
                  <Input
                    type="date"
                    value={filters.executedFrom || ""}
                    onChange={(e) => setFilters({ ...filters, executedFrom: e.target.value })}
                  />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Al</Label>
                  <Input
                    type="date"
                    value={filters.executedTo || ""}
                    onChange={(e) => setFilters({ ...filters, executedTo: e.target.value })}
                  />
                </div>
              </div>
            </div>

            {/* Billing Period Filters */}
            <div className="space-y-2">
              <Label className="font-medium">Filtri periodo fatturazione</Label>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs text-muted-foreground">Dal</Label>
                  <Input
                    type="date"
                    value={filters.billingFrom || ""}
                    onChange={(e) => setFilters({ ...filters, billingFrom: e.target.value })}
                  />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Al</Label>
                  <Input
                    type="date"
                    value={filters.billingTo || ""}
                    onChange={(e) => setFilters({ ...filters, billingTo: e.target.value })}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4">
            {/* Execution Status Filter */}
            <div className="space-y-2">
              <Label className="font-medium">Stato esecuzione</Label>
              <RadioGroup
                value={filters.executionStatus}
                onValueChange={(value) => setFilters({ ...filters, executionStatus: value as any })}
                className="flex flex-wrap gap-4"
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="all" id="exec-all" />
                  <Label htmlFor="exec-all">Tutto</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="pending" id="exec-pending" />
                  <Label htmlFor="exec-pending">Da eseguire</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="executed" id="exec-executed" />
                  <Label htmlFor="exec-executed">Eseguiti</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="cancelled" id="exec-cancelled" />
                  <Label htmlFor="exec-cancelled">Annullati</Label>
                </div>
              </RadioGroup>
            </div>

            {/* Billing Status Filter */}
            <div className="space-y-2">
              <Label className="font-medium">Stato fatturazione</Label>
              <RadioGroup
                value={filters.billingStatus}
                onValueChange={(value) => setFilters({ ...filters, billingStatus: value as any })}
                className="flex flex-wrap gap-4"
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="all" id="bill-all" />
                  <Label htmlFor="bill-all">Tutto</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="to_bill" id="bill-to_bill" />
                  <Label htmlFor="bill-to_bill">Da fatturare</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="pending" id="bill-pending" />
                  <Label htmlFor="bill-pending">In attesa</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="billed" id="bill-billed" />
                  <Label htmlFor="bill-billed">Fatturati</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="external" id="bill-external" />
                  <Label htmlFor="bill-external">Fatt. est./Nessun add.</Label>
                </div>
              </RadioGroup>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Planning Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Pianificazione Servizi</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>Servizio</TableHead>
                <TableHead>Macchina</TableHead>
                <TableHead>Matricola</TableHead>
                <TableHead>Pianif. il</TableHead>
                <TableHead>Eseguito</TableHead>
                <TableHead>Cod. Log</TableHead>
                <TableHead>Tipo Log</TableHead>
                <TableHead>Cod. Attività</TableHead>
                <TableHead>Importo</TableHead>
                <TableHead>Note</TableHead>
                <TableHead>Stato Esec.</TableHead>
                <TableHead>Stato Fatt.</TableHead>
                <TableHead className="w-16">Azioni</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loadingPlannings ? (
                <TableRow>
                  <TableCell colSpan={14} className="text-center py-8 text-muted-foreground">
                    Caricamento...
                  </TableCell>
                </TableRow>
              ) : plannings.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={14} className="text-center py-8 text-muted-foreground">
                    Nessuna pianificazione trovata
                  </TableCell>
                </TableRow>
              ) : (
                plannings.map((planning) => (
                  <TableRow key={planning.id}>
                    <TableCell className="font-mono text-xs">{planning.id.slice(0, 8)}</TableCell>
                    <TableCell>{planning.service?.service_name || "-"}</TableCell>
                    <TableCell>{planning.machine?.model || "-"}</TableCell>
                    <TableCell>{planning.machine?.serial_number || "-"}</TableCell>
                    <TableCell>
                      {planning.planned_date
                        ? format(new Date(planning.planned_date), "dd/MM/yyyy", { locale: it })
                        : "-"}
                    </TableCell>
                    <TableCell>
                      {planning.executed_date
                        ? format(new Date(planning.executed_date), "dd/MM/yyyy", { locale: it })
                        : "-"}
                    </TableCell>
                    <TableCell>{planning.log_code || "-"}</TableCell>
                    <TableCell>{planning.log_type || "-"}</TableCell>
                    <TableCell>{planning.activity_code || "-"}</TableCell>
                    <TableCell>€ {(planning.amount || 0).toFixed(2)}</TableCell>
                    <TableCell className="max-w-32 truncate">{planning.notes || "-"}</TableCell>
                    <TableCell>{getExecutionStatusBadge(planning.execution_status)}</TableCell>
                    <TableCell>{getBillingStatusBadge(planning.billing_status)}</TableCell>
                    <TableCell>
                      {planning.execution_status === "pending" && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleMarkExecuted(planning.id)}
                          title="Segna come eseguito"
                        >
                          <PlayCircle className="h-4 w-4 text-green-600" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          {/* Totals */}
          <div className="flex justify-between items-center mt-4 pt-4 border-t">
            <span className="font-medium">Totale: {plannings.length} pianificazioni</span>
            <span className="font-bold text-lg">€ {totalAmount.toFixed(2)}</span>
          </div>
        </CardContent>
      </Card>

      {/* Service Form Dialog */}
      <ServiceFormDialog
        open={serviceDialogOpen}
        onOpenChange={setServiceDialogOpen}
        contractId={contractId}
        service={selectedService}
      />

      {/* Generate Planning Dialog */}
      <GeneratePlanningDialog
        open={generateDialogOpen}
        onOpenChange={setGenerateDialogOpen}
        contractId={contractId}
        services={services}
        contractStartDate={contractStartDate}
        contractEndDate={contractEndDate}
      />

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteServiceId} onOpenChange={() => setDeleteServiceId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare il servizio?</AlertDialogTitle>
            <AlertDialogDescription>
              Questa azione eliminerà anche tutte le pianificazioni associate. L'operazione non può essere annullata.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteService}>Elimina</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
