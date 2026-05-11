import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface LiveTechnicianLocation {
  id: string;
  employee_id: string;
  latitude: number;
  longitude: number;
  accuracy: number | null;
  speed: number | null;
  heading: number | null;
  battery_level: number | null;
  is_charging: boolean | null;
  active_ticket_id: string | null;
  current_route: string | null;
  app_state: string | null;
  last_updated: string;
  employee: {
    id: string;
    first_name: string;
    last_name: string;
    mobile: string | null;
    phone: string | null;
    company_role: string;
  } | null;
  active_ticket: {
    id: string;
    subject: string | null;
    ticket_number: string | null;
  } | null;
}

export function useTeamLiveLocations() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["team-live-locations"],
    queryFn: async (): Promise<LiveTechnicianLocation[]> => {
      const { data, error } = await supabase
        .from("technician_locations")
        .select(`
          id, employee_id, latitude, longitude, accuracy, speed, heading,
          battery_level, is_charging, active_ticket_id, current_route, app_state, last_updated,
          employee:employees!technician_locations_employee_id_fkey(id, first_name, last_name, mobile, phone, company_role),
          active_ticket:tickets!technician_locations_active_ticket_id_fkey(id, subject, ticket_number)
        `)
        .order("last_updated", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as LiveTechnicianLocation[];
    },
    staleTime: 15_000,
    refetchInterval: 60_000,
  });

  useEffect(() => {
    const channel = supabase
      .channel("team-live-locations")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "technician_locations" },
        () => {
          queryClient.invalidateQueries({ queryKey: ["team-live-locations"] });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [queryClient]);

  return query;
}

export function technicianLiveStatus(loc: LiveTechnicianLocation): {
  label: string;
  variant: "online" | "moving" | "onsite" | "idle" | "offline";
} {
  const ageMs = Date.now() - new Date(loc.last_updated).getTime();
  if (ageMs > 5 * 60_000) return { label: "Offline", variant: "offline" };
  if (loc.active_ticket_id) return { label: "Su ticket", variant: "onsite" };
  if (loc.speed && loc.speed > 5) return { label: "In viaggio", variant: "moving" };
  if (ageMs > 60_000) return { label: "Inattivo", variant: "idle" };
  return { label: "Online", variant: "online" };
}

/**
 * Restituisce tutti i tecnici attivi (con account utente), inclusi quelli
 * che NON hanno mai inviato la posizione. Utile per la diagnostica:
 * permette di capire chi non sta ancora condividendo il GPS.
 */
export interface TechnicianRoster {
  id: string;
  first_name: string;
  last_name: string;
  mobile: string | null;
  phone: string | null;
  company_role: string;
  has_account: boolean;
}

export function useTechniciansRoster() {
  return useQuery({
    queryKey: ["technicians-roster"],
    queryFn: async (): Promise<TechnicianRoster[]> => {
      const { data, error } = await supabase
        .from("employees")
        .select("id, first_name, last_name, mobile, phone, company_role, user_id")
        .in("company_role", ["tecnico"])
        .order("first_name");
      if (error) throw error;
      return (data ?? []).map((e: any) => ({
        id: e.id,
        first_name: e.first_name,
        last_name: e.last_name,
        mobile: e.mobile,
        phone: e.phone,
        company_role: e.company_role,
        has_account: !!e.user_id,
      }));
    },
    staleTime: 5 * 60_000,
  });
}