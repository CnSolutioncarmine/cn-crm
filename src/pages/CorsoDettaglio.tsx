import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  ArrowLeft,
  Clock,
  CheckCircle,
  Play,
  FileText,
  Video,
  Type,
} from "lucide-react";
import { useTrainingCourse } from "@/hooks/useTrainingCourses";
import { useCourseLessons } from "@/hooks/useCourseLessons";
import { useEnrollment } from "@/hooks/useCourseEnrollments";
import { useLessonProgressForCourse } from "@/hooks/useLessonProgress";

const categoryLabels: Record<string, string> = {
  sicurezza: "Sicurezza",
  tecnica: "Tecnica",
  commerciale: "Commerciale",
  soft_skills: "Soft Skills",
  onboarding: "Onboarding",
  altro: "Altro",
};

const contentTypeIcons = {
  video: Video,
  pdf: FileText,
  testo: Type,
};

export default function CorsoDettaglio() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data: course, isLoading: loadingCourse } = useTrainingCourse(id);
  const { data: lessons, isLoading: loadingLessons } = useCourseLessons(id);
  const { data: enrollment } = useEnrollment(id);
  const { data: progressData } = useLessonProgressForCourse(id);

  const completedLessonIds = new Set(
    progressData?.filter((p) => p.completed).map((p) => p.lesson_id) || []
  );

  const progress = enrollment?.progress_percentage || 0;
  const completedCount = completedLessonIds.size;
  const totalLessons = lessons?.length || 0;

  if (loadingCourse) {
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
          <Button onClick={() => navigate("/formazione")}>
            Torna ai miei corsi
          </Button>
        </div>
      </AppLayout>
    );
  }

  const duration = course.total_duration_minutes || 0;
  const hours = Math.floor(duration / 60);
  const minutes = duration % 60;
  const durationText = hours > 0 ? `${hours}h ${minutes}min` : `${minutes}min`;

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-start gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("/formazione")}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-2xl font-bold">{course.title}</h1>
              <Badge variant="secondary">
                {categoryLabels[course.category]}
              </Badge>
            </div>
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <Clock className="h-4 w-4" />
                {durationText}
              </span>
              <span className="flex items-center gap-1">
                <FileText className="h-4 w-4" />
                {totalLessons} lezioni
              </span>
              {enrollment?.status === "completato" && (
                <Badge className="bg-green-100 text-green-800">
                  <CheckCircle className="h-3 w-3 mr-1" />
                  Completato
                </Badge>
              )}
            </div>
          </div>
        </div>

        {/* Progress */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-2">
              <span className="font-medium">Il tuo progresso</span>
              <span className="text-lg font-bold">{progress}%</span>
            </div>
            <Progress value={progress} className="h-3" />
            <p className="text-sm text-muted-foreground mt-2">
              {completedCount} di {totalLessons} lezioni completate
            </p>
          </CardContent>
        </Card>

        {/* Description */}
        {course.description && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Descrizione</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">{course.description}</p>
            </CardContent>
          </Card>
        )}

        {/* Lessons */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Lezioni</CardTitle>
          </CardHeader>
          <CardContent>
            {loadingLessons ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-16 bg-muted animate-pulse rounded-lg" />
                ))}
              </div>
            ) : lessons?.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                Nessuna lezione disponibile
              </p>
            ) : (
              <div className="space-y-2">
                {lessons?.map((lesson, index) => {
                  const Icon = contentTypeIcons[lesson.content_type];
                  const isCompleted = completedLessonIds.has(lesson.id);

                  return (
                    <div
                      key={lesson.id}
                      className={`p-4 rounded-lg border cursor-pointer transition-colors hover:bg-muted/50 ${
                        isCompleted ? "bg-green-50 border-green-200" : ""
                      }`}
                      onClick={() =>
                        navigate(`/formazione/lezione/${lesson.id}`)
                      }
                    >
                      <div className="flex items-center gap-4">
                        <div
                          className={`flex items-center justify-center w-8 h-8 rounded-full font-semibold text-sm ${
                            isCompleted
                              ? "bg-green-500 text-white"
                              : "bg-primary/10 text-primary"
                          }`}
                        >
                          {isCompleted ? (
                            <CheckCircle className="h-4 w-4" />
                          ) : (
                            index + 1
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <h4 className="font-medium">{lesson.title}</h4>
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
                          </Badge>
                          <Button size="sm" variant={isCompleted ? "outline" : "default"}>
                            <Play className="h-4 w-4 mr-1" />
                            {isCompleted ? "Rivedi" : "Inizia"}
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
