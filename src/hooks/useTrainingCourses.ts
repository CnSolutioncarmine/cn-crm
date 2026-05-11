import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export type CourseCategory = "sicurezza" | "tecnica" | "commerciale" | "soft_skills" | "onboarding" | "altro";
export type CourseStatus = "bozza" | "pubblicato" | "archiviato";

export interface TrainingCourse {
  id: string;
  company_id: string;
  title: string;
  description: string | null;
  category: CourseCategory;
  status: CourseStatus;
  thumbnail_url: string | null;
  total_duration_minutes: number | null;
  visibility_type: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateCourseData {
  title: string;
  description?: string;
  category: CourseCategory;
  status?: CourseStatus;
  thumbnail_url?: string;
  visibility_type?: string;
}

export interface UpdateCourseData extends Partial<CreateCourseData> {
  total_duration_minutes?: number;
}

export function useTrainingCourses(status?: CourseStatus) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["training-courses", currentCompany?.id, status],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      let query = supabase
        .from("training_courses")
        .select("*")
        .eq("company_id", currentCompany.id)
        .order("created_at", { ascending: false });

      if (status) {
        query = query.eq("status", status);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as TrainingCourse[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useTrainingCourse(id: string | undefined) {
  return useQuery({
    queryKey: ["training-course", id],
    queryFn: async () => {
      if (!id) return null;

      const { data, error } = await supabase
        .from("training_courses")
        .select("*")
        .eq("id", id)
        .single();

      if (error) throw error;
      return data as TrainingCourse;
    },
    enabled: !!id,
  });
}

export function useCreateCourse() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: CreateCourseData) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");

      const { data: user } = await supabase.auth.getUser();

      const { data: course, error } = await supabase
        .from("training_courses")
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
      queryClient.invalidateQueries({ queryKey: ["training-courses"] });
      toast.success("Corso creato con successo");
    },
    onError: (error) => {
      toast.error("Errore nella creazione del corso: " + error.message);
    },
  });
}

export function useUpdateCourse() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateCourseData }) => {
      const { data: course, error } = await supabase
        .from("training_courses")
        .update(data)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return course;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["training-courses"] });
      queryClient.invalidateQueries({ queryKey: ["training-course", variables.id] });
      toast.success("Corso aggiornato con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiornamento del corso: " + error.message);
    },
  });
}

export function useDeleteCourse() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("training_courses")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["training-courses"] });
      toast.success("Corso eliminato con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'eliminazione del corso: " + error.message);
    },
  });
}

export function usePublishCourse() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { data: course, error } = await supabase
        .from("training_courses")
        .update({ status: "pubblicato" as CourseStatus })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return course;
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ["training-courses"] });
      queryClient.invalidateQueries({ queryKey: ["training-course", id] });
      toast.success("Corso pubblicato con successo");
    },
    onError: (error) => {
      toast.error("Errore nella pubblicazione del corso: " + error.message);
    },
  });
}
