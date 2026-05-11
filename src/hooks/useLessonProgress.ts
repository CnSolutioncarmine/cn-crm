import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuthContext } from "@/contexts/AuthContext";
import { toast } from "sonner";

export interface LessonProgress {
  id: string;
  enrollment_id: string;
  lesson_id: string;
  completed: boolean | null;
  completed_at: string | null;
  watch_time_seconds: number | null;
  last_position_seconds: number | null;
  created_at: string;
  updated_at: string;
}

export function useLessonProgressForEnrollment(enrollmentId: string | undefined) {
  return useQuery({
    queryKey: ["lesson-progress", enrollmentId],
    queryFn: async () => {
      if (!enrollmentId) return [];

      const { data, error } = await supabase
        .from("lesson_progress")
        .select("*")
        .eq("enrollment_id", enrollmentId);

      if (error) throw error;
      return data as LessonProgress[];
    },
    enabled: !!enrollmentId,
  });
}

export function useLessonProgressForCourse(courseId: string | undefined) {
  const { user } = useAuthContext();

  return useQuery({
    queryKey: ["lesson-progress-course", courseId, user?.id],
    queryFn: async () => {
      if (!courseId || !user?.id) return [];

      // Get employee and enrollment
      const { data: employee } = await supabase
        .from("employees")
        .select("id")
        .eq("user_id", user.id)
        .single();

      if (!employee) return [];

      const { data: enrollment } = await supabase
        .from("course_enrollments")
        .select("id")
        .eq("course_id", courseId)
        .eq("employee_id", employee.id)
        .single();

      if (!enrollment) return [];

      const { data, error } = await supabase
        .from("lesson_progress")
        .select("*")
        .eq("enrollment_id", enrollment.id);

      if (error) throw error;
      return data as LessonProgress[];
    },
    enabled: !!courseId && !!user?.id,
  });
}

export function useMarkLessonComplete() {
  const queryClient = useQueryClient();
  const { user } = useAuthContext();

  return useMutation({
    mutationFn: async ({ lessonId, courseId }: { lessonId: string; courseId: string }) => {
      if (!user?.id) throw new Error("Utente non autenticato");

      // Get employee
      const { data: employee } = await supabase
        .from("employees")
        .select("id")
        .eq("user_id", user.id)
        .single();

      if (!employee) throw new Error("Dipendente non trovato");

      // Get or create enrollment
      let { data: enrollment } = await supabase
        .from("course_enrollments")
        .select("id")
        .eq("course_id", courseId)
        .eq("employee_id", employee.id)
        .single();

      if (!enrollment) {
        const { data: newEnrollment, error: enrollError } = await supabase
          .from("course_enrollments")
          .insert({
            course_id: courseId,
            employee_id: employee.id,
          })
          .select()
          .single();

        if (enrollError) throw enrollError;
        enrollment = newEnrollment;
      }

      // Upsert lesson progress
      const { data, error } = await supabase
        .from("lesson_progress")
        .upsert(
          {
            enrollment_id: enrollment.id,
            lesson_id: lessonId,
            completed: true,
            completed_at: new Date().toISOString(),
          },
          { onConflict: "enrollment_id,lesson_id" }
        )
        .select()
        .single();

      if (error) throw error;
      return { data, courseId, enrollmentId: enrollment.id };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["lesson-progress"] });
      queryClient.invalidateQueries({ queryKey: ["lesson-progress-course", result.courseId] });
      queryClient.invalidateQueries({ queryKey: ["my-enrollments"] });
      queryClient.invalidateQueries({ queryKey: ["enrollment", result.courseId] });
      toast.success("Lezione completata!");
    },
    onError: (error) => {
      toast.error("Errore nel salvataggio del progresso: " + error.message);
    },
  });
}

export function useUpdateWatchTime() {
  const queryClient = useQueryClient();
  const { user } = useAuthContext();

  return useMutation({
    mutationFn: async ({
      lessonId,
      courseId,
      watchTimeSeconds,
      lastPositionSeconds,
    }: {
      lessonId: string;
      courseId: string;
      watchTimeSeconds: number;
      lastPositionSeconds: number;
    }) => {
      if (!user?.id) throw new Error("Utente non autenticato");

      // Get employee
      const { data: employee } = await supabase
        .from("employees")
        .select("id")
        .eq("user_id", user.id)
        .single();

      if (!employee) throw new Error("Dipendente non trovato");

      // Get enrollment
      const { data: enrollment } = await supabase
        .from("course_enrollments")
        .select("id")
        .eq("course_id", courseId)
        .eq("employee_id", employee.id)
        .single();

      if (!enrollment) throw new Error("Iscrizione non trovata");

      // Upsert progress
      const { data, error } = await supabase
        .from("lesson_progress")
        .upsert(
          {
            enrollment_id: enrollment.id,
            lesson_id: lessonId,
            watch_time_seconds: watchTimeSeconds,
            last_position_seconds: lastPositionSeconds,
          },
          { onConflict: "enrollment_id,lesson_id" }
        )
        .select()
        .single();

      if (error) throw error;
      return { data, courseId };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["lesson-progress-course", result.courseId] });
    },
  });
}
