import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useLeaveRequests,
  usePendingLeaveRequests,
  useApproveLeaveRequest,
  useRejectLeaveRequest,
  useCancelLeaveRequest,
  useAcceptCounterProposal,
  useLeaveBalance,
  LeaveRequest,
  LeaveType,
  LeaveStatus,
} from "@/hooks/useLeaveRequests";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useAuthContext } from "@/contexts/AuthContext";
import { LeaveRequestForm } from "./LeaveRequestForm";
import { LeaveCounterProposalDialog } from "./LeaveCounterProposalDialog";
import { LeaveEditDialog } from "./LeaveEditDialog";
import { format, differenceInDays } from "date-fns";
import { it } from "date-fns/locale";
import {
  Plus,
  Calendar,
  Check,
  X,
  Clock,
  Loader2,
  CalendarDays,
  Ban,
  UserCheck,
  Shield,
  Pencil,
  MessageSquare,
} from "lucide-react";

const leaveTypeConfig: Record<LeaveType, { label: string; className: string }> = {
  ferie: { label: "Ferie", className: "bg-blue-500/10 text-blue-500 border-blue-500/20" },
  permesso: { label: "Permesso", className: "bg-purple-500/10 text-purple-500 border-purple-500/20" },
  malattia: { label: "Malattia", className: "bg-red-500/10 text-red-500 border-red-500/20" },
  altro: { label: "Altro", className: "bg-gray-500/10 text-gray-500 border-gray-500/20" },
};

const statusConfig: Record<LeaveStatus, { label: string; className: string }> = {
  in_attesa: { label: "In Attesa", className: "bg-amber-500/10 text-amber-500 border-amber-500/20" },
  approvata: { label: "Approvata", className: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" },
  rifiutata: { label: "Rifiutata", className: "bg-red-500/10 text-red-500 border-red-500/20" },
  annullata: { label: "Annullata", className: "bg-gray-500/10 text-gray-500 border-gray-500/20" },
  controproposta: { label: "Controproposta", className: "bg-orange-500/10 text-orange-500 border-orange-500/20" },
};

function ApprovalIndicator({ request }: { request: LeaveRequest }) {
  if (request.status !== "in_attesa" && request.status !== "approvata") return null;
  return (
    <div className="flex items-center gap-2 mt-2 text-xs">
      <span className="flex items-center gap-1">
        <UserCheck className="w-3 h-3" />
        Resp:
        {request.manager_approved_by ? (
          <Check className="w-3 h-3 text-emerald-500" />
        ) : (
          <Clock className="w-3 h-3 text-amber-500" />
        )}
      </span>
      <span className="flex items-center gap-1">
        <Shield className="w-3 h-3" />
        HR:
        {request.hr_approved_by ? (
          <Check className="w-3 h-3 text-emerald-500" />
        ) : (
          <Clock className="w-3 h-3 text-amber-500" />
        )}
      </span>
    </div>
  );
}

export function LeaveRequestsList() {
  const { data: employee } = useCurrentEmployee();
  const { canAccessHR, isAdmin } = useAuthContext();
  const isHROrAdmin = canAccessHR || isAdmin;
  const { data: myRequests, isLoading: myLoading } = useLeaveRequests(employee?.id);
  const { data: pendingRequests, isLoading: pendingLoading } = usePendingLeaveRequests();
  const { data: balance } = useLeaveBalance(employee?.id);
  const approveRequest = useApproveLeaveRequest();
  const rejectRequest = useRejectLeaveRequest();
  const cancelRequest = useCancelLeaveRequest();
  const acceptCounter = useAcceptCounterProposal();

  const [formOpen, setFormOpen] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [counterDialogOpen, setCounterDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<LeaveRequest | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [filterType, setFilterType] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");

  const handleApprove = async (request: LeaveRequest, role: 'manager' | 'hr') => {
    if (!employee) return;
    await approveRequest.mutateAsync({ id: request.id, approvedBy: employee.id, role });
  };

  const handleRejectClick = (request: LeaveRequest) => {
    setSelectedRequest(request);
    setRejectReason("");
    setRejectDialogOpen(true);
  };

  const confirmReject = async () => {
    if (!selectedRequest) return;
    await rejectRequest.mutateAsync({ id: selectedRequest.id, reason: rejectReason });
    setRejectDialogOpen(false);
    setSelectedRequest(null);
  };

  const handleCancelClick = (request: LeaveRequest) => {
    setSelectedRequest(request);
    setCancelDialogOpen(true);
  };

  const confirmCancel = async () => {
    if (!selectedRequest) return;
    await cancelRequest.mutateAsync(selectedRequest.id);
    setCancelDialogOpen(false);
    setSelectedRequest(null);
  };

  const handleCounterClick = (request: LeaveRequest) => {
    setSelectedRequest(request);
    setCounterDialogOpen(true);
  };

  const handleEditClick = (request: LeaveRequest) => {
    setSelectedRequest(request);
    setEditDialogOpen(true);
  };

  const handleAcceptCounter = async (request: LeaveRequest) => {
    await acceptCounter.mutateAsync(request.id);
  };

  const handleRejectCounter = (request: LeaveRequest) => {
    // Rejecting a counter-proposal = cancelling
    handleCancelClick(request);
  };

  const filteredMyRequests = myRequests?.filter((r) => {
    if (filterType !== "all" && r.leave_type !== filterType) return false;
    if (filterStatus !== "all" && r.status !== filterStatus) return false;
    return true;
  });

  const RequestCard = ({ request, showActions = false, isMine = false }: { request: LeaveRequest; showActions?: boolean; isMine?: boolean }) => {
    const days = differenceInDays(new Date(request.end_date), new Date(request.start_date)) + 1;

    return (
      <div className="p-3 md:p-4 border border-border rounded-lg">
        <div className="flex items-start justify-between mb-2 md:mb-3 gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1 md:gap-2 mb-1 flex-wrap">
              <Badge variant="outline" className={`${leaveTypeConfig[request.leave_type].className} text-xs`}>
                {leaveTypeConfig[request.leave_type].label}
              </Badge>
              <Badge variant="outline" className={`${statusConfig[request.status].className} text-xs`}>
                {statusConfig[request.status].label}
              </Badge>
            </div>
            {request.employee && (
              <p className="font-medium text-sm md:text-base truncate">
                {request.employee.first_name} {request.employee.last_name}
              </p>
            )}
          </div>
          <div className="text-right text-xs md:text-sm text-muted-foreground shrink-0">
            <div className="font-medium text-foreground">{days}g</div>
            {request.hours && <div>{request.hours}h</div>}
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs md:text-sm text-muted-foreground mb-1">
          <CalendarDays className="w-3 h-3 md:w-4 md:h-4 shrink-0" />
          <span className="truncate">
            {format(new Date(request.start_date), "d MMM", { locale: it })}
            {request.start_date !== request.end_date && (
              <> - {format(new Date(request.end_date), "d MMM", { locale: it })}</>
            )}
          </span>
        </div>

        {/* Time slot for permesso */}
        {request.leave_type === "permesso" && request.start_time && request.end_time && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
            <Clock className="w-3 h-3 shrink-0" />
            <span>
              {request.start_time.slice(0, 5)} - {request.end_time.slice(0, 5)}
              {(() => {
                const [sh] = request.start_time!.split(":").map(Number);
                return sh < 12 ? " (Mattina)" : " (Pomeriggio)";
              })()}
            </span>
          </div>
        )}

        <ApprovalIndicator request={request} />

        {request.reason && (
          <p className="text-xs md:text-sm text-muted-foreground mt-2 italic line-clamp-2">"{request.reason}"</p>
        )}

        {request.rejection_reason && (
          <p className="text-xs md:text-sm text-red-500 mt-2 line-clamp-2">Rifiuto: {request.rejection_reason}</p>
        )}

        {/* Counter-proposal details (visible to employee) */}
        {request.status === "controproposta" && request.counter_start_date && (
          <div className="mt-3 p-3 bg-orange-500/5 border border-orange-500/20 rounded-md space-y-1">
            <p className="text-xs font-medium text-orange-600 dark:text-orange-400 flex items-center gap-1">
              <MessageSquare className="w-3 h-3" />
              Controproposta ricevuta
            </p>
            <p className="text-xs text-muted-foreground">
              Nuove date: {format(new Date(request.counter_start_date), "d MMM", { locale: it })}
              {request.counter_start_date !== request.counter_end_date && (
                <> - {format(new Date(request.counter_end_date!), "d MMM", { locale: it })}</>
              )}
              {request.counter_start_time && request.counter_end_time && (
                <> ({request.counter_start_time.slice(0, 5)} - {request.counter_end_time.slice(0, 5)})</>
              )}
              {request.counter_hours && <> · {request.counter_hours}h</>}
            </p>
            {request.counter_message && (
              <p className="text-xs text-muted-foreground italic">"{request.counter_message}"</p>
            )}

            {/* Accept/Reject buttons for employee */}
            {isMine && (
              <div className="flex gap-2 mt-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1 text-emerald-500 hover:bg-emerald-500/10 text-xs h-7"
                  onClick={() => handleAcceptCounter(request)}
                  disabled={acceptCounter.isPending}
                >
                  {acceptCounter.isPending ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <>
                      <Check className="w-3 h-3 mr-1" />
                      Accetta
                    </>
                  )}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1 text-red-500 hover:bg-red-500/10 text-xs h-7"
                  onClick={() => handleRejectCounter(request)}
                >
                  <X className="w-3 h-3 mr-1" />
                  Rifiuta
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Cancel button for own pending requests */}
        {isMine && request.status === "in_attesa" && (
          <div className="mt-3">
            <Button
              size="sm"
              variant="outline"
              className="text-xs h-7"
              onClick={() => handleCancelClick(request)}
            >
              <Ban className="w-3 h-3 mr-1" />
              Annulla
            </Button>
          </div>
        )}

        {/* Approver actions */}
        {showActions && request.status === "in_attesa" && (
          <div className="flex flex-col gap-2 mt-3 md:mt-4">
            {/* Edit & Counter-proposal buttons */}
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                className="flex-1 text-xs h-8"
                onClick={() => handleEditClick(request)}
              >
                <Pencil className="w-3 h-3 mr-1" />
                Modifica
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="flex-1 text-orange-500 hover:bg-orange-500/10 text-xs h-8"
                onClick={() => handleCounterClick(request)}
              >
                <MessageSquare className="w-3 h-3 mr-1" />
                Controproposta
              </Button>
            </div>
            <div className="flex gap-2">
              {/* Manager approval */}
              {!request.manager_approved_by && (
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1 text-emerald-500 hover:bg-emerald-500/10 text-xs md:text-sm h-8"
                  onClick={() => handleApprove(request, 'manager')}
                  disabled={approveRequest.isPending}
                >
                  {approveRequest.isPending ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <>
                      <UserCheck className="w-3 h-3 mr-1" />
                      Approva (Resp.)
                    </>
                  )}
                </Button>
              )}
              {/* HR approval */}
              {!request.hr_approved_by && isHROrAdmin && (
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1 text-blue-500 hover:bg-blue-500/10 text-xs md:text-sm h-8"
                  onClick={() => handleApprove(request, 'hr')}
                  disabled={approveRequest.isPending}
                >
                  {approveRequest.isPending ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <>
                      <Shield className="w-3 h-3 mr-1" />
                      Approva (HR)
                    </>
                  )}
                </Button>
              )}
            </div>
            <Button
              size="sm"
              variant="outline"
              className="text-red-500 hover:bg-red-500/10 text-xs md:text-sm h-8"
              onClick={() => handleRejectClick(request)}
            >
              <X className="w-3 h-3 mr-1" />
              Rifiuta
            </Button>
          </div>
        )}
      </div>
    );
  };

  if (!employee) return null;

  return (
    <div className="space-y-4 md:space-y-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg md:text-xl font-heading font-bold">Ferie e Permessi</h2>
        <Button onClick={() => setFormOpen(true)} className="gap-2" size="sm">
          <Plus className="w-4 h-4" />
          <span className="hidden sm:inline">Nuova Richiesta</span>
          <span className="sm:hidden">Nuova</span>
        </Button>
      </div>

      {/* Balance Cards */}
      {balance && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card>
            <CardContent className="p-3 text-center">
              <p className="text-2xl font-bold text-blue-500">{balance.ferieRemaining}</p>
              <p className="text-xs text-muted-foreground">Ferie residue</p>
              <p className="text-xs text-muted-foreground">{balance.ferieDaysUsed} usate / {balance.ferieTotal}</p>
              <p className="text-[10px] text-muted-foreground/80 mt-1 italic">
                {balance.source === "payslip" && balance.payslipPeriod
                  ? `da cedolino ${String(balance.payslipPeriod.month).padStart(2, "0")}/${balance.payslipPeriod.year}`
                  : "calcolato"}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 text-center">
              <p className="text-2xl font-bold text-amber-500">{balance.ferieDaysPending}</p>
              <p className="text-xs text-muted-foreground">Ferie in attesa</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 text-center">
              <p className="text-2xl font-bold text-purple-500">{balance.permessoHoursUsed}h</p>
              <p className="text-xs text-muted-foreground">Permessi usati</p>
              {balance.permessoHoursPending > 0 && (
                <p className="text-xs text-amber-500">{balance.permessoHoursPending}h in attesa</p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 text-center">
              <p className="text-2xl font-bold text-red-500">{balance.malattiaDays}</p>
              <p className="text-xs text-muted-foreground">Giorni malattia</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-[130px] h-8 text-xs">
            <SelectValue placeholder="Tipo" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tutti i tipi</SelectItem>
            <SelectItem value="ferie">Ferie</SelectItem>
            <SelectItem value="permesso">Permesso</SelectItem>
            <SelectItem value="malattia">Malattia</SelectItem>
            <SelectItem value="altro">Altro</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-[130px] h-8 text-xs">
            <SelectValue placeholder="Stato" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tutti gli stati</SelectItem>
            <SelectItem value="in_attesa">In Attesa</SelectItem>
            <SelectItem value="approvata">Approvata</SelectItem>
            <SelectItem value="rifiutata">Rifiutata</SelectItem>
            <SelectItem value="annullata">Annullata</SelectItem>
            <SelectItem value="controproposta">Controproposta</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Tabs defaultValue="my" className="w-full">
        <TabsList className={isHROrAdmin ? "grid w-full grid-cols-2" : "w-full"}>
          <TabsTrigger value="my" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm">
            <Calendar className="w-3 h-3 md:w-4 md:h-4" />
            <span className="hidden sm:inline">Le Mie Richieste</span>
            <span className="sm:hidden">Mie</span>
          </TabsTrigger>
          {isHROrAdmin && (
            <TabsTrigger value="pending" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm">
              <Clock className="w-3 h-3 md:w-4 md:h-4" />
              <span className="hidden sm:inline">Da Approvare</span>
              <span className="sm:hidden">Approvare</span>
              {pendingRequests && pendingRequests.length > 0 && (
                <Badge variant="destructive" className="ml-1 h-4 md:h-5 px-1 md:px-1.5 text-xs">
                  {pendingRequests.length}
                </Badge>
              )}
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="my" className="mt-4">
          {myLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : filteredMyRequests && filteredMyRequests.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredMyRequests.map((request) => (
                <RequestCard key={request.id} request={request} isMine />
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                <Calendar className="w-10 h-10 mx-auto mb-3 opacity-50" />
                <p>Nessuna richiesta presente</p>
                <Button variant="link" onClick={() => setFormOpen(true)} className="mt-2">
                  Crea la tua prima richiesta
                </Button>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="pending" className="mt-4">
          {pendingLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : pendingRequests && pendingRequests.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2">
              {pendingRequests.map((request) => (
                <RequestCard key={request.id} request={request} showActions />
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                <Check className="w-10 h-10 mx-auto mb-3 opacity-50" />
                <p>Nessuna richiesta in attesa di approvazione</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      <LeaveRequestForm open={formOpen} onOpenChange={setFormOpen} />
      <LeaveCounterProposalDialog open={counterDialogOpen} onOpenChange={setCounterDialogOpen} request={selectedRequest} />
      <LeaveEditDialog open={editDialogOpen} onOpenChange={setEditDialogOpen} request={selectedRequest} />

      {/* Reject dialog */}
      <AlertDialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Rifiuta Richiesta</AlertDialogTitle>
            <AlertDialogDescription>
              Inserisci una motivazione per il rifiuto (opzionale).
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Input
            placeholder="Motivazione rifiuto..."
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
          />
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmReject}
              className="bg-destructive text-destructive-foreground"
            >
              Rifiuta
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Cancel dialog */}
      <AlertDialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Annulla Richiesta</AlertDialogTitle>
            <AlertDialogDescription>
              Sei sicuro di voler annullare questa richiesta?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Indietro</AlertDialogCancel>
            <AlertDialogAction onClick={confirmCancel}>
              Conferma Annullamento
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
