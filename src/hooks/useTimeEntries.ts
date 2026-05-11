import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export type ClockType = 'entrata' | 'uscita' | 'pausa_inizio' | 'pausa_fine';

export interface TimeEntry {
  id: string;
  employee_id: string;
  clock_type: ClockType;
  clock_time: string;
  latitude: number | null;
  longitude: number | null;
  location_address: string | null;
  device_info: string | null;
  ip_address: string | null;
  client_id: string | null;
  notes: string | null;
  is_manual: boolean;
  modified_by: string | null;
  created_at: string;
}

export interface CreateTimeEntryData {
  employee_id: string;
  clock_type: ClockType;
  latitude?: number;
  longitude?: number;
  location_address?: string;
  device_info?: string;
  client_id?: string;
  notes?: string;
}

export function useTimeEntries(employeeId?: string, date?: string) {
  return useQuery({
    queryKey: ["time_entries", employeeId, date],
    queryFn: async () => {
      let query = supabase
        .from("time_entries")
        .select("*")
        .order("clock_time", { ascending: true });

      if (employeeId) {
        query = query.eq("employee_id", employeeId);
      }

      if (date) {
        const startOfDay = `${date}T00:00:00`;
        const endOfDay = `${date}T23:59:59`;
        query = query.gte("clock_time", startOfDay).lte("clock_time", endOfDay);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as TimeEntry[];
    },
  });
}

export function useTodayTimeEntries(employeeId: string) {
  const today = new Date().toISOString().split("T")[0];
  return useTimeEntries(employeeId, today);
}

export function useCreateTimeEntry() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: CreateTimeEntryData) => {
      const deviceInfo = `${navigator.userAgent.substring(0, 100)}`;
      
      const { data: result, error } = await supabase
        .from("time_entries")
        .insert([{
          ...data,
          device_info: deviceInfo,
        }])
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["time_entries"] });
      const typeLabels: Record<ClockType, string> = {
        entrata: "Entrata",
        uscita: "Uscita",
        pausa_inizio: "Inizio pausa",
        pausa_fine: "Fine pausa",
      };
      toast({
        title: `${typeLabels[variables.clock_type]} registrata`,
        description: `Timbratura effettuata alle ${new Date().toLocaleTimeString("it-IT")}`,
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile registrare la timbratura: " + error.message,
        variant: "destructive",
      });
    },
  });
}

export function useLastTimeEntry(employeeId: string) {
  const today = new Date().toISOString().split("T")[0];
  
  return useQuery({
    queryKey: ["time_entries", "last", employeeId, today],
    queryFn: async () => {
      const startOfDay = `${today}T00:00:00`;
      const { data, error } = await supabase
        .from("time_entries")
        .select("*")
        .eq("employee_id", employeeId)
        .gte("clock_time", startOfDay)
        .order("clock_time", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;
      return data as TimeEntry | null;
    },
    enabled: !!employeeId,
  });
}
