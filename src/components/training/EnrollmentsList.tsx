import { useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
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
import { Trash2, Calendar } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useCourseEnrollments, useUnenrollEmployee, type CourseEnrollment } from "@/hooks/useCourseEnrollments";

interface EnrollmentsListProps {
  courseId: string;
}

const statusLabels: Record<string, string> = {
  non_iniziato: "Non iniziato",
  in_corso: "In corso",
  completato: "Completato",
};

const statusColors: Record<string, string> = {
  non_iniziato: "bg-gray-100 text-gray-800",
  in_corso: "bg-blue-100 text-blue-800",
  completato: "bg-green-100 text-green-800",
};

export function EnrollmentsList({ courseId }: EnrollmentsListProps) {
  const { data: enrollments, isLoading } = useCourseEnrollments(courseId);
  const unenroll = useUnenrollEmployee();
  const [deletingEnrollment, setDeletingEnrollment] = useState<CourseEnrollment | null>(null);

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-12 bg-muted animate-pulse rounded" />
        ))}
      </div>
    );
  }

  if (!enrollments?.length) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <p>Nessun dipendente iscritto</p>
        <p className="text-sm">Assegna il corso ai dipendenti</p>
      </div>
    );
  }

  const handleDelete = async () => {
    if (!deletingEnrollment) return;
    await unenroll.mutateAsync({
      enrollmentId: deletingEnrollment.id,
      courseId,
    });
    setDeletingEnrollment(null);
  };

  return (
    <>
      <div className="border rounded-lg overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Dipendente</TableHead>
              <TableHead>Stato</TableHead>
              <TableHead>Progresso</TableHead>
              <TableHead>Scadenza</TableHead>
              <TableHead className="w-12"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {enrollments.map((enrollment) => {
              const employee = enrollment.employees as {
                first_name: string;
                last_name: string;
                department: string | null;
              } | null;

              return (
                <TableRow key={enrollment.id}>
                  <TableCell>
                    <div>
                      <p className="font-medium">
                        {employee?.first_name} {employee?.last_name}
                      </p>
                      {employee?.department && (
                        <p className="text-sm text-muted-foreground">
                          {employee.department}
                        </p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge className={statusColors[enrollment.status]}>
                      {statusLabels[enrollment.status]}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2 min-w-32">
                      <Progress
                        value={enrollment.progress_percentage || 0}
                        className="h-2"
                      />
                      <span className="text-sm text-muted-foreground w-10">
                        {enrollment.progress_percentage || 0}%
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    {enrollment.due_date ? (
                      <div className="flex items-center gap-1 text-sm">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        {format(new Date(enrollment.due_date), "d MMM yyyy", {
                          locale: it,
                        })}
                      </div>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeletingEnrollment(enrollment)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <AlertDialog
        open={!!deletingEnrollment}
        onOpenChange={(open) => !open && setDeletingEnrollment(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Rimuovi iscrizione</AlertDialogTitle>
            <AlertDialogDescription>
              Sei sicuro di voler rimuovere questo dipendente dal corso?
              Tutti i progressi verranno persi.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Rimuovi
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
