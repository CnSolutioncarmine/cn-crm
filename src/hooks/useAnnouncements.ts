import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";

export interface Announcement {
  id: string;
  company_id: string;
  title: string;
  content: string;
  priority: "info" | "warning" | "urgent";
  category: string | null;
  published_by: string;
  published_by_name: string | null;
  is_pinned: boolean;
  expires_at: string | null;
  target_departments: string[] | null;
  requires_ack: boolean;
  attachment_url: string | null;
  attachment_name: string | null;
  created_at: string;
  updated_at: string;
}

export function useAnnouncements() {
  const { currentCompany } = useCompanyContext();
  const { data: employee } = useCurrentEmployee();

  return useQuery({
    queryKey: ["announcements", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      const { data, error } = await (supabase as any)
        .from("company_announcements")
        .select("*")
        .eq("company_id", currentCompany.id)
        .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
        .order("is_pinned", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;

      // Filter by department if employee has a department
      const announcements = data as Announcement[];
      if (employee?.department) {
        return announcements.filter(
          (a) =>
            !a.target_departments ||
            a.target_departments.length === 0 ||
            a.target_departments.includes(employee.department!)
        );
      }
      return announcements;
    },
    enabled: !!currentCompany?.id,
  });
}

export function useAnnouncementReads() {
  return useQuery({
    queryKey: ["announcement-reads"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];
      const { data, error } = await (supabase as any)
        .from("announcement_reads")
        .select("announcement_id, acknowledged")
        .eq("user_id", user.id);
      if (error) throw error;
      return data as { announcement_id: string; acknowledged: boolean }[];
    },
  });
}

export function useMarkAnnouncementRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (announcementId: string) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");
      const { error } = await (supabase as any)
        .from("announcement_reads")
        .upsert(
          { announcement_id: announcementId, user_id: user.id },
          { onConflict: "announcement_id,user_id" }
        );
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["announcement-reads"] });
    },
  });
}

export function useAcknowledgeAnnouncement() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (announcementId: string) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");
      const { error } = await (supabase as any)
        .from("announcement_reads")
        .upsert(
          { announcement_id: announcementId, user_id: user.id, acknowledged: true },
          { onConflict: "announcement_id,user_id" }
        );
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["announcement-reads"] });
    },
  });
}

export function useAnnouncementStats(announcementId: string) {
  return useQuery({
    queryKey: ["announcement-stats", announcementId],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("announcement_reads")
        .select("*")
        .eq("announcement_id", announcementId);
      if (error) throw error;
      const reads = data as { acknowledged: boolean }[];
      return {
        totalReads: reads.length,
        totalAcknowledged: reads.filter((r) => r.acknowledged).length,
      };
    },
    enabled: !!announcementId,
  });
}

export function useUnreadAnnouncementsCount() {
  const { data: announcements = [] } = useAnnouncements();
  const { data: reads = [] } = useAnnouncementReads();
  const readIds = reads.map((r) => r.announcement_id);
  return announcements.filter((a) => !readIds.includes(a.id)).length;
}
