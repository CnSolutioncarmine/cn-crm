import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuthContext } from "@/contexts/AuthContext";
import { toast } from "sonner";

export interface TrainingBadge {
  id: string;
  name: string;
  description: string | null;
  icon: string;
  color: string;
  requirement_type: string;
  requirement_value: number;
  earned_at?: string;
}

export interface LeaderboardEntry {
  employee_id: string;
  employee_name: string;
  total_points: number;
  solutions_validated: number;
  solutions_added: number;
  badges_count: number;
  rank: number;
}

export interface TeamObjective {
  id: string;
  title: string;
  description: string | null;
  target_value: number;
  current_value: number;
  objective_type: string;
  start_date: string;
  end_date: string;
  is_completed: boolean;
  progress_percent: number;
}

export interface EmployeeStats {
  total_points: number;
  solutions_validated: number;
  solutions_added: number;
  badges: TrainingBadge[];
  rank: number;
  recent_activity: Array<{
    points: number;
    action_type: string;
    description: string | null;
    created_at: string;
  }>;
}

export function useEmployeeGamificationStats(employeeId?: string) {
  const { user } = useAuthContext();

  return useQuery({
    queryKey: ["gamification-stats", employeeId || user?.id],
    queryFn: async () => {
      // Get employee ID if not provided
      let targetEmployeeId = employeeId;
      if (!targetEmployeeId && user) {
        const { data: emp } = await supabase
          .from("employees")
          .select("id")
          .eq("user_id", user.id)
          .maybeSingle();
        targetEmployeeId = emp?.id;
      }

      if (!targetEmployeeId) return null;

      // Get points transactions
      const { data: points } = await supabase
        .from("training_points")
        .select("*")
        .eq("employee_id", targetEmployeeId)
        .order("created_at", { ascending: false });

      const totalPoints = (points || []).reduce((sum, p) => sum + p.points, 0);
      const solutionsValidated = (points || []).filter(p => p.action_type === "solution_validated").length;
      const solutionsAdded = (points || []).filter(p => p.action_type === "solution_added").length;

      // Get earned badges
      const { data: earnedBadges } = await supabase
        .from("employee_badges")
        .select(`
          earned_at,
          badge:training_badges(id, name, description, icon, color, requirement_type, requirement_value)
        `)
        .eq("employee_id", targetEmployeeId);

      const badges: TrainingBadge[] = (earnedBadges || []).map(eb => ({
        ...(eb.badge as any),
        earned_at: eb.earned_at,
      }));

      // Calculate rank (simplified - count employees with more points)
      const { count: higherRanked } = await supabase
        .from("training_points")
        .select("employee_id", { count: "exact", head: true })
        .neq("employee_id", targetEmployeeId);

      // Get recent activity
      const recentActivity = (points || []).slice(0, 10).map(p => ({
        points: p.points,
        action_type: p.action_type,
        description: p.description,
        created_at: p.created_at,
      }));

      return {
        total_points: totalPoints,
        solutions_validated: solutionsValidated,
        solutions_added: solutionsAdded,
        badges,
        rank: 1, // Simplified
        recent_activity: recentActivity,
      } as EmployeeStats;
    },
    enabled: !!user,
  });
}

export function useLeaderboard(companyId?: string) {
  return useQuery({
    queryKey: ["gamification-leaderboard", companyId],
    queryFn: async () => {
      // Get all employees with points
      const { data: employees } = await supabase
        .from("employees")
        .select("id, first_name, last_name, company_id")
        .eq(companyId ? "company_id" : "id", companyId || "");

      if (!employees?.length) return [];

      // Get points per employee
      const { data: allPoints } = await supabase
        .from("training_points")
        .select("employee_id, points, action_type");

      // Get badge counts
      const { data: allBadges } = await supabase
        .from("employee_badges")
        .select("employee_id");

      // Aggregate
      const employeeStats = new Map<string, {
        points: number;
        validated: number;
        added: number;
        badges: number;
        name: string;
      }>();

      (employees || []).forEach(emp => {
        employeeStats.set(emp.id, {
          points: 0,
          validated: 0,
          added: 0,
          badges: 0,
          name: `${emp.first_name} ${emp.last_name}`,
        });
      });

      (allPoints || []).forEach(p => {
        const stats = employeeStats.get(p.employee_id);
        if (stats) {
          stats.points += p.points;
          if (p.action_type === "solution_validated") stats.validated++;
          if (p.action_type === "solution_added") stats.added++;
        }
      });

      (allBadges || []).forEach(b => {
        const stats = employeeStats.get(b.employee_id);
        if (stats) stats.badges++;
      });

      // Convert to array and sort
      const leaderboard: LeaderboardEntry[] = Array.from(employeeStats.entries())
        .map(([id, stats]) => ({
          employee_id: id,
          employee_name: stats.name,
          total_points: stats.points,
          solutions_validated: stats.validated,
          solutions_added: stats.added,
          badges_count: stats.badges,
          rank: 0,
        }))
        .filter(e => e.total_points > 0)
        .sort((a, b) => b.total_points - a.total_points)
        .map((entry, idx) => ({ ...entry, rank: idx + 1 }));

      return leaderboard;
    },
  });
}

export function useTeamObjectives(companyId?: string) {
  return useQuery({
    queryKey: ["team-objectives", companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("training_team_objectives")
        .select("*")
        .order("end_date", { ascending: true });

      if (error) throw error;

      return (data || []).map(obj => ({
        ...obj,
        progress_percent: obj.target_value > 0 
          ? Math.min(100, (obj.current_value / obj.target_value) * 100)
          : 0,
      })) as TeamObjective[];
    },
  });
}

export function useAllBadges() {
  return useQuery({
    queryKey: ["all-badges"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("training_badges")
        .select("*")
        .eq("is_active", true)
        .order("requirement_value", { ascending: true });

      if (error) throw error;
      return data as TrainingBadge[];
    },
  });
}

export function useAwardPoints() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      employeeId,
      companyId,
      points,
      actionType,
      referenceId,
      description,
    }: {
      employeeId: string;
      companyId: string;
      points: number;
      actionType: string;
      referenceId?: string;
      description?: string;
    }) => {
      const { error } = await supabase.rpc("award_training_points", {
        p_employee_id: employeeId,
        p_company_id: companyId,
        p_points: points,
        p_action_type: actionType,
        p_reference_id: referenceId || null,
        p_description: description || null,
      });

      if (error) throw error;
      return true;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["gamification-stats"] });
      queryClient.invalidateQueries({ queryKey: ["gamification-leaderboard"] });
      queryClient.invalidateQueries({ queryKey: ["team-objectives"] });
    },
    onError: (error) => {
      toast.error(`Errore assegnazione punti: ${error.message}`);
    },
  });
}

export function useCreateTeamObjective() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (objective: {
      companyId: string;
      title: string;
      description?: string;
      targetValue: number;
      objectiveType: string;
      startDate: string;
      endDate: string;
    }) => {
      const { data, error } = await supabase
        .from("training_team_objectives")
        .insert({
          company_id: objective.companyId,
          title: objective.title,
          description: objective.description,
          target_value: objective.targetValue,
          objective_type: objective.objectiveType,
          start_date: objective.startDate,
          end_date: objective.endDate,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["team-objectives"] });
      toast.success("Obiettivo creato!");
    },
    onError: (error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}
