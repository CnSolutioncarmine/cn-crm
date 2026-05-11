import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { BookOpen, Clock, Play, CheckCircle, Video, FileText, Type } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

interface CustomerCourse {
  id: string;
  title: string;
  description: string | null;
  category: string;
  total_duration_minutes: number | null;
  thumbnail_url: string | null;
}

interface CustomerLesson {
  id: string;
  course_id: string;
  title: string;
  description: string | null;
  content_type: "video" | "pdf" | "testo";
  content_url: string | null;
  content_text: string | null;
  position: number;
  duration_minutes: number | null;
}

interface LessonProgress {
  lesson_id: string;
  completed: boolean;
}

interface CustomerTrainingSectionProps {
  customerId: string;
  clientId: string;
}

const contentTypeIcons = {
  video: Video,
  pdf: FileText,
  testo: Type,
};

export function CustomerTrainingSection({ customerId, clientId }: CustomerTrainingSectionProps) {
  const [courses, setCourses] = useState<CustomerCourse[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<CustomerCourse | null>(null);
  const [lessons, setLessons] = useState<CustomerLesson[]>([]);
  const [progress, setProgress] = useState<LessonProgress[]>([]);
  const [selectedLesson, setSelectedLesson] = useState<CustomerLesson | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadCourses();
  }, [clientId]);

  const loadCourses = async () => {
    setLoading(true);
    try {
      // Get machines for this client to find relevant courses
      const { data: machines } = await supabase
        .from("machines")
        .select("brand, model")
        .eq("client_id", clientId);

      if (!machines || machines.length === 0) {
        setCourses([]);
        setLoading(false);
        return;
      }

      // Get courses for these machine models
      const brandModels = machines.map((m) => ({ brand: m.brand, model: m.model }));

      const { data: courseIds } = await supabase
        .from("customer_course_machines")
        .select("course_id")
        .or(brandModels.map((bm) => `and(brand.eq.${bm.brand},model.eq.${bm.model})`).join(","));

      if (!courseIds || courseIds.length === 0) {
        setCourses([]);
        setLoading(false);
        return;
      }

      const uniqueCourseIds = [...new Set(courseIds.map((c) => c.course_id))];

      const { data: coursesData } = await supabase
        .from("customer_training_courses")
        .select("*")
        .in("id", uniqueCourseIds)
        .eq("status", "pubblicato");

      setCourses((coursesData as CustomerCourse[]) || []);

      // Load progress
      const { data: progressData } = await supabase
        .from("customer_lesson_progress")
        .select("lesson_id, completed")
        .eq("customer_user_id", customerId);

      setProgress((progressData as LessonProgress[]) || []);
    } catch (error) {
      console.error("Error loading courses:", error);
    } finally {
      setLoading(false);
    }
  };

  const loadLessons = async (courseId: string) => {
    const { data } = await supabase
      .from("customer_course_lessons")
      .select("*")
      .eq("course_id", courseId)
      .order("position", { ascending: true });

    setLessons((data as CustomerLesson[]) || []);
  };

  const handleSelectCourse = async (course: CustomerCourse) => {
    setSelectedCourse(course);
    setSelectedLesson(null);
    await loadLessons(course.id);
  };

  const handleMarkComplete = async (lessonId: string) => {
    try {
      await supabase.from("customer_lesson_progress").upsert(
        {
          customer_user_id: customerId,
          lesson_id: lessonId,
          completed: true,
          completed_at: new Date().toISOString(),
        },
        { onConflict: "customer_user_id,lesson_id" }
      );

      setProgress((prev) => {
        const existing = prev.find((p) => p.lesson_id === lessonId);
        if (existing) {
          return prev.map((p) => (p.lesson_id === lessonId ? { ...p, completed: true } : p));
        }
        return [...prev, { lesson_id: lessonId, completed: true }];
      });

      toast.success("Lezione completata!");
    } catch (error) {
      toast.error("Errore nel salvataggio");
    }
  };

  const completedLessonIds = new Set(progress.filter((p) => p.completed).map((p) => p.lesson_id));

  const getCourseProgress = (courseId: string) => {
    const courseLessons = lessons.filter((l) => l.course_id === courseId);
    if (courseLessons.length === 0) return 0;
    const completed = courseLessons.filter((l) => completedLessonIds.has(l.id)).length;
    return Math.round((completed / courseLessons.length) * 100);
  };

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2].map((i) => (
          <div key={i} className="h-32 bg-muted animate-pulse rounded-lg" />
        ))}
      </div>
    );
  }

  if (courses.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <BookOpen className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
          <h3 className="font-semibold mb-2">Nessun corso disponibile</h3>
          <p className="text-sm text-muted-foreground">
            Non ci sono tutorial o guide disponibili per i tuoi prodotti al momento.
          </p>
        </CardContent>
      </Card>
    );
  }

  // Show lesson player
  if (selectedLesson) {
    const Icon = contentTypeIcons[selectedLesson.content_type];
    const isCompleted = completedLessonIds.has(selectedLesson.id);

    return (
      <div className="space-y-4">
        <Button variant="ghost" onClick={() => setSelectedLesson(null)}>
          ← Torna alle lezioni
        </Button>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>{selectedLesson.title}</CardTitle>
                <div className="flex items-center gap-2 mt-2 text-sm text-muted-foreground">
                  <Clock className="h-4 w-4" />
                  <span>{selectedLesson.duration_minutes} min</span>
                  <Icon className="h-4 w-4 ml-2" />
                </div>
              </div>
              {isCompleted && (
                <Badge className="bg-green-100 text-green-800">
                  <CheckCircle className="h-3 w-3 mr-1" />
                  Completata
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {selectedLesson.content_type === "video" && selectedLesson.content_url && (
              <div className="aspect-video rounded-lg overflow-hidden bg-black">
                {selectedLesson.content_url.includes("youtube") ? (
                  <iframe
                    src={selectedLesson.content_url.replace("watch?v=", "embed/")}
                    className="w-full h-full"
                    allowFullScreen
                  />
                ) : (
                  <video src={selectedLesson.content_url} controls className="w-full h-full" />
                )}
              </div>
            )}

            {selectedLesson.content_type === "pdf" && selectedLesson.content_url && (
              <iframe src={selectedLesson.content_url} className="w-full h-96 rounded-lg border" />
            )}

            {selectedLesson.content_type === "testo" && selectedLesson.content_text && (
              <div className="prose max-w-none p-4 bg-muted rounded-lg">
                <div className="whitespace-pre-wrap">{selectedLesson.content_text}</div>
              </div>
            )}

            {selectedLesson.description && (
              <p className="text-muted-foreground">{selectedLesson.description}</p>
            )}

            {!isCompleted && (
              <Button
                onClick={() => handleMarkComplete(selectedLesson.id)}
                className="bg-green-600 hover:bg-green-700"
              >
                <CheckCircle className="h-4 w-4 mr-2" />
                Segna come completata
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  // Show lessons list for selected course
  if (selectedCourse) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" onClick={() => setSelectedCourse(null)}>
          ← Torna ai corsi
        </Button>

        <Card>
          <CardHeader>
            <CardTitle>{selectedCourse.title}</CardTitle>
            {selectedCourse.description && (
              <p className="text-sm text-muted-foreground">{selectedCourse.description}</p>
            )}
          </CardHeader>
          <CardContent>
            {lessons.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">Nessuna lezione disponibile</p>
            ) : (
              <div className="space-y-2">
                {lessons.map((lesson, index) => {
                  const Icon = contentTypeIcons[lesson.content_type];
                  const isCompleted = completedLessonIds.has(lesson.id);

                  return (
                    <div
                      key={lesson.id}
                      className={`p-4 rounded-lg border cursor-pointer transition-colors hover:bg-muted/50 ${
                        isCompleted ? "bg-green-50 border-green-200" : ""
                      }`}
                      onClick={() => setSelectedLesson(lesson)}
                    >
                      <div className="flex items-center gap-4">
                        <div
                          className={`flex items-center justify-center w-8 h-8 rounded-full font-semibold text-sm ${
                            isCompleted ? "bg-green-500 text-white" : "bg-primary/10 text-primary"
                          }`}
                        >
                          {isCompleted ? <CheckCircle className="h-4 w-4" /> : index + 1}
                        </div>
                        <div className="flex-1">
                          <h4 className="font-medium">{lesson.title}</h4>
                        </div>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Clock className="h-4 w-4" />
                          {lesson.duration_minutes} min
                          <Icon className="h-4 w-4 ml-2" />
                        </div>
                        <Button size="sm" variant={isCompleted ? "outline" : "default"}>
                          <Play className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  // Show courses list
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {courses.map((course) => {
        const duration = course.total_duration_minutes || 0;
        const hours = Math.floor(duration / 60);
        const minutes = duration % 60;
        const durationText = hours > 0 ? `${hours}h ${minutes}min` : `${minutes}min`;

        return (
          <Card
            key={course.id}
            className="cursor-pointer hover:shadow-lg transition-shadow"
            onClick={() => handleSelectCourse(course)}
          >
            <CardHeader>
              <div className="flex items-start justify-between">
                <CardTitle className="text-lg">{course.title}</CardTitle>
                <Badge variant="secondary">{course.category}</Badge>
              </div>
            </CardHeader>
            <CardContent>
              {course.description && (
                <p className="text-sm text-muted-foreground mb-4 line-clamp-2">
                  {course.description}
                </p>
              )}
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <div className="flex items-center gap-1">
                  <Clock className="h-4 w-4" />
                  <span>{durationText}</span>
                </div>
                <div className="flex items-center gap-1">
                  <BookOpen className="h-4 w-4" />
                  <span>Tutorial</span>
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
