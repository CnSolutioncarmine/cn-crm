import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";

export interface TrainingStats {
  totalCourses: number;
  publishedCourses: number;
  totalEnrollments: number;
  completedEnrollments: number;
  inProgressEnrollments: number;
  averageCompletion: number;
  enrollmentsByCategory: { category: string; count: number }[];
  completionByDepartment: { department: string; completed: number; total: number }[];
  recentCompletions: {
    employee_name: string;
    course_title: string;
    completed_at: string;
  }[];
}

export function useTrainingStats() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["training-stats", currentCompany?.id],
    queryFn: async (): Promise<TrainingStats> => {
      if (!currentCompany?.id) {
        return {
          totalCourses: 0,
          publishedCourses: 0,
          totalEnrollments: 0,
          completedEnrollments: 0,
          inProgressEnrollments: 0,
          averageCompletion: 0,
          enrollmentsByCategory: [],
          completionByDepartment: [],
          recentCompletions: [],
        };
      }

      // Get courses count
      const { data: courses } = await supabase
        .from("training_courses")
        .select("id, status, category")
        .eq("company_id", currentCompany.id);

      const totalCourses = courses?.length || 0;
      const publishedCourses = courses?.filter((c) => c.status === "pubblicato").length || 0;

      // Get enrollments
      const { data: enrollments } = await supabase
        .from("course_enrollments")
        .select(`
          id,
          status,
          progress_percentage,
          completed_at,
          training_courses!inner (
            id,
            company_id,
            category
          ),
          employees (
            id,
            first_name,
            last_name,
            department
          )
        `)
        .eq("training_courses.company_id", currentCompany.id);

      const totalEnrollments = enrollments?.length || 0;
      const completedEnrollments = enrollments?.filter((e) => e.status === "completato").length || 0;
      const inProgressEnrollments = enrollments?.filter((e) => e.status === "in_corso").length || 0;

      const totalProgress = enrollments?.reduce((sum, e) => sum + (e.progress_percentage || 0), 0) || 0;
      const averageCompletion = totalEnrollments > 0 ? Math.round(totalProgress / totalEnrollments) : 0;

      // Enrollments by category
      const categoryMap = new Map<string, number>();
      enrollments?.forEach((e) => {
        const category = (e.training_courses as { category: string })?.category || "altro";
        categoryMap.set(category, (categoryMap.get(category) || 0) + 1);
      });
      const enrollmentsByCategory = Array.from(categoryMap.entries()).map(([category, count]) => ({
        category,
        count,
      }));

      // Completion by department
      const deptMap = new Map<string, { completed: number; total: number }>();
      enrollments?.forEach((e) => {
        const dept = (e.employees as { department: string | null })?.department || "Non assegnato";
        const current = deptMap.get(dept) || { completed: 0, total: 0 };
        current.total += 1;
        if (e.status === "completato") current.completed += 1;
        deptMap.set(dept, current);
      });
      const completionByDepartment = Array.from(deptMap.entries()).map(([department, data]) => ({
        department,
        ...data,
      }));

      // Recent completions
      const recentCompletions = enrollments
        ?.filter((e) => e.status === "completato" && e.completed_at)
        .sort((a, b) => new Date(b.completed_at!).getTime() - new Date(a.completed_at!).getTime())
        .slice(0, 5)
        .map((e) => ({
          employee_name: `${(e.employees as { first_name: string; last_name: string })?.first_name} ${(e.employees as { first_name: string; last_name: string })?.last_name}`,
          course_title: "Corso", // We'd need another join for this
          completed_at: e.completed_at!,
        })) || [];

      return {
        totalCourses,
        publishedCourses,
        totalEnrollments,
        completedEnrollments,
        inProgressEnrollments,
        averageCompletion,
        enrollmentsByCategory,
        completionByDepartment,
        recentCompletions,
      };
    },
    enabled: !!currentCompany?.id,
  });
}

export function useEmployeeTrainingStats(employeeId: string | undefined) {
  return useQuery({
    queryKey: ["employee-training-stats", employeeId],
    queryFn: async () => {
      if (!employeeId) return null;

      const { data: enrollments } = await supabase
        .from("course_enrollments")
        .select(`
          id,
          status,
          progress_percentage,
          completed_at,
          training_courses (
            id,
            title,
            category
          )
        `)
        .eq("employee_id", employeeId);

      const total = enrollments?.length || 0;
      const completed = enrollments?.filter((e) => e.status === "completato").length || 0;
      const inProgress = enrollments?.filter((e) => e.status === "in_corso").length || 0;

      return {
        totalCourses: total,
        completedCourses: completed,
        inProgressCourses: inProgress,
        completionRate: total > 0 ? Math.round((completed / total) * 100) : 0,
      };
    },
    enabled: !!employeeId,
  });
}
