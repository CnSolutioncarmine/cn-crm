import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
} from "@/components/ui/alert-dialog";
import { Video, FileText, Type, MoreVertical, Pencil, Trash2, GripVertical, Clock } from "lucide-react";
import { useCourseLessons, useDeleteLesson, type CourseLesson } from "@/hooks/useCourseLessons";
import { LessonFormDialog } from "./LessonFormDialog";

interface LessonListProps {
  courseId: string;
  isEditable?: boolean;
}

const contentTypeIcons = {
  video: Video,
  pdf: FileText,
  testo: Type,
};

const contentTypeLabels = {
  video: "Video",
  pdf: "PDF",
  testo: "Testo",
};

export function LessonList({ courseId, isEditable = false }: LessonListProps) {
  const { data: lessons, isLoading } = useCourseLessons(courseId);
  const deleteLesson = useDeleteLesson();
  const [editingLesson, setEditingLesson] = useState<CourseLesson | null>(null);
  const [deletingLesson, setDeletingLesson] = useState<CourseLesson | null>(null);

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-16 bg-muted animate-pulse rounded-lg" />
        ))}
      </div>
    );
  }

  if (!lessons?.length) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <FileText className="h-12 w-12 mx-auto mb-2 opacity-50" />
        <p>Nessuna lezione ancora</p>
        {isEditable && (
          <p className="text-sm">Aggiungi la prima lezione al corso</p>
        )}
      </div>
    );
  }

  const handleDelete = async () => {
    if (!deletingLesson) return;
    await deleteLesson.mutateAsync({
      id: deletingLesson.id,
      courseId: deletingLesson.course_id,
    });
    setDeletingLesson(null);
  };

  return (
    <>
      <div className="space-y-2">
        {lessons.map((lesson, index) => {
          const Icon = contentTypeIcons[lesson.content_type];

          return (
            <Card
              key={lesson.id}
              className="p-4 flex items-center gap-4 hover:shadow-sm transition-shadow"
            >
              {isEditable && (
                <GripVertical className="h-5 w-5 text-muted-foreground cursor-grab" />
              )}

              <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 text-primary font-semibold text-sm">
                {index + 1}
              </div>

              <div className="flex-1 min-w-0">
                <h4 className="font-medium truncate">{lesson.title}</h4>
                {lesson.description && (
                  <p className="text-sm text-muted-foreground truncate">
                    {lesson.description}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Clock className="h-4 w-4" />
                  <span>{lesson.duration_minutes} min</span>
                </div>

                <Badge variant="outline" className="flex items-center gap-1">
                  <Icon className="h-3 w-3" />
                  {contentTypeLabels[lesson.content_type]}
                </Badge>

                {isEditable && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon">
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => setEditingLesson(lesson)}>
                        <Pencil className="h-4 w-4 mr-2" />
                        Modifica
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => setDeletingLesson(lesson)}
                        className="text-destructive"
                      >
                        <Trash2 className="h-4 w-4 mr-2" />
                        Elimina
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      <LessonFormDialog
        open={!!editingLesson}
        onOpenChange={(open) => !open && setEditingLesson(null)}
        courseId={courseId}
        lesson={editingLesson}
      />

      <AlertDialog open={!!deletingLesson} onOpenChange={(open) => !open && setDeletingLesson(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Elimina lezione</AlertDialogTitle>
            <AlertDialogDescription>
              Sei sicuro di voler eliminare la lezione "{deletingLesson?.title}"?
              Questa azione non può essere annullata.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
