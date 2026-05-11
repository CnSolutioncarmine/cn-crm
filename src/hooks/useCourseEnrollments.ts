import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuthContext } from "@/contexts/AuthContext";
import { toast } from "sonner";

export type EnrollmentStatus = "non_iniziato" | "in_corso" | "completato";

export interface CourseEnrollment {
  id: string;
  course_id: string;
  employee_id: string;
  status: EnrollmentStatus;
  progress_percentage: number | null;
  started_at: string | null;
  completed_at: string | null;
  due_date: string | null;
  assigned_by: string | null;
  created_at: string;
  updated_at: string;
  employees?: {
    id: string;
    first_name: string;
    last_name: string;
    department: string | null;
  };
  training_courses?: {
    id: string;
    title: string;
    category: string;
    total_duration_minutes: number | null;
    thumbnail_url: string | null;
  };
}

export function useMyEnrollments() {
  const { user } = useAuthContext();

  return useQuery({
    queryKey: ["my-enrollments", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      // First get employee id
      const { data: employee } = await supabase
        .from("employees")
        .select("id")
        .eq("user_id", user.id)
        .single();

      if (!employee) return [];

      const { data, error } = await supabase
        .from("course_enrollments")
        .select(`
          *,
          training_courses (
            id,
            title,
            category,
            total_duration_minutes,
            thumbnail_url,
            description
          )
        `)
        .eq("employee_id", employee.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as CourseEnrollment[];
    },
    enabled: !!user?.id,
  });
}

export function useCourseEnrollments(courseId: string | undefined) {
  return useQuery({
    queryKey: ["course-enrollments", courseId],
    queryFn: async () => {
      if (!courseId) return [];

      const { data, error } = await supabase
        .from("course_enrollments")
        .select(`
          *,
          employees (
            id,
            first_name,
            last_name,
            department
          )
        `)
        .eq("course_id", courseId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as CourseEnrollment[];
    },
    enabled: !!courseId,
  });
}

export function useEnrollment(courseId: string | undefined) {
  const { user } = useAuthContext();

  return useQuery({
    queryKey: ["enrollment", courseId, user?.id],
    queryFn: async () => {
      if (!courseId || !user?.id) return null;

      const { data: employee } = await supabase
        .from("employees")
        .select("id")
        .eq("user_id", user.id)
        .single();

      if (!employee) return null;

      const { data, error } = await supabase
        .from("course_enrollments")
        .select("*")
        .eq("course_id", courseId)
        .eq("employee_id", employee.id)
        .maybeSingle();

      if (error) throw error;
      return data as CourseEnrollment | null;
    },
    enabled: !!courseId && !!user?.id,
  });
}

export function useEnrollEmployee() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      courseId,
      employeeId,
      dueDate,
    }: {
      courseId: string;
      employeeId: string;
      dueDate?: string;
    }) => {
      const { data: user } = await supabase.auth.getUser();

      const { data, error } = await supabase
        .from("course_enrollments")
        .insert({
          course_id: courseId,
          employee_id: employeeId,
          due_date: dueDate,
          assigned_by: user.user?.id,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["course-enrollments", variables.courseId] });
      queryClient.invalidateQueries({ queryKey: ["my-enrollments"] });
      toast.success("Dipendente iscritto al corso");
    },
    onError: (error) => {
      if (error.message.includes("duplicate")) {
        toast.error("Il dipendente è già iscritto a questo corso");
      } else {
        toast.error("Errore nell'iscrizione: " + error.message);
      }
    },
  });
}

export function useEnrollMultipleEmployees() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      courseId,
      employeeIds,
      dueDate,
    }: {
      courseId: string;
      employeeIds: string[];
      dueDate?: string;
    }) => {
      const { data: user } = await supabase.auth.getUser();

      const enrollments = employeeIds.map((employeeId) => ({
        course_id: courseId,
        employee_id: employeeId,
        due_date: dueDate,
        assigned_by: user.user?.id,
      }));

      const { data, error } = await supabase
        .from("course_enrollments")
        .upsert(enrollments, { onConflict: "course_id,employee_id" })
        .select();

      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["course-enrollments", variables.courseId] });
      queryClient.invalidateQueries({ queryKey: ["my-enrollments"] });
      toast.success(`${variables.employeeIds.length} dipendenti iscritti al corso`);
    },
    onError: (error) => {
      toast.error("Errore nell'iscrizione: " + error.message);
    },
  });
}

export function useUnenrollEmployee() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ enrollmentId, courseId }: { enrollmentId: string; courseId: string }) => {
      const { error } = await supabase
        .from("course_enrollments")
        .delete()
        .eq("id", enrollmentId);

      if (error) throw error;
      return { courseId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["course-enrollments", data.courseId] });
      queryClient.invalidateQueries({ queryKey: ["my-enrollments"] });
      toast.success("Iscrizione rimossa");
    },
    onError: (error) => {
      toast.error("Errore nella rimozione: " + error.message);
    },
  });
}
