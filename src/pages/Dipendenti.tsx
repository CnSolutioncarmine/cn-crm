import { useState, useMemo } from "react";
import { useEmployees, useDeleteEmployee, Employee } from "@/hooks/useEmployees";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { EmployeeFormDialog } from "@/components/hr/EmployeeFormDialog";
import { EmployeeInviteDialog } from "@/components/hr/EmployeeInviteDialog";
import { QuickTechnicianDialog } from "@/components/hr/QuickTechnicianDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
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
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerFooter,
} from "@/components/ui/drawer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { 
  Plus, 
  Search, 
  MoreHorizontal, 
  Pencil, 
  Trash2, 
  Users,
  UserCheck,
  UserX,
  Briefcase,
  Phone,
  Mail,
  Filter,
  FileText,
  UserPlus,
  KeyRound,
  Wrench,
  Clock
} from "lucide-react";
import { PayslipsUploadDialog } from "@/components/hr/PayslipsUploadDialog";
import { PayslipsBatchUploadDialog } from "@/components/hr/PayslipsBatchUploadDialog";
import { useIsMobile } from "@/hooks/use-mobile";
import { useIsCompact } from "@/hooks/use-tablet";

const defaultStatus = { label: "Sconosciuto", variant: "secondary" as const, className: "bg-muted text-muted-foreground border-border" };
const defaultRole = { label: "Altro", className: "bg-muted text-muted-foreground border-border" };

const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive"; className: string }> = {
  attivo: { label: "Attivo", variant: "default", className: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" },
  sospeso: { label: "Sospeso", variant: "secondary", className: "bg-amber-500/10 text-amber-500 border-amber-500/20" },
  cessato: { label: "Cessato", variant: "destructive", className: "bg-red-500/10 text-red-500 border-red-500/20" },
};

const roleConfig: Record<string, { label: string; className: string }> = {
  ufficio: { label: "Ufficio", className: "bg-blue-500/10 text-blue-500 border-blue-500/20" },
  commerciale: { label: "Commerciale", className: "bg-purple-500/10 text-purple-500 border-purple-500/20" },
  responsabile_commerciale: { label: "Resp. Commerciale", className: "bg-indigo-500/10 text-indigo-500 border-indigo-500/20" },
  tecnico: { label: "Tecnico", className: "bg-orange-500/10 text-orange-500 border-orange-500/20" },
  direzione: { label: "Direzione", className: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" },
  responsabile_tecnico: { label: "Resp. Tecnico", className: "bg-teal-500/10 text-teal-500 border-teal-500/20" },
};

const typeConfig = {
  dipendente: "Dipendente",
  collaboratore: "Collaboratore",
  tecnico_esterno: "Tecnico Esterno",
};

export default function Dipendenti() {
  const isMobile = useIsMobile();
  const isCompact = useIsCompact();
  const { data: employees, isLoading } = useEmployees();
  const deleteEmployee = useDeleteEmployee();

  // Fetch last sign-in dates for employees with user accounts
  const userIds = useMemo(() => 
    employees?.filter(e => e.user_id).map(e => e.user_id as string) || [], 
    [employees]
  );

  const { data: lastSignInMap } = useQuery({
    queryKey: ["employees-last-sign-in", userIds],
    queryFn: async () => {
      if (userIds.length === 0) return {};
      const { data, error } = await supabase.rpc("get_employees_last_sign_in", {
        employee_user_ids: userIds,
      });
      if (error) throw error;
      const map: Record<string, string | null> = {};
      data?.forEach((row: { user_id: string; last_sign_in_at: string | null }) => {
        map[row.user_id] = row.last_sign_in_at;
      });
      return map;
    },
    enabled: userIds.length > 0,
  });

  const formatLastAccess = (employee: Employee) => {
    if (!employee.user_id || !lastSignInMap?.[employee.user_id]) return null;
    const date = new Date(lastSignInMap[employee.user_id]!);
    return date.toLocaleString("it-IT", {
      day: "2-digit", month: "2-digit", year: "numeric",
      hour: "2-digit", minute: "2-digit",
    });
  };
  
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [employeeToDelete, setEmployeeToDelete] = useState<Employee | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [showFilters, setShowFilters] = useState(false);
  const [payslipDialogOpen, setPayslipDialogOpen] = useState(false);
  const [employeeForPayslip, setEmployeeForPayslip] = useState<Employee | null>(null);
  const [batchPayslipOpen, setBatchPayslipOpen] = useState(false);
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [employeeToInvite, setEmployeeToInvite] = useState<Employee | null>(null);
  const [quickTechDialogOpen, setQuickTechDialogOpen] = useState(false);

  const handleInvite = (employee: Employee) => {
    setEmployeeToInvite(employee);
    setInviteDialogOpen(true);
  };

  const handleUploadPayslip = (employee: Employee) => {
    setEmployeeForPayslip(employee);
    setPayslipDialogOpen(true);
  };

  const filteredEmployees = employees?.filter((emp) => {
    const matchesSearch = 
      `${emp.first_name} ${emp.last_name}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
      emp.fiscal_code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      emp.work_email?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = statusFilter === "all" || emp.status === statusFilter;
    const matchesRole = roleFilter === "all" || emp.company_role === roleFilter;
    
    return matchesSearch && matchesStatus && matchesRole;
  }) || [];

  const stats = {
    total: employees?.length || 0,
    attivi: employees?.filter(e => e.status === "attivo").length || 0,
    sospesi: employees?.filter(e => e.status === "sospeso").length || 0,
    cessati: employees?.filter(e => e.status === "cessato").length || 0,
  };

  const hasActiveFilters = statusFilter !== "all" || roleFilter !== "all" || searchTerm;

  const clearFilters = () => {
    setStatusFilter("all");
    setRoleFilter("all");
    setSearchTerm("");
  };

  const handleEdit = (employee: Employee) => {
    setSelectedEmployee(employee);
    setDialogOpen(true);
  };

  const handleDelete = (employee: Employee) => {
    setEmployeeToDelete(employee);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (employeeToDelete) {
      await deleteEmployee.mutateAsync(employeeToDelete.id);
      setDeleteDialogOpen(false);
      setEmployeeToDelete(null);
    }
  };

  const handleNewEmployee = () => {
    setSelectedEmployee(null);
    setDialogOpen(true);
  };

  // Mobile Card Component
  const EmployeeCard = ({ employee }: { employee: Employee }) => {
    return (
      <Card className="mb-3">
        <CardContent className="p-4">
          <div className="flex items-start justify-between mb-3">
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-base">
                {employee.last_name} {employee.first_name}
              </h3>
              <p className="text-sm text-muted-foreground truncate">
                {employee.job_title || typeConfig[employee.employment_type]}
              </p>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => handleEdit(employee)}>
                  <Pencil className="h-4 w-4 mr-2" />
                  Modifica
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleUploadPayslip(employee)}>
                  <FileText className="h-4 w-4 mr-2" />
                  Carica Busta Paga
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {!employee.user_id ? (
                  <DropdownMenuItem onClick={() => handleInvite(employee)}>
                    <UserPlus className="h-4 w-4 mr-2" />
                    Invita ad accedere
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem disabled className="text-muted-foreground">
                    <KeyRound className="h-4 w-4 mr-2" />
                    Account attivo
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem 
                  onClick={() => handleDelete(employee)}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Elimina
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="flex flex-wrap gap-2 mb-3">
            <Badge variant="outline" className={(roleConfig[employee.company_role] || defaultRole).className}>
              {(roleConfig[employee.company_role] || defaultRole).label}
            </Badge>
            <Badge variant="outline" className={(statusConfig[employee.status] || defaultStatus).className}>
              {(statusConfig[employee.status] || defaultStatus).label}
            </Badge>
          </div>

          {/* Last access */}
          {employee.user_id && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-3">
              <Clock className="h-3 w-3" />
              <span>Ultimo accesso: {formatLastAccess(employee) || "Mai"}</span>
            </div>
          )}

          {/* Quick actions */}
          <div className="flex gap-2">
            {employee.mobile && (
              <Button 
                variant="outline" 
                size="sm" 
                className="flex-1"
                onClick={() => window.open(`tel:${employee.mobile}`)}
              >
                <Phone className="h-4 w-4 mr-1" />
                Chiama
              </Button>
            )}
            {employee.work_email && (
              <Button 
                variant="outline" 
                size="sm" 
                className="flex-1"
                onClick={() => window.open(`mailto:${employee.work_email}`)}
              >
                <Mail className="h-4 w-4 mr-1" />
                Email
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        <Card className="bg-card border-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2 p-3 md:p-4">
            <CardTitle className="text-xs md:text-sm font-medium text-muted-foreground">
              Totale
            </CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="p-3 pt-0 md:p-4 md:pt-0">
            <div className="text-xl md:text-2xl font-bold">{stats.total}</div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2 p-3 md:p-4">
            <CardTitle className="text-xs md:text-sm font-medium text-muted-foreground">
              Attivi
            </CardTitle>
            <UserCheck className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent className="p-3 pt-0 md:p-4 md:pt-0">
            <div className="text-xl md:text-2xl font-bold text-emerald-500">{stats.attivi}</div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2 p-3 md:p-4">
            <CardTitle className="text-xs md:text-sm font-medium text-muted-foreground">
              Sospesi
            </CardTitle>
            <Briefcase className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent className="p-3 pt-0 md:p-4 md:pt-0">
            <div className="text-xl md:text-2xl font-bold text-amber-500">{stats.sospesi}</div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2 p-3 md:p-4">
            <CardTitle className="text-xs md:text-sm font-medium text-muted-foreground">
              Cessati
            </CardTitle>
            <UserX className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent className="p-3 pt-0 md:p-4 md:pt-0">
            <div className="text-xl md:text-2xl font-bold text-red-500">{stats.cessati}</div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      {isCompact ? (
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cerca..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
          <Button 
            variant="outline" 
            size="icon"
            onClick={() => setShowFilters(true)}
            className="relative"
          >
            <Filter className="h-4 w-4" />
            {hasActiveFilters && (
              <span className="absolute -top-1 -right-1 h-2 w-2 bg-primary rounded-full" />
            )}
          </Button>
          <Button size="icon" onClick={handleNewEmployee}>
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cerca per nome, CF, email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full sm:w-40">
              <SelectValue placeholder="Stato" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tutti gli stati</SelectItem>
              <SelectItem value="attivo">Attivo</SelectItem>
              <SelectItem value="sospeso">Sospeso</SelectItem>
              <SelectItem value="cessato">Cessato</SelectItem>
            </SelectContent>
          </Select>
          <Select value={roleFilter} onValueChange={setRoleFilter}>
            <SelectTrigger className="w-full sm:w-40">
              <SelectValue placeholder="Ruolo" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tutti i ruoli</SelectItem>
              <SelectItem value="ufficio">Ufficio</SelectItem>
              <SelectItem value="commerciale">Commerciale</SelectItem>
              <SelectItem value="tecnico">Tecnico</SelectItem>
              <SelectItem value="direzione">Direzione</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={() => setQuickTechDialogOpen(true)} className="gap-2">
            <Wrench className="h-4 w-4" />
            Aggiungi Tecnico
          </Button>
          <Button variant="outline" onClick={() => setBatchPayslipOpen(true)} className="gap-2">
            <FileText className="h-4 w-4" />
            Buste paga (batch)
          </Button>
          <Button onClick={handleNewEmployee} className="gap-2">
            <Plus className="h-4 w-4" />
            Nuovo Dipendente
          </Button>
        </div>
      )}

      {/* Content */}
      {isCompact ? (
        // Mobile Card View
        <div className="space-y-3">
          {isLoading ? (
            <Card>
              <CardContent className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </CardContent>
            </Card>
          ) : filteredEmployees.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                <Users className="h-12 w-12 mb-4 opacity-50" />
                <p>Nessun dipendente trovato</p>
                {employees?.length === 0 && (
                  <Button onClick={handleNewEmployee} variant="link" className="mt-2">
                    Aggiungi il primo dipendente
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            filteredEmployees.map((employee) => (
              <EmployeeCard key={employee.id} employee={employee} />
            ))
          )}
        </div>
      ) : (
        // Desktop Table
        <Card>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : filteredEmployees.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                <Users className="h-12 w-12 mb-4 opacity-50" />
                <p>Nessun dipendente trovato</p>
                {employees?.length === 0 && (
                  <Button onClick={handleNewEmployee} variant="link" className="mt-2">
                    Aggiungi il primo dipendente
                  </Button>
                )}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Codice Fiscale</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Ruolo</TableHead>
                    <TableHead>Reparto</TableHead>
                    <TableHead>Stato</TableHead>
                    <TableHead>Ultimo Accesso</TableHead>
                    <TableHead className="w-12"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredEmployees.map((employee) => (
                    <TableRow key={employee.id}>
                      <TableCell>
                        <div>
                          <div className="font-medium">
                            {employee.last_name} {employee.first_name}
                          </div>
                          {employee.work_email && (
                            <div className="text-sm text-muted-foreground">
                              {employee.work_email}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-sm">
                        {employee.fiscal_code || "-"}
                      </TableCell>
                      <TableCell>
                        {typeConfig[employee.employment_type]}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={(roleConfig[employee.company_role] || defaultRole).className}>
                          {(roleConfig[employee.company_role] || defaultRole).label}
                        </Badge>
                      </TableCell>
                      <TableCell>{employee.department || "-"}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={(statusConfig[employee.status] || defaultStatus).className}>
                          {(statusConfig[employee.status] || defaultStatus).label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {employee.user_id ? (formatLastAccess(employee) || "Mai") : "-"}
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleEdit(employee)}>
                              <Pencil className="h-4 w-4 mr-2" />
                              Modifica
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleUploadPayslip(employee)}>
                              <FileText className="h-4 w-4 mr-2" />
                              Carica Busta Paga
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            {!employee.user_id ? (
                              <DropdownMenuItem onClick={() => handleInvite(employee)}>
                                <UserPlus className="h-4 w-4 mr-2" />
                                Invita ad accedere
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem disabled className="text-muted-foreground">
                                <KeyRound className="h-4 w-4 mr-2" />
                                Account attivo
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem 
                              onClick={() => handleDelete(employee)}
                              className="text-destructive focus:text-destructive"
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              Elimina
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {/* Mobile Filter Drawer */}
      <Drawer open={showFilters} onOpenChange={setShowFilters}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Filtri</DrawerTitle>
          </DrawerHeader>
          <div className="p-4 space-y-4">
            <div className="space-y-2">
              <Label>Stato</Label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Tutti gli stati" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tutti gli stati</SelectItem>
                  <SelectItem value="attivo">Attivo</SelectItem>
                  <SelectItem value="sospeso">Sospeso</SelectItem>
                  <SelectItem value="cessato">Cessato</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Ruolo</Label>
              <Select value={roleFilter} onValueChange={setRoleFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Tutti i ruoli" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tutti i ruoli</SelectItem>
                  <SelectItem value="ufficio">Ufficio</SelectItem>
                  <SelectItem value="commerciale">Commerciale</SelectItem>
                  <SelectItem value="tecnico">Tecnico</SelectItem>
                  <SelectItem value="direzione">Direzione</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DrawerFooter>
            <Button onClick={() => setShowFilters(false)}>Applica</Button>
            {hasActiveFilters && (
              <Button variant="outline" onClick={() => { clearFilters(); setShowFilters(false); }}>
                Pulisci filtri
              </Button>
            )}
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      {/* Form Dialog */}
      <EmployeeFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        employee={selectedEmployee}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Conferma eliminazione</AlertDialogTitle>
            <AlertDialogDescription>
              Sei sicuro di voler eliminare {employeeToDelete?.first_name} {employeeToDelete?.last_name}? 
              Questa azione non può essere annullata.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground">
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Payslip Upload Dialog */}
      {employeeForPayslip && (
        <PayslipsUploadDialog
          open={payslipDialogOpen}
          onOpenChange={setPayslipDialogOpen}
          employeeId={employeeForPayslip.id}
          employeeName={`${employeeForPayslip.first_name} ${employeeForPayslip.last_name}`}
        />
      )}

      {/* Payslips Batch Upload Dialog */}
      <PayslipsBatchUploadDialog
        open={batchPayslipOpen}
        onOpenChange={setBatchPayslipOpen}
      />

      {/* Employee Invite Dialog */}
      <EmployeeInviteDialog
        open={inviteDialogOpen}
        onOpenChange={setInviteDialogOpen}
        employee={employeeToInvite}
      />

      {/* Quick Technician Dialog */}
      <QuickTechnicianDialog
        open={quickTechDialogOpen}
        onOpenChange={setQuickTechDialogOpen}
      />

      {/* Mobile FAB */}
      {isMobile && (
        <Button
          size="lg"
          className="fixed bottom-20 right-4 h-14 w-14 rounded-full shadow-lg z-50"
          onClick={handleNewEmployee}
        >
          <Plus className="h-6 w-6" />
        </Button>
      )}
    </div>
  );
}
