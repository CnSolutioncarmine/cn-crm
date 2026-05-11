import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export interface WorkSchedule {
  id: string;
  name: string;
  is_default: boolean;
  monday_start: string | null;
  monday_end: string | null;
  monday_break_start: string | null;
  monday_break_end: string | null;
  monday_enabled: boolean;
  tuesday_start: string | null;
  tuesday_end: string | null;
  tuesday_break_start: string | null;
  tuesday_break_end: string | null;
  tuesday_enabled: boolean;
  wednesday_start: string | null;
  wednesday_end: string | null;
  wednesday_break_start: string | null;
  wednesday_break_end: string | null;
  wednesday_enabled: boolean;
  thursday_start: string | null;
  thursday_end: string | null;
  thursday_break_start: string | null;
  thursday_break_end: string | null;
  thursday_enabled: boolean;
  friday_start: string | null;
  friday_end: string | null;
  friday_break_start: string | null;
  friday_break_end: string | null;
  friday_enabled: boolean;
  saturday_start: string | null;
  saturday_end: string | null;
  saturday_break_start: string | null;
  saturday_break_end: string | null;
  saturday_enabled: boolean;
  sunday_start: string | null;
  sunday_end: string | null;
  sunday_break_start: string | null;
  sunday_break_end: string | null;
  sunday_enabled: boolean;
  weekly_hours: number;
  overtime_threshold_daily: number;
  overtime_threshold_weekly: number;
  created_at: string;
  updated_at: string;
}

export function useWorkSchedules() {
  return useQuery({
    queryKey: ["work_schedules"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("work_schedules")
        .select("*")
        .order("is_default", { ascending: false });

      if (error) throw error;
      return data as WorkSchedule[];
    },
  });
}

export function useDefaultSchedule() {
  return useQuery({
    queryKey: ["work_schedules", "default"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("work_schedules")
        .select("*")
        .eq("is_default", true)
        .maybeSingle();

      if (error) throw error;
      return data as WorkSchedule | null;
    },
  });
}

export function useUpdateWorkSchedule() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<WorkSchedule> & { id: string }) => {
      const { data: result, error } = await supabase
        .from("work_schedules")
        .update(data)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["work_schedules"] });
      toast({
        title: "Orario aggiornato",
        description: "Le impostazioni sono state salvate.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile salvare: " + error.message,
        variant: "destructive",
      });
    },
  });
}

export function useCreateWorkSchedule() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: { name: string } & Partial<WorkSchedule>) => {
      const { data: result, error } = await supabase
        .from("work_schedules")
        .insert([data])
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["work_schedules"] });
      toast({
        title: "Orario creato",
        description: "Il nuovo orario è stato creato.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile creare: " + error.message,
        variant: "destructive",
      });
    },
  });
}
