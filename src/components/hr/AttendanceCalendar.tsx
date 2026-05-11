import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
} from "@/components/ui/drawer";
import { useEmployees, Employee } from "@/hooks/useEmployees";
import { useMonthlyAttendance, useUpsertAttendance, AttendanceStatus, AttendanceWithEmployee } from "@/hooks/useAttendance";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useAuthContext } from "@/contexts/AuthContext";
import { TimeEntriesDetail } from "./TimeEntriesDetail";
import { useIsMobile } from "@/hooks/use-mobile";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isWeekend, isToday } from "date-fns";
import { it } from "date-fns/locale";
import { 
  ChevronLeft, 
  ChevronRight, 
  Calendar,
  Loader2,
  User,
  Edit,
  Check,
  X,
  Clock,
  Home,
  Plane,
  MapPin,
  ChevronDown
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";

const statusConfig: Record<AttendanceStatus, { label: string; short: string; color: string; icon: typeof Check }> = {
  presente: { label: "Presente", short: "P", color: "bg-emerald-500", icon: Check },
  assente: { label: "Assente", short: "A", color: "bg-red-500", icon: X },
  ferie: { label: "Ferie", short: "F", color: "bg-blue-500", icon: Calendar },
  permesso: { label: "Permesso", short: "PE", color: "bg-purple-500", icon: Clock },
  malattia: { label: "Malattia", short: "M", color: "bg-orange-500", icon: User },
  smart_working: { label: "Smart Working", short: "SW", color: "bg-cyan-500", icon: Home },
  trasferta: { label: "Trasferta", short: "T", color: "bg-amber-500", icon: Plane },
};

export function AttendanceCalendar() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedEmployee, setSelectedEmployee] = useState<string>("all");
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingDay, setEditingDay] = useState<{ date: Date; employeeId: string; attendance?: AttendanceWithEmployee } | null>(null);
  
  const [timeEntriesDialogOpen, setTimeEntriesDialogOpen] = useState(false);
  const [selectedTimeEntries, setSelectedTimeEntries] = useState<{ employeeId: string; employeeName: string; date: string } | null>(null);
  
  const [editStatus, setEditStatus] = useState<AttendanceStatus>("presente");
  const [editClockIn, setEditClockIn] = useState("");
  const [editClockOut, setEditClockOut] = useState("");
  const [editHours, setEditHours] = useState("");
  const [editNotes, setEditNotes] = useState("");
  
  const isMobile = useIsMobile();
  const { canAccessHR, isAdmin } = useAuthContext();
  const { data: currentEmployee } = useCurrentEmployee();
  const isHROrAdmin = canAccessHR || isAdmin;

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth() + 1;

  const { data: employees, isLoading: employeesLoading } = useEmployees();
  const { data: attendanceData, isLoading: attendanceLoading } = useMonthlyAttendance(year, month);
  const upsertAttendance = useUpsertAttendance();

  // For non-HR users, only show their own employee record
  const activeEmployees = isHROrAdmin
    ? (employees?.filter(e => e.status === "attivo") || [])
    : (employees?.filter(e => e.status === "attivo" && e.id === currentEmployee?.id) || []);

  const daysInMonth = eachDayOfInterval({
    start: startOfMonth(currentDate),
    end: endOfMonth(currentDate),
  });

  const getAttendanceForDay = (employeeId: string, date: Date) => {
    const dateStr = format(date, "yyyy-MM-dd");
    return attendanceData?.find(a => a.employee_id === employeeId && a.work_date === dateStr);
  };

  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 2, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month, 1));
  };

  const handleDayClick = (employee: Employee, date: Date) => {
    // Non-HR users can only view, not edit
    if (!isHROrAdmin) return;
    
    const attendance = getAttendanceForDay(employee.id, date);
    setEditingDay({ date, employeeId: employee.id, attendance });
    setEditStatus((attendance?.status as AttendanceStatus) || "presente");
    
    if (attendance?.first_entry) {
      const time = new Date(attendance.first_entry);
      setEditClockIn(format(time, "HH:mm"));
    } else {
      setEditClockIn("");
    }
    
    if (attendance?.last_exit) {
      const time = new Date(attendance.last_exit);
      setEditClockOut(format(time, "HH:mm"));
    } else {
      setEditClockOut("");
    }
    
    setEditHours(attendance?.total_hours?.toString() || "");
    setEditNotes(attendance?.notes || "");
    setEditDialogOpen(true);
  };

  const handleViewTimeEntries = (employee: Employee, date: Date) => {
    setSelectedTimeEntries({
      employeeId: employee.id,
      employeeName: `${employee.first_name} ${employee.last_name}`,
      date: format(date, "yyyy-MM-dd"),
    });
    setTimeEntriesDialogOpen(true);
  };

  const handleSaveAttendance = async () => {
    if (!editingDay) return;

    let totalHours = 0;
    
    if (editStatus === "permesso") {
      totalHours = parseFloat(editHours) || 0;
    } else if (editClockIn && editClockOut) {
      const [inH, inM] = editClockIn.split(":").map(Number);
      const [outH, outM] = editClockOut.split(":").map(Number);
      totalHours = (outH + outM / 60) - (inH + inM / 60);
      if (totalHours < 0) totalHours = 0;
    }

    await upsertAttendance.mutateAsync({
      employee_id: editingDay.employeeId,
      work_date: format(editingDay.date, "yyyy-MM-dd"),
      status: editStatus,
      clock_in: editClockIn || undefined,
      clock_out: editClockOut || undefined,
      total_hours: totalHours,
      notes: editNotes || undefined,
    });

    setEditDialogOpen(false);
    setEditingDay(null);
  };

  const filteredEmployees = selectedEmployee && selectedEmployee !== "all"
    ? activeEmployees.filter(e => e.id === selectedEmployee)
    : activeEmployees;

  const isLoading = employeesLoading || attendanceLoading;

  // Edit form content - shared between Dialog and Drawer
  const EditFormContent = () => (
    <div className="space-y-4 p-1">
      <div className="text-center p-3 bg-muted rounded-lg">
        <div className="font-medium">
          {editingDay && format(editingDay.date, "EEEE d MMMM yyyy", { locale: it })}
        </div>
      </div>

      <Button
        variant="outline"
        className="w-full"
        onClick={() => {
          const emp = activeEmployees.find(e => e.id === editingDay?.employeeId);
          if (emp && editingDay) {
            handleViewTimeEntries(emp, editingDay.date);
          }
        }}
      >
        <MapPin className="w-4 h-4 mr-2" />
        Visualizza Timbrature GPS
      </Button>

      <div>
        <label className="text-sm font-medium">Stato</label>
        <Select value={editStatus} onValueChange={(v) => setEditStatus(v as AttendanceStatus)}>
          <SelectTrigger className="mt-1">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-popover">
            {Object.entries(statusConfig).map(([value, config]) => (
              <SelectItem key={value} value={value}>
                <div className="flex items-center gap-2">
                  <span className={`w-3 h-3 rounded-full ${config.color}`} />
                  {config.label}
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {(editStatus === "presente" || editStatus === "smart_working" || editStatus === "trasferta") && (
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium">Entrata</label>
            <Input
              type="time"
              value={editClockIn}
              onChange={(e) => setEditClockIn(e.target.value)}
              className="mt-1"
            />
          </div>
          <div>
            <label className="text-sm font-medium">Uscita</label>
            <Input
              type="time"
              value={editClockOut}
              onChange={(e) => setEditClockOut(e.target.value)}
              className="mt-1"
            />
          </div>
        </div>
      )}

      {editStatus === "permesso" && (
        <div>
          <label className="text-sm font-medium">Ore di permesso</label>
          <Input
            type="number"
            min="0"
            max="8"
            step="0.5"
            value={editHours}
            onChange={(e) => setEditHours(e.target.value)}
            placeholder="Es: 2, 4, 8"
            className="mt-1"
          />
          <p className="text-xs text-muted-foreground mt-1">Inserisci le ore di permesso (max 8)</p>
        </div>
      )}

      <div>
        <label className="text-sm font-medium">Note</label>
        <Input
          value={editNotes}
          onChange={(e) => setEditNotes(e.target.value)}
          placeholder="Note opzionali..."
          className="mt-1"
        />
      </div>

      <div className="flex gap-2 pt-2">
        <Button variant="outline" className="flex-1" onClick={() => setEditDialogOpen(false)}>
          Annulla
        </Button>
        <Button className="flex-1" onClick={handleSaveAttendance} disabled={upsertAttendance.isPending}>
          {upsertAttendance.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          Salva
        </Button>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={handlePrevMonth}>
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <h2 className="text-base md:text-lg font-bold min-w-[160px] md:min-w-[180px] text-center capitalize">
            {format(currentDate, "MMMM yyyy", { locale: it })}
          </h2>
          <Button variant="outline" size="icon" onClick={handleNextMonth}>
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>

        {isHROrAdmin && (
          <Select value={selectedEmployee} onValueChange={setSelectedEmployee}>
            <SelectTrigger className="w-full sm:w-[200px]">
              <SelectValue placeholder="Tutti i dipendenti" />
            </SelectTrigger>
            <SelectContent className="bg-popover">
              <SelectItem value="all">Tutti i dipendenti</SelectItem>
              {activeEmployees.map((emp) => (
                <SelectItem key={emp.id} value={emp.id}>
                  {emp.last_name} {emp.first_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {/* Legend - Horizontal scroll on mobile */}
      <div className="flex gap-2 overflow-x-auto hide-scrollbar -mx-4 px-4 md:mx-0 md:px-0 md:flex-wrap pb-1">
        {Object.entries(statusConfig).map(([key, config]) => (
          <Badge key={key} variant="outline" className="text-xs shrink-0">
            <span className={`w-3 h-3 rounded-full ${config.color} mr-1.5`} />
            {isMobile ? config.short : config.label}
          </Badge>
        ))}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : isMobile ? (
        /* Mobile: Employee cards with day grid */
        <div className="space-y-4">
          {filteredEmployees.map((employee) => {
            const monthlyHours = daysInMonth.reduce((sum, day) => {
              const att = getAttendanceForDay(employee.id, day);
              return sum + (att?.total_hours || 0);
            }, 0);

            return (
              <Card key={employee.id} className="overflow-hidden">
                <CardHeader className="py-3 px-4 bg-muted/30">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-sm font-medium">
                        {employee.first_name[0]}{employee.last_name[0]}
                      </div>
                      <div>
                        <p className="font-medium">{employee.first_name} {employee.last_name}</p>
                        <p className="text-xs text-muted-foreground">{monthlyHours.toFixed(1)} ore</p>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-3">
                  <div className="grid grid-cols-7 gap-1">
                    {/* Day headers */}
                    {['L', 'M', 'M', 'G', 'V', 'S', 'D'].map((d, i) => (
                      <div key={i} className="text-center text-[10px] text-muted-foreground font-medium py-1">
                        {d}
                      </div>
                    ))}
                    
                    {/* Empty cells for offset */}
                    {Array.from({ length: (startOfMonth(currentDate).getDay() + 6) % 7 }).map((_, i) => (
                      <div key={`empty-${i}`} />
                    ))}
                    
                    {/* Days */}
                    {daysInMonth.map((day) => {
                      const attendance = getAttendanceForDay(employee.id, day);
                      const status = attendance?.status as AttendanceStatus | undefined;
                      const config = status ? statusConfig[status] : null;
                      const weekend = isWeekend(day);

                      return (
                        <button
                          key={day.toISOString()}
                          onClick={() => handleDayClick(employee, day)}
                          className={cn(
                            "aspect-square flex flex-col items-center justify-center rounded-lg text-xs transition-colors active:scale-95",
                            weekend ? "bg-muted/50" : "bg-background",
                            isToday(day) && "ring-2 ring-primary ring-offset-1"
                          )}
                        >
                          <span className="text-[10px] text-muted-foreground">{format(day, "d")}</span>
                          {config ? (
                            <span className={cn("w-5 h-5 rounded-full flex items-center justify-center text-white text-[8px] font-bold mt-0.5", config.color)}>
                              {config.short}
                            </span>
                          ) : weekend ? (
                            <span className="w-5 h-5 rounded-full bg-muted flex items-center justify-center text-muted-foreground text-[8px] mt-0.5">-</span>
                          ) : (
                            <span className="w-5 h-5 rounded-full border border-dashed border-muted-foreground/30 mt-0.5" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        /* Desktop: Table view */
        <div className="overflow-x-auto -mx-4 px-4 md:mx-0 md:px-0">
          <table className="w-full min-w-[800px] border-collapse">
            <thead>
              <tr>
                <th className="sticky left-0 bg-background z-10 text-left p-2 border-b font-medium text-sm">
                  Dipendente
                </th>
                {daysInMonth.map((day) => (
                  <th
                    key={day.toISOString()}
                    className={cn(
                      "p-1 border-b text-center text-xs min-w-[32px]",
                      isWeekend(day) && "bg-muted/50",
                      isToday(day) && "bg-primary/10"
                    )}
                  >
                    <div className="font-medium">{format(day, "d")}</div>
                    <div className="text-muted-foreground text-[10px]">
                      {format(day, "EEE", { locale: it }).substring(0, 2)}
                    </div>
                  </th>
                ))}
                <th className="p-2 border-b text-center text-xs font-medium">Ore</th>
              </tr>
            </thead>
            <tbody>
              {filteredEmployees.map((employee) => {
                const monthlyHours = daysInMonth.reduce((sum, day) => {
                  const att = getAttendanceForDay(employee.id, day);
                  return sum + (att?.total_hours || 0);
                }, 0);

                return (
                  <tr key={employee.id} className="hover:bg-muted/30">
                    <td className="sticky left-0 bg-background z-10 p-2 border-b">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-medium">
                          {employee.first_name[0]}{employee.last_name[0]}
                        </div>
                        <div>
                          <div className="font-medium text-sm">{employee.last_name}</div>
                          <div className="text-xs text-muted-foreground">{employee.first_name}</div>
                        </div>
                      </div>
                    </td>
                    {daysInMonth.map((day) => {
                      const attendance = getAttendanceForDay(employee.id, day);
                      const status = attendance?.status as AttendanceStatus | undefined;
                      const config = status ? statusConfig[status] : null;
                      const weekend = isWeekend(day);

                      return (
                        <td
                          key={day.toISOString()}
                          onClick={() => handleDayClick(employee, day)}
                          className={cn(
                            "p-0.5 border-b text-center cursor-pointer hover:bg-accent/50 transition-colors",
                            weekend && "bg-muted/30",
                            isToday(day) && "ring-1 ring-inset ring-primary"
                          )}
                        >
                          {config ? (
                            <div
                              className={`w-6 h-6 mx-auto rounded-full ${config.color} flex items-center justify-center text-white text-[10px] font-bold`}
                              title={config.label}
                            >
                              {config.short}
                            </div>
                          ) : weekend ? (
                            <div className="w-6 h-6 mx-auto rounded-full bg-muted flex items-center justify-center text-muted-foreground text-[10px]">
                              -
                            </div>
                          ) : (
                            <div className="w-6 h-6 mx-auto rounded-full border border-dashed border-muted-foreground/30" />
                          )}
                        </td>
                      );
                    })}
                    <td className="p-2 border-b text-center font-medium text-sm">
                      {monthlyHours.toFixed(1)}h
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Edit Dialog/Drawer - Drawer on mobile, Dialog on desktop */}
      {isMobile ? (
        <Drawer open={editDialogOpen} onOpenChange={setEditDialogOpen}>
          <DrawerContent className="px-4 pb-6">
            <DrawerHeader className="px-0">
              <DrawerTitle className="flex items-center gap-2">
                <Edit className="w-5 h-5" />
                Modifica Presenza
              </DrawerTitle>
            </DrawerHeader>
            {editingDay && <EditFormContent />}
          </DrawerContent>
        </Drawer>
      ) : (
        <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Edit className="w-5 h-5" />
                Modifica Presenza
              </DialogTitle>
            </DialogHeader>
            {editingDay && <EditFormContent />}
          </DialogContent>
        </Dialog>
      )}

      {/* Time Entries Detail Dialog */}
      {selectedTimeEntries && (
        <TimeEntriesDetail
          open={timeEntriesDialogOpen}
          onOpenChange={setTimeEntriesDialogOpen}
          employeeId={selectedTimeEntries.employeeId}
          employeeName={selectedTimeEntries.employeeName}
          date={selectedTimeEntries.date}
        />
      )}
    </div>
  );
}
