import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { useCurrentEmployee } from "./useCurrentEmployee";
import { useTechnicianGPS } from "@/contexts/TechnicianGPSContext";

const STORAGE_KEY = "tecnico_morning_briefing_shown";

export interface MorningBriefingData {
  todayTickets: Array<{
    id: string;
    subject: string;
    scheduled_time: string | null;
    priority: string | null;
    client_name: string | null;
    address: string | null;
    lat?: number | null;
    lng?: number | null;
  }>;
  weather: { temp: number; code: number; wind: number } | null;
  vehicle: {
    plate: string | null;
    odometer_km: number | null;
    next_service_km: number | null;
    days_to_inspection: number | null;
  } | null;
  bulletin: Array<{ id: string; title: string; priority: string }>;
  firstTicketId: string | null;
}

/**
 * Fetches everything needed to show the morning briefing modal.
 * Cached locally + in DB (tecnico_morning_briefing_cache) once acknowledged.
 */
export function useMorningBriefingData(enabled: boolean) {
  const { data: employee } = useCurrentEmployee();
  const { lastPosition } = useTechnicianGPS();
  const today = format(new Date(), "yyyy-MM-dd");

  return useQuery({
    queryKey: ["morning-briefing", employee?.id, today],
    enabled: enabled && !!employee?.id,
    staleTime: 10 * 60 * 1000, // 10 min
    queryFn: async (): Promise<MorningBriefingData> => {
      // 1. Today's tickets — allinea con il filtro "Oggi" della lista tecnico:
      //    pianificati per oggi OPPURE attivi senza pianificazione (assegnato /
      //    in lavorazione / in attesa ricambi). Evita di mostrare "Nessun
      //    ticket oggi" quando ci sono ticket assegnati ma senza scheduled_date.
      // NB: evitiamo la combinazione `.in().or()` di PostgREST che in alcuni
      // casi non filtra come atteso. Carichiamo i ticket attivi assegnati e
      // filtriamo in memoria.
      const { data: tickets, error: ticketsError } = await supabase
        .from("tickets")
        .select(
          "id, subject, scheduled_time, priority, scheduled_date, status, intervention_address, client:clients(company_name, installation_address, address, latitude, longitude)"
        )
        .eq("assigned_to", employee!.id)
        .in("status", ["aperto", "assegnato", "in_lavorazione", "in_attesa_ricambi"])
        .order("scheduled_time", { ascending: true, nullsFirst: false });

      if (ticketsError) {
        console.error("[MorningBriefing] tickets query error:", ticketsError);
      }

      // Filtra in memoria: scheduled_date oggi (qualunque status attivo)
      // OPPURE attivo senza scheduled_date (assegnato / in lavorazione /
      // in attesa ricambi). I ticket "aperto" senza data NON sono di oggi.
      const filtered = (tickets ?? []).filter((t: any) => {
        if (t.scheduled_date === today) return true;
        if (!t.scheduled_date && ["assegnato", "in_lavorazione", "in_attesa_ricambi"].includes(t.status)) {
          return true;
        }
        return false;
      });

      const todayTickets = filtered.map((t: any) => ({
        id: t.id,
        subject: t.subject,
        scheduled_time: t.scheduled_time,
        priority: t.priority,
        client_name: t.client?.company_name ?? null,
        address:
          t.intervention_address ??
          t.client?.installation_address ??
          t.client?.address ??
          null,
        lat: t.client?.latitude ?? null,
        lng: t.client?.longitude ?? null,
      }));

      // 2. Weather (best-effort, only if first ticket has coords or geolocation works)
      let weather: MorningBriefingData["weather"] = null;
      try {
        const first = todayTickets[0];
        let lat: number | null = first?.lat ?? null;
        let lng: number | null = first?.lng ?? null;

        if (lat == null || lng == null) {
          // Use centralized GPS hub (no fresh hardware fix → no flickering)
          if (lastPosition) {
            lat = lastPosition.latitude;
            lng = lastPosition.longitude;
          }
        }

        if (lat != null && lng != null) {
          const r = await fetch(
            `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,weather_code,wind_speed_10m&timezone=auto`
          );
          if (r.ok) {
            const d = await r.json();
            weather = {
              temp: Math.round(d.current.temperature_2m),
              code: d.current.weather_code,
              wind: Math.round(d.current.wind_speed_10m),
            };
          }
        }
      } catch {
        // weather is optional
      }

      // 3. Vehicle assigned to this employee (best-effort)
      let vehicle: MorningBriefingData["vehicle"] = null;
      try {
        const { data: assignment } = await (supabase as any)
          .from("vehicle_assignments")
          .select(
            "vehicle:vehicles(license_plate, current_odometer_km, next_service_km, next_inspection_date)"
          )
          .eq("employee_id", employee!.id)
          .is("end_date", null)
          .maybeSingle();

        if (assignment?.vehicle) {
          const v = assignment.vehicle;
          const daysToInsp = v.next_inspection_date
            ? Math.ceil(
                (new Date(v.next_inspection_date).getTime() - Date.now()) /
                  (1000 * 60 * 60 * 24)
              )
            : null;
          vehicle = {
            plate: v.license_plate ?? null,
            odometer_km: v.current_odometer_km ?? null,
            next_service_km: v.next_service_km ?? null,
            days_to_inspection: daysToInsp,
          };
        }
      } catch {
        // vehicle is optional
      }

      // 4. Bulletin board priority items (best-effort)
      let bulletin: MorningBriefingData["bulletin"] = [];
      try {
        const { data: items } = await (supabase as any)
          .from("technician_bulletins")
          .select("id, title, priority, expires_at")
          .eq("is_active", true)
          .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
          .in("priority", ["high", "urgent"])
          .order("created_at", { ascending: false })
          .limit(3);
        bulletin = (items ?? []).map((b: any) => ({
          id: b.id,
          title: b.title,
          priority: b.priority,
        }));
      } catch {
        // bulletin optional
      }

      return {
        todayTickets,
        weather,
        vehicle,
        bulletin,
        firstTicketId: todayTickets[0]?.id ?? null,
      };
    },
  });
}

/**
 * Tracks whether the morning briefing should be shown today.
 * Resets every calendar day. Survives page reloads via localStorage.
 */
export function useMorningBriefingTrigger(employeeId: string | null) {
  const [shouldShow, setShouldShow] = useState(false);

  useEffect(() => {
    if (!employeeId) return;
    const today = format(new Date(), "yyyy-MM-dd");
    const key = `${STORAGE_KEY}:${employeeId}`;
    try {
      const lastShown = localStorage.getItem(key);
      if (lastShown !== today) {
        setShouldShow(true);
      }
    } catch {
      // ignore
    }
  }, [employeeId]);

  const dismiss = () => {
    if (!employeeId) return;
    const today = format(new Date(), "yyyy-MM-dd");
    const key = `${STORAGE_KEY}:${employeeId}`;
    try {
      localStorage.setItem(key, today);
    } catch {
      // ignore
    }
    setShouldShow(false);
  };

  return { shouldShow, dismiss };
}
