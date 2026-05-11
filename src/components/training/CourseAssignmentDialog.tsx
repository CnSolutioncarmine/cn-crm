import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Search, UserPlus } from "lucide-react";
import { useEmployees } from "@/hooks/useEmployees";
import { useCourseEnrollments, useEnrollMultipleEmployees } from "@/hooks/useCourseEnrollments";

interface CourseAssignmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  courseId: string;
  courseTitle: string;
}

export function CourseAssignmentDialog({
  open,
  onOpenChange,
  courseId,
  courseTitle,
}: CourseAssignmentDialogProps) {
  const [search, setSearch] = useState("");
  const [selectedEmployees, setSelectedEmployees] = useState<string[]>([]);
  const [dueDate, setDueDate] = useState("");

  const { data: employees, isLoading: loadingEmployees } = useEmployees();
  const { data: enrollments } = useCourseEnrollments(courseId);
  const enrollMultiple = useEnrollMultipleEmployees();

  const enrolledEmployeeIds = new Set(enrollments?.map((e) => e.employee_id) || []);

  const filteredEmployees = employees?.filter((emp) => {
    const fullName = `${emp.first_name} ${emp.last_name}`.toLowerCase();
    return (
      fullName.includes(search.toLowerCase()) &&
      !enrolledEmployeeIds.has(emp.id)
    );
  }) || [];

  const toggleEmployee = (employeeId: string) => {
    setSelectedEmployees((prev) =>
      prev.includes(employeeId)
        ? prev.filter((id) => id !== employeeId)
        : [...prev, employeeId]
    );
  };

  const handleAssign = async () => {
    if (selectedEmployees.length === 0) return;

    await enrollMultiple.mutateAsync({
      courseId,
      employeeIds: selectedEmployees,
      dueDate: dueDate || undefined,
    });

    setSelectedEmployees([]);
    setDueDate("");
    onOpenChange(false);
  };

  const selectAll = () => {
    setSelectedEmployees(filteredEmployees.map((e) => e.id));
  };

  const deselectAll = () => {
    setSelectedEmployees([]);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Assegna corso</DialogTitle>
          <p className="text-sm text-muted-foreground">{courseTitle}</p>
        </DialogHeader>

        <div className="space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cerca dipendente..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>

          <div className="flex justify-between items-center">
            <span className="text-sm text-muted-foreground">
              {selectedEmployees.length} selezionati
            </span>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={selectAll}>
                Seleziona tutti
              </Button>
              <Button variant="ghost" size="sm" onClick={deselectAll}>
                Deseleziona
              </Button>
            </div>
          </div>

          <ScrollArea className="h-64 border rounded-md">
            {loadingEmployees ? (
              <div className="p-4 text-center text-muted-foreground">
                Caricamento...
              </div>
            ) : filteredEmployees.length === 0 ? (
              <div className="p-4 text-center text-muted-foreground">
                {search
                  ? "Nessun dipendente trovato"
                  : "Tutti i dipendenti sono già iscritti"}
              </div>
            ) : (
              <div className="p-2 space-y-1">
                {filteredEmployees.map((employee) => (
                  <div
                    key={employee.id}
                    className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted cursor-pointer"
                    onClick={() => toggleEmployee(employee.id)}
                  >
                    <Checkbox
                      checked={selectedEmployees.includes(employee.id)}
                      onCheckedChange={() => toggleEmployee(employee.id)}
                    />
                    <div className="flex-1">
                      <p className="font-medium">
                        {employee.first_name} {employee.last_name}
                      </p>
                      {employee.department && (
                        <p className="text-sm text-muted-foreground">
                          {employee.department}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>

          <div className="space-y-2">
            <Label>Data scadenza (opzionale)</Label>
            <Input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Annulla
            </Button>
            <Button
              onClick={handleAssign}
              disabled={selectedEmployees.length === 0 || enrollMultiple.isPending}
            >
              <UserPlus className="h-4 w-4 mr-2" />
              Assegna ({selectedEmployees.length})
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
