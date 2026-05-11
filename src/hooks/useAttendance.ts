import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export type AttendanceStatus = 'presente' | 'assente' | 'ferie' | 'permesso' | 'malattia' | 'smart_working' | 'trasferta';

export interface DailyAttendance {
  id: string;
  employee_id: string;
  work_date: string;
  status: string;
  first_entry: string | null;
  last_exit: string | null;
  total_hours: number | null;
  regular_hours: number | null;
  overtime_hours: number | null;
  break_minutes: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface AttendanceWithEmployee extends DailyAttendance {
  employee: {
    id: string;
    first_name: string;
    last_name: string;
    department: string | null;
  };
}

export function useMonthlyAttendance(year: number, month: number) {
  const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
  const endDate = new Date(year, month, 0).toISOString().split('T')[0];

  return useQuery({
    queryKey: ["attendance", year, month],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("daily_work_summary")
        .select(`
          *,
          employee:employees!daily_work_summary_employee_id_fkey(id, first_name, last_name, department)
        `)
        .gte("work_date", startDate)
        .lte("work_date", endDate)
        .order("work_date", { ascending: true });

      if (error) throw error;
      return data as AttendanceWithEmployee[];
    },
  });
}

export function useEmployeeMonthlyAttendance(employeeId: string, year: number, month: number) {
  const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
  const endDate = new Date(year, month, 0).toISOString().split('T')[0];

  return useQuery({
    queryKey: ["attendance", employeeId, year, month],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("daily_work_summary")
        .select("*")
        .eq("employee_id", employeeId)
        .gte("work_date", startDate)
        .lte("work_date", endDate)
        .order("work_date", { ascending: true });

      if (error) throw error;
      return data as DailyAttendance[];
    },
    enabled: !!employeeId,
  });
}

export function useUpsertAttendance() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: {
      employee_id: string;
      work_date: string;
      status: AttendanceStatus;
      clock_in?: string;
      clock_out?: string;
      total_hours?: number;
      notes?: string;
    }) => {
      // Check if record exists
      const { data: existing } = await supabase
        .from("daily_work_summary")
        .select("id")
        .eq("employee_id", data.employee_id)
        .eq("work_date", data.work_date)
        .maybeSingle();

      if (existing) {
        const { data: result, error } = await supabase
          .from("daily_work_summary")
          .update({
            status: data.status,
            first_entry: data.clock_in ? `${data.work_date}T${data.clock_in}:00` : null,
            last_exit: data.clock_out ? `${data.work_date}T${data.clock_out}:00` : null,
            total_hours: data.total_hours,
            notes: data.notes,
          })
          .eq("id", existing.id)
          .select()
          .single();

        if (error) throw error;
        return result;
      } else {
        const { data: result, error } = await supabase
          .from("daily_work_summary")
          .insert([{
            employee_id: data.employee_id,
            work_date: data.work_date,
            status: data.status,
            first_entry: data.clock_in ? `${data.work_date}T${data.clock_in}:00` : null,
            last_exit: data.clock_out ? `${data.work_date}T${data.clock_out}:00` : null,
            total_hours: data.total_hours || 0,
            notes: data.notes,
          }])
          .select()
          .single();

        if (error) throw error;
        return result;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attendance"] });
      toast({
        title: "Presenza aggiornata",
        description: "Il registro presenze è stato aggiornato.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}
