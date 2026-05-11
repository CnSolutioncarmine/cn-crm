import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  Clock,
  Video,
  FileText,
  Type,
} from "lucide-react";
import { useCourseLesson, useCourseLessons } from "@/hooks/useCourseLessons";
import { useMarkLessonComplete, useLessonProgressForCourse } from "@/hooks/useLessonProgress";

export default function LezionePlayer() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [isCompleting, setIsCompleting] = useState(false);

  const { data: lessonData, isLoading } = useCourseLesson(id);
  const lesson = lessonData as (typeof lessonData & { training_courses?: { id: string; title: string } }) | undefined;
  
  const courseId = lesson?.training_courses?.id;
  const { data: allLessons } = useCourseLessons(courseId);
  const { data: progressData } = useLessonProgressForCourse(courseId);
  const markComplete = useMarkLessonComplete();

  const completedLessonIds = new Set(
    progressData?.filter((p) => p.completed).map((p) => p.lesson_id) || []
  );

  const isCompleted = id ? completedLessonIds.has(id) : false;

  const currentIndex = allLessons?.findIndex((l) => l.id === id) ?? -1;
  const prevLesson = currentIndex > 0 ? allLessons?.[currentIndex - 1] : null;
  const nextLesson = currentIndex < (allLessons?.length || 0) - 1 ? allLessons?.[currentIndex + 1] : null;

  const handleMarkComplete = async () => {
    if (!id || !courseId || isCompleted) return;
    setIsCompleting(true);
    try {
      await markComplete.mutateAsync({ lessonId: id, courseId });
    } finally {
      setIsCompleting(false);
    }
  };

  if (isLoading) {
    return (
      <AppLayout>
        <div className="space-y-4">
          <div className="h-8 w-48 bg-muted animate-pulse rounded" />
          <div className="h-96 bg-muted animate-pulse rounded-lg" />
        </div>
      </AppLayout>
    );
  }

  if (!lesson) {
    return (
      <AppLayout>
        <div className="text-center py-12">
          <h2 className="text-xl font-semibold mb-2">Lezione non trovata</h2>
          <Button onClick={() => navigate("/formazione")}>
            Torna ai miei corsi
          </Button>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6 max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-start gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(`/formazione/corso/${courseId}`)}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1">
            <p className="text-sm text-muted-foreground mb-1">
              {lesson.training_courses?.title}
            </p>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold">{lesson.title}</h1>
              {isCompleted && (
                <Badge className="bg-green-100 text-green-800">
                  <CheckCircle className="h-3 w-3 mr-1" />
                  Completata
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <Clock className="h-4 w-4" />
                {lesson.duration_minutes} min
              </span>
              <span className="flex items-center gap-1">
                {lesson.content_type === "video" && <Video className="h-4 w-4" />}
                {lesson.content_type === "pdf" && <FileText className="h-4 w-4" />}
                {lesson.content_type === "testo" && <Type className="h-4 w-4" />}
                {lesson.content_type === "video" ? "Video" : lesson.content_type === "pdf" ? "PDF" : "Testo"}
              </span>
            </div>
          </div>
        </div>

        {/* Content */}
        <Card>
          <CardContent className="p-0">
            {lesson.content_type === "video" && lesson.content_url && (
              <div className="aspect-video">
                {lesson.content_url.includes("youtube") ? (
                  <iframe
                    src={lesson.content_url.replace("watch?v=", "embed/")}
                    className="w-full h-full rounded-lg"
                    allowFullScreen
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  />
                ) : lesson.content_url.includes("vimeo") ? (
                  <iframe
                    src={lesson.content_url.replace("vimeo.com", "player.vimeo.com/video")}
                    className="w-full h-full rounded-lg"
                    allowFullScreen
                  />
                ) : (
                  <video
                    src={lesson.content_url}
                    controls
                    className="w-full h-full rounded-lg"
                  />
                )}
              </div>
            )}

            {lesson.content_type === "pdf" && lesson.content_url && (
              <div className="aspect-[4/3]">
                <iframe
                  src={lesson.content_url}
                  className="w-full h-full rounded-lg"
                  title={lesson.title}
                />
              </div>
            )}

            {lesson.content_type === "testo" && lesson.content_text && (
              <div className="p-6 prose max-w-none">
                <div className="whitespace-pre-wrap">{lesson.content_text}</div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Description */}
        {lesson.description && (
          <Card>
            <CardContent className="pt-6">
              <p className="text-muted-foreground">{lesson.description}</p>
            </CardContent>
          </Card>
        )}

        {/* Actions */}
        <div className="flex items-center justify-between gap-4">
          <div>
            {prevLesson && (
              <Button
                variant="outline"
                onClick={() => navigate(`/formazione/lezione/${prevLesson.id}`)}
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Lezione precedente
              </Button>
            )}
          </div>

          <div className="flex items-center gap-3">
            {!isCompleted && (
              <Button
                onClick={handleMarkComplete}
                disabled={isCompleting || markComplete.isPending}
                className="bg-green-600 hover:bg-green-700"
              >
                <CheckCircle className="h-4 w-4 mr-2" />
                Segna come completata
              </Button>
            )}

            {nextLesson && (
              <Button onClick={() => navigate(`/formazione/lezione/${nextLesson.id}`)}>
                Prossima lezione
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            )}
          </div>
        </div>

        {/* Lesson Navigation */}
        {allLessons && allLessons.length > 1 && (
          <Card>
            <CardContent className="pt-6">
              <h3 className="font-semibold mb-4">Tutte le lezioni</h3>
              <div className="space-y-2">
                {allLessons.map((l, index) => {
                  const isActive = l.id === id;
                  const isLessonCompleted = completedLessonIds.has(l.id);

                  return (
                    <div
                      key={l.id}
                      className={`p-3 rounded-lg cursor-pointer transition-colors ${
                        isActive
                          ? "bg-primary/10 border border-primary"
                          : isLessonCompleted
                          ? "bg-green-50 hover:bg-green-100"
                          : "hover:bg-muted"
                      }`}
                      onClick={() => navigate(`/formazione/lezione/${l.id}`)}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex items-center justify-center w-6 h-6 rounded-full text-xs font-semibold ${
                            isLessonCompleted
                              ? "bg-green-500 text-white"
                              : isActive
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted"
                          }`}
                        >
                          {isLessonCompleted ? (
                            <CheckCircle className="h-3 w-3" />
                          ) : (
                            index + 1
                          )}
                        </div>
                        <span className={isActive ? "font-medium" : ""}>
                          {l.title}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </AppLayout>
  );
}
