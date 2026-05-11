import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export type LessonContentType = "video" | "pdf" | "testo";

export interface CourseLesson {
  id: string;
  course_id: string;
  title: string;
  description: string | null;
  content_type: LessonContentType;
  content_url: string | null;
  content_text: string | null;
  position: number;
  duration_minutes: number | null;
  created_at: string;
  updated_at: string;
}

export interface CreateLessonData {
  course_id: string;
  title: string;
  description?: string;
  content_type: LessonContentType;
  content_url?: string;
  content_text?: string;
  duration_minutes?: number;
}

export interface UpdateLessonData extends Partial<Omit<CreateLessonData, "course_id">> {
  position?: number;
}

export function useCourseLessons(courseId: string | undefined) {
  return useQuery({
    queryKey: ["course-lessons", courseId],
    queryFn: async () => {
      if (!courseId) return [];

      const { data, error } = await supabase
        .from("course_lessons")
        .select("*")
        .eq("course_id", courseId)
        .order("position", { ascending: true });

      if (error) throw error;
      return data as CourseLesson[];
    },
    enabled: !!courseId,
  });
}

export function useCourseLesson(id: string | undefined) {
  return useQuery({
    queryKey: ["course-lesson", id],
    queryFn: async () => {
      if (!id) return null;

      const { data, error } = await supabase
        .from("course_lessons")
        .select("*, training_courses(*)")
        .eq("id", id)
        .single();

      if (error) throw error;
      return data as CourseLesson & { training_courses: { id: string; title: string } };
    },
    enabled: !!id,
  });
}

export function useCreateLesson() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateLessonData) => {
      // Get current max position
      const { data: lessons } = await supabase
        .from("course_lessons")
        .select("position")
        .eq("course_id", data.course_id)
        .order("position", { ascending: false })
        .limit(1);

      const nextPosition = lessons && lessons.length > 0 ? lessons[0].position + 1 : 0;

      const { data: lesson, error } = await supabase
        .from("course_lessons")
        .insert({
          ...data,
          position: nextPosition,
        })
        .select()
        .single();

      if (error) throw error;

      // Update course total duration
      await updateCourseDuration(data.course_id);

      return lesson;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["course-lessons", data.course_id] });
      queryClient.invalidateQueries({ queryKey: ["training-course", data.course_id] });
      toast.success("Lezione aggiunta con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiunta della lezione: " + error.message);
    },
  });
}

export function useUpdateLesson() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateLessonData }) => {
      const { data: lesson, error } = await supabase
        .from("course_lessons")
        .update(data)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;

      // Update course total duration
      await updateCourseDuration(lesson.course_id);

      return lesson;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["course-lessons", data.course_id] });
      queryClient.invalidateQueries({ queryKey: ["course-lesson", data.id] });
      queryClient.invalidateQueries({ queryKey: ["training-course", data.course_id] });
      toast.success("Lezione aggiornata con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiornamento della lezione: " + error.message);
    },
  });
}

export function useDeleteLesson() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, courseId }: { id: string; courseId: string }) => {
      const { error } = await supabase
        .from("course_lessons")
        .delete()
        .eq("id", id);

      if (error) throw error;

      // Update course total duration
      await updateCourseDuration(courseId);

      return { courseId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["course-lessons", data.courseId] });
      queryClient.invalidateQueries({ queryKey: ["training-course", data.courseId] });
      toast.success("Lezione eliminata con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'eliminazione della lezione: " + error.message);
    },
  });
}

export function useReorderLessons() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ courseId, lessonIds }: { courseId: string; lessonIds: string[] }) => {
      // Update positions for all lessons
      const updates = lessonIds.map((id, index) =>
        supabase
          .from("course_lessons")
          .update({ position: index })
          .eq("id", id)
      );

      await Promise.all(updates);
      return { courseId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["course-lessons", data.courseId] });
    },
    onError: (error) => {
      toast.error("Errore nel riordinamento delle lezioni: " + error.message);
    },
  });
}

async function updateCourseDuration(courseId: string) {
  const { data: lessons } = await supabase
    .from("course_lessons")
    .select("duration_minutes")
    .eq("course_id", courseId);

  const totalDuration = lessons?.reduce((sum, l) => sum + (l.duration_minutes || 0), 0) || 0;

  await supabase
    .from("training_courses")
    .update({ total_duration_minutes: totalDuration })
    .eq("id", courseId);
}
