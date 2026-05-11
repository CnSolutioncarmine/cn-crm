import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { startOfMonth, endOfMonth, startOfWeek, endOfWeek, format } from "date-fns";

export interface HRStats {
  totalEmployees: number;
  activeEmployees: number;
  presentToday: number;
  onLeaveToday: number;
  pendingLeaveRequests: number;
  pendingExpenseReports: number;
  totalExpensesThisMonth: number;
  hoursThisWeek: number;
  employeesByDepartment: { department: string; count: number }[];
  employeesByRole: { role: string; count: number }[];
}

export function useHRStats() {
  return useQuery({
    queryKey: ["hr_stats"],
    queryFn: async () => {
      const today = format(new Date(), "yyyy-MM-dd");
      const monthStart = format(startOfMonth(new Date()), "yyyy-MM-dd");
      const monthEnd = format(endOfMonth(new Date()), "yyyy-MM-dd");
      const weekStart = format(startOfWeek(new Date(), { weekStartsOn: 1 }), "yyyy-MM-dd");
      const weekEnd = format(endOfWeek(new Date(), { weekStartsOn: 1 }), "yyyy-MM-dd");

      // Fetch all employees
      const { data: employees, error: empError } = await supabase
        .from("employees")
        .select("id, status, department, company_role");

      if (empError) throw empError;

      // Count employees by status
      const totalEmployees = employees?.length || 0;
      const activeEmployees = employees?.filter(e => e.status === "attivo").length || 0;

      // Group by department
      const deptMap = new Map<string, number>();
      employees?.forEach(e => {
        const dept = e.department || "Non assegnato";
        deptMap.set(dept, (deptMap.get(dept) || 0) + 1);
      });
      const employeesByDepartment = Array.from(deptMap.entries()).map(([department, count]) => ({ department, count }));

      // Group by role
      const roleLabels: Record<string, string> = {
        ufficio: "Ufficio",
        commerciale: "Commerciale",
        tecnico: "Tecnico",
        direzione: "Direzione",
      };
      const roleMap = new Map<string, number>();
      employees?.forEach(e => {
        const role = roleLabels[e.company_role] || e.company_role;
        roleMap.set(role, (roleMap.get(role) || 0) + 1);
      });
      const employeesByRole = Array.from(roleMap.entries()).map(([role, count]) => ({ role, count }));

      // Count today's presences (time entries with "entrata" today)
      const { count: presentToday } = await supabase
        .from("time_entries")
        .select("employee_id", { count: "exact", head: true })
        .eq("clock_type", "entrata")
        .gte("clock_time", `${today}T00:00:00`)
        .lte("clock_time", `${today}T23:59:59`);

      // Count on leave today
      const { count: onLeaveToday } = await supabase
        .from("leave_requests")
        .select("id", { count: "exact", head: true })
        .eq("status", "approvata")
        .lte("start_date", today)
        .gte("end_date", today);

      // Count pending leave requests
      const { count: pendingLeaveRequests } = await supabase
        .from("leave_requests")
        .select("id", { count: "exact", head: true })
        .eq("status", "in_attesa");

      // Count pending expense reports
      const { count: pendingExpenseReports } = await supabase
        .from("expense_reports")
        .select("id", { count: "exact", head: true })
        .eq("status", "inviata");

      // Sum expenses this month
      const { data: expensesData } = await supabase
        .from("expense_reports")
        .select("total_amount")
        .in("status", ["approvata", "rimborsata"])
        .gte("report_date", monthStart)
        .lte("report_date", monthEnd);

      const totalExpensesThisMonth = expensesData?.reduce((sum, e) => sum + (e.total_amount || 0), 0) || 0;

      // Estimate hours this week (count time entries pairs)
      const { count: entriesThisWeek } = await supabase
        .from("time_entries")
        .select("id", { count: "exact", head: true })
        .gte("clock_time", `${weekStart}T00:00:00`)
        .lte("clock_time", `${weekEnd}T23:59:59`);

      // Rough estimate: each entry pair = ~8 hours / 2 = 4 hours per entry type
      const hoursThisWeek = Math.round((entriesThisWeek || 0) * 2);

      return {
        totalEmployees,
        activeEmployees,
        presentToday: presentToday || 0,
        onLeaveToday: onLeaveToday || 0,
        pendingLeaveRequests: pendingLeaveRequests || 0,
        pendingExpenseReports: pendingExpenseReports || 0,
        totalExpensesThisMonth,
        hoursThisWeek,
        employeesByDepartment,
        employeesByRole,
      } as HRStats;
    },
    refetchInterval: 60000, // Refresh every minute
  });
}
