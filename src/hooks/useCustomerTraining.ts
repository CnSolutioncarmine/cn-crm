import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export type CourseStatus = "bozza" | "pubblicato" | "archiviato";
export type LessonContentType = "video" | "pdf" | "testo";

export interface CustomerTrainingCourse {
  id: string;
  company_id: string;
  title: string;
  description: string | null;
  category: string;
  status: CourseStatus;
  thumbnail_url: string | null;
  total_duration_minutes: number | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CustomerCourseLesson {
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
}

export interface CustomerCourseMachine {
  id: string;
  course_id: string;
  brand: string;
  model: string;
}

// Admin hooks
export function useCustomerTrainingCourses(status?: CourseStatus) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["customer-training-courses", currentCompany?.id, status],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      let query = supabase
        .from("customer_training_courses")
        .select("*")
        .eq("company_id", currentCompany.id)
        .order("created_at", { ascending: false });

      if (status) {
        query = query.eq("status", status);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as CustomerTrainingCourse[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCustomerTrainingCourse(id: string | undefined) {
  return useQuery({
    queryKey: ["customer-training-course", id],
    queryFn: async () => {
      if (!id) return null;

      const { data, error } = await supabase
        .from("customer_training_courses")
        .select("*")
        .eq("id", id)
        .single();

      if (error) throw error;
      return data as CustomerTrainingCourse;
    },
    enabled: !!id,
  });
}

export function useCreateCustomerCourse() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: {
      title: string;
      description?: string;
      category: string;
    }) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");

      const { data: user } = await supabase.auth.getUser();

      const { data: course, error } = await supabase
        .from("customer_training_courses")
        .insert({
          ...data,
          company_id: currentCompany.id,
          created_by: user.user?.id,
        })
        .select()
        .single();

      if (error) throw error;
      return course;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customer-training-courses"] });
      toast.success("Corso cliente creato con successo");
    },
    onError: (error) => {
      toast.error("Errore nella creazione: " + error.message);
    },
  });
}

export function useUpdateCustomerCourse() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<CustomerTrainingCourse> }) => {
      const { data: course, error } = await supabase
        .from("customer_training_courses")
        .update(data)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return course;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["customer-training-courses"] });
      queryClient.invalidateQueries({ queryKey: ["customer-training-course", variables.id] });
      toast.success("Corso aggiornato");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

export function useDeleteCustomerCourse() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("customer_training_courses")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customer-training-courses"] });
      toast.success("Corso eliminato");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

// Course machines association
export function useCourseMachines(courseId: string | undefined) {
  return useQuery({
    queryKey: ["course-machines", courseId],
    queryFn: async () => {
      if (!courseId) return [];

      const { data, error } = await supabase
        .from("customer_course_machines")
        .select("*")
        .eq("course_id", courseId);

      if (error) throw error;
      return data as CustomerCourseMachine[];
    },
    enabled: !!courseId,
  });
}

export function useAddCourseMachine() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ courseId, brand, model }: { courseId: string; brand: string; model: string }) => {
      const { data, error } = await supabase
        .from("customer_course_machines")
        .insert({ course_id: courseId, brand, model })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["course-machines", variables.courseId] });
      toast.success("Modello aggiunto");
    },
    onError: (error) => {
      if (error.message.includes("duplicate")) {
        toast.error("Modello già associato a questo corso");
      } else {
        toast.error("Errore: " + error.message);
      }
    },
  });
}

export function useRemoveCourseMachine() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, courseId }: { id: string; courseId: string }) => {
      const { error } = await supabase
        .from("customer_course_machines")
        .delete()
        .eq("id", id);

      if (error) throw error;
      return { courseId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["course-machines", data.courseId] });
      toast.success("Modello rimosso");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

// Customer lessons
export function useCustomerCourseLessons(courseId: string | undefined) {
  return useQuery({
    queryKey: ["customer-course-lessons", courseId],
    queryFn: async () => {
      if (!courseId) return [];

      const { data, error } = await supabase
        .from("customer_course_lessons")
        .select("*")
        .eq("course_id", courseId)
        .order("position", { ascending: true });

      if (error) throw error;
      return data as CustomerCourseLesson[];
    },
    enabled: !!courseId,
  });
}

export function useCreateCustomerLesson() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      course_id: string;
      title: string;
      description?: string;
      content_type: LessonContentType;
      content_url?: string;
      content_text?: string;
      duration_minutes?: number;
    }) => {
      const { data: lessons } = await supabase
        .from("customer_course_lessons")
        .select("position")
        .eq("course_id", data.course_id)
        .order("position", { ascending: false })
        .limit(1);

      const nextPosition = lessons && lessons.length > 0 ? lessons[0].position + 1 : 0;

      const { data: lesson, error } = await supabase
        .from("customer_course_lessons")
        .insert({ ...data, position: nextPosition })
        .select()
        .single();

      if (error) throw error;
      return lesson;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["customer-course-lessons", data.course_id] });
      toast.success("Lezione aggiunta");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}
