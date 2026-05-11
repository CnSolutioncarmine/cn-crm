import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LessonList } from "@/components/training/LessonList";
import { LessonFormDialog } from "@/components/training/LessonFormDialog";
import { CourseFormDialog } from "@/components/training/CourseFormDialog";
import { CourseAssignmentDialog } from "@/components/training/CourseAssignmentDialog";
import { EnrollmentsList } from "@/components/training/EnrollmentsList";
import {
  ArrowLeft,
  Plus,
  Pencil,
  Send,
  Users,
  Clock,
  BookOpen,
  FileText,
} from "lucide-react";
import { useTrainingCourse, usePublishCourse } from "@/hooks/useTrainingCourses";
import { useCourseLessons } from "@/hooks/useCourseLessons";
import { useCourseEnrollments } from "@/hooks/useCourseEnrollments";

const categoryLabels: Record<string, string> = {
  sicurezza: "Sicurezza",
  tecnica: "Tecnica",
  commerciale: "Commerciale",
  soft_skills: "Soft Skills",
  onboarding: "Onboarding",
  altro: "Altro",
};

const statusLabels: Record<string, string> = {
  bozza: "Bozza",
  pubblicato: "Pubblicato",
  archiviato: "Archiviato",
};

const statusColors: Record<string, string> = {
  bozza: "bg-yellow-100 text-yellow-800",
  pubblicato: "bg-green-100 text-green-800",
  archiviato: "bg-gray-100 text-gray-800",
};

export default function CorsoDettaglioAdmin() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [lessonFormOpen, setLessonFormOpen] = useState(false);
  const [courseFormOpen, setCourseFormOpen] = useState(false);
  const [assignmentOpen, setAssignmentOpen] = useState(false);

  const { data: course, isLoading } = useTrainingCourse(id);
  const { data: lessons } = useCourseLessons(id);
  const { data: enrollments } = useCourseEnrollments(id);
  const publishCourse = usePublishCourse();

  if (isLoading) {
    return (
      <AppLayout>
        <div className="space-y-4">
          <div className="h-8 w-48 bg-muted animate-pulse rounded" />
          <div className="h-64 bg-muted animate-pulse rounded-lg" />
        </div>
      </AppLayout>
    );
  }

  if (!course) {
    return (
      <AppLayout>
        <div className="text-center py-12">
          <h2 className="text-xl font-semibold mb-2">Corso non trovato</h2>
          <Button onClick={() => navigate("/hr/formazione")}>
            Torna alla lista
          </Button>
        </div>
      </AppLayout>
    );
  }

  const duration = course.total_duration_minutes || 0;
  const hours = Math.floor(duration / 60);
  const minutes = duration % 60;
  const durationText = hours > 0 ? `${hours}h ${minutes}min` : `${minutes}min`;

  const handlePublish = async () => {
    await publishCourse.mutateAsync(course.id);
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate("/hr/formazione")}
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-2xl font-bold">{course.title}</h1>
                <Badge className={statusColors[course.status]}>
                  {statusLabels[course.status]}
                </Badge>
              </div>
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <span>{categoryLabels[course.category]}</span>
                <span className="flex items-center gap-1">
                  <Clock className="h-4 w-4" />
                  {durationText}
                </span>
                <span className="flex items-center gap-1">
                  <FileText className="h-4 w-4" />
                  {lessons?.length || 0} lezioni
                </span>
                <span className="flex items-center gap-1">
                  <Users className="h-4 w-4" />
                  {enrollments?.length || 0} iscritti
                </span>
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setCourseFormOpen(true)}>
              <Pencil className="h-4 w-4 mr-2" />
              Modifica
            </Button>
            {course.status === "bozza" && (
              <Button onClick={handlePublish} disabled={publishCourse.isPending}>
                <Send className="h-4 w-4 mr-2" />
                Pubblica
              </Button>
            )}
          </div>
        </div>

        {/* Description */}
        {course.description && (
          <Card>
            <CardContent className="pt-6">
              <p className="text-muted-foreground">{course.description}</p>
            </CardContent>
          </Card>
        )}

        {/* Tabs */}
        <Tabs defaultValue="lessons">
          <TabsList>
            <TabsTrigger value="lessons" className="gap-2">
              <BookOpen className="h-4 w-4" />
              Lezioni ({lessons?.length || 0})
            </TabsTrigger>
            <TabsTrigger value="enrollments" className="gap-2">
              <Users className="h-4 w-4" />
              Iscritti ({enrollments?.length || 0})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="lessons" className="mt-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold">Lezioni del corso</h3>
              <Button onClick={() => setLessonFormOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Aggiungi Lezione
              </Button>
            </div>
            <LessonList courseId={course.id} isEditable />
          </TabsContent>

          <TabsContent value="enrollments" className="mt-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold">Dipendenti iscritti</h3>
              <Button onClick={() => setAssignmentOpen(true)}>
                <Users className="h-4 w-4 mr-2" />
                Assegna Corso
              </Button>
            </div>
            <EnrollmentsList courseId={course.id} />
          </TabsContent>
        </Tabs>
      </div>

      <LessonFormDialog
        open={lessonFormOpen}
        onOpenChange={setLessonFormOpen}
        courseId={course.id}
      />

      <CourseFormDialog
        open={courseFormOpen}
        onOpenChange={setCourseFormOpen}
        course={course}
      />

      <CourseAssignmentDialog
        open={assignmentOpen}
        onOpenChange={setAssignmentOpen}
        courseId={course.id}
        courseTitle={course.title}
      />
    </AppLayout>
  );
}
