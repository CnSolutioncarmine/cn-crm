/**
 * useGeofenceManager — registra/aggiorna i geofence (50m) sui ticket assegnati
 * al tecnico autenticato. Usa @capacitor-community/background-geolocation per
 * monitorare la posizione anche con app chiusa / schermo bloccato.
 *
 * Limiti: iOS max 20 region monitor per app, Android ~100. Per questo
 * registriamo solo i ticket aperti dei prossimi 7 giorni.
 */
import { useEffect, useRef } from "react";
import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { useNavigate } from "react-router-dom";
import { useAuthContext } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";

const FENCE_RADIUS_M = 50;
const LOOKAHEAD_DAYS = 7;
const MAX_FENCES = 18; // sotto il limite iOS (20)

type TicketRow = {
  id: string;
  ticket_number: string | null;
  scheduled_date: string | null;
  client_latitude: number | null;
  client_longitude: number | null;
  client_id: string | null;
  client_location_id: string | null;
  status: string | null;
};

export function useGeofenceManager() {
  const { user } = useAuthContext();
  const navigate = useNavigate();
  const watcherIdRef = useRef<string | null>(null);
  const lastSyncRef = useRef<number>(0);

  useEffect(() => {
    if (!user || !Capacitor.isNativePlatform()) return;

    let mounted = true;
    let bgGeo: any = null;

    const init = async () => {
      try {
        const { registerPlugin } = await import("@capacitor/core");
        bgGeo = registerPlugin("BackgroundGeolocation");
        await LocalNotifications.requestPermissions();

        // Watcher continuo: emette posizione anche in background.
        const id = await bgGeo.addWatcher(
          {
            backgroundMessage:
              "Monitoraggio interventi attivo per aprire automaticamente la scheda all'arrivo dal cliente.",
            backgroundTitle: "CN Tecnico",
            requestPermissions: true,
            stale: false,
            distanceFilter: 25,
          },
          async (location: any, error: any) => {
            if (error || !location) return;
            await checkProximity(location.latitude, location.longitude);
          },
        );
        if (mounted) watcherIdRef.current = id;

        await syncFences();
      } catch (e) {
        console.error("[geofence] init error", e);
      }
    };

    const syncFences = async () => {
      // Throttle a 60s
      if (Date.now() - lastSyncRef.current < 60_000) return;
      lastSyncRef.current = Date.now();

      const since = new Date();
      since.setDate(since.getDate() - 1);
      const until = new Date();
      until.setDate(until.getDate() + LOOKAHEAD_DAYS);

      const { data: tickets } = await (supabase as any)
        .from("tickets")
        .select(
          "id, ticket_number, scheduled_date, client_latitude, client_longitude, client_id, client_location_id, status",
        )
        .eq("assigned_technician_id", user.id)
        .in("status", ["assegnato", "in_lavorazione", "aperto"])
        .gte("scheduled_date", since.toISOString())
        .lte("scheduled_date", until.toISOString())
        .limit(MAX_FENCES);

      if (!tickets) return;

      // Geocodifica ticket privi di coords
      for (const t of tickets as unknown as TicketRow[]) {
        if (!t.client_latitude || !t.client_longitude) {
          try {
            await supabase.functions.invoke("geocode-ticket-address", {
              body: { ticket_id: t.id },
            });
          } catch (e) {
            console.warn("[geofence] geocode failed", t.id, e);
          }
        }
      }

      // Ricarica con coordinate aggiornate
      const { data: ready } = await (supabase as any)
        .from("tickets")
        .select("id, client_latitude, client_longitude")
        .eq("assigned_technician_id", user.id)
        .not("client_latitude", "is", null)
        .not("client_longitude", "is", null)
        .in("status", ["assegnato", "in_lavorazione", "aperto"])
        .limit(MAX_FENCES);

      if (!ready) return;

      // Upsert geofences su DB (audit) — l'OS-level monitoring lo fa il watcher
      for (const t of ready as any[]) {
        await supabase.from("ticket_geofences").upsert(
          {
            ticket_id: t.id,
            technician_id: user.id,
            latitude: t.client_latitude!,
            longitude: t.client_longitude!,
            radius_m: FENCE_RADIUS_M,
            status: "active",
            registered_at: new Date().toISOString(),
          },
          { onConflict: "ticket_id,technician_id" },
        );
      }
    };

    const recentlyTriggered = new Set<string>();

    const checkProximity = async (lat: number, lon: number) => {
      const { data: fences } = await supabase
        .from("ticket_geofences")
        .select("id, ticket_id, latitude, longitude, radius_m, status")
        .eq("technician_id", user.id)
        .eq("status", "active");
      if (!fences) return;

      for (const f of fences) {
        const d = haversine(lat, lon, Number(f.latitude), Number(f.longitude));
        if (d <= f.radius_m && !recentlyTriggered.has(f.ticket_id)) {
          recentlyTriggered.add(f.ticket_id);
          setTimeout(() => recentlyTriggered.delete(f.ticket_id), 10 * 60_000);

          await supabase.from("geofence_events").insert({
            geofence_id: f.id,
            ticket_id: f.ticket_id,
            technician_id: user.id,
            event_type: "enter",
            distance_m: Math.round(d),
            latitude: lat,
            longitude: lon,
          });
          await supabase
            .from("ticket_geofences")
            .update({ status: "triggered", triggered_at: new Date().toISOString() })
            .eq("id", f.id);

          await LocalNotifications.schedule({
            notifications: [
              {
                id: Math.floor(Math.random() * 100000),
                title: "Sei arrivato dal cliente",
                body: "Tocca per aprire l'intervento e avviare il timer.",
                extra: { ticketId: f.ticket_id },
                schedule: { at: new Date(Date.now() + 200) },
              },
            ],
          });
        }
      }
    };

    init();

    // Apri ticket al tap della notifica
    const sub = LocalNotifications.addListener("localNotificationActionPerformed", (e) => {
      const ticketId = e.notification?.extra?.ticketId;
      if (ticketId) navigate(`/tecnico/ticket/${ticketId}`);
    });

    // Ri-sync periodico ogni 5 min
    const syncInt = setInterval(syncFences, 5 * 60_000);

    return () => {
      mounted = false;
      clearInterval(syncInt);
      sub.then((s) => s.remove()).catch(() => {});
      if (watcherIdRef.current && bgGeo) {
        bgGeo.removeWatcher({ id: watcherIdRef.current }).catch(() => {});
      }
    };
  }, [user, navigate]);
}

function haversine(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371000;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}