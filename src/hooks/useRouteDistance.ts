import { useState, useEffect } from "react";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useAppSettingsObject } from "@/hooks/useAppSettings";
import { getRouteInfo, calculateDistanceKm, RouteInfo } from "@/lib/geoUtils";
import { supabase } from "@/integrations/supabase/client";

interface UseRouteDistanceParams {
  clientId?: string | null;
  machineId?: string | null;
  clientLocationId?: string | null;
  enabled?: boolean;
  originMode?: 'hq' | 'previous_ticket';
  currentTicketId?: string | null;
  technicianUserId?: string | null;
}

interface OriginInfo {
  type: 'previous_ticket' | 'hq';
  ticketNumber?: string;
}

interface RouteDistanceResult {
  distanceKm: number | null;
  durationMinutes: number | null;
  durationFormatted: string | null;
  isLoading: boolean;
  error: string | null;
  isRealRoute: boolean;
  originInfo: OriginInfo | null;
  sameClientSameAddress: boolean;
}

/**
 * Hook to calculate the real road distance from origin to client/machine location.
 * Origin can be company HQ (default) or the previous closed ticket's location.
 * Detects same-client-same-address scenarios to avoid duplicate travel/call fees.
 */
export function useRouteDistance({
  clientId,
  machineId,
  clientLocationId,
  enabled = true,
  originMode = 'hq',
  currentTicketId,
  technicianUserId,
}: UseRouteDistanceParams): RouteDistanceResult {
  const { currentCompany } = useCompanyContext();
  const { settings } = useAppSettingsObject();
  const mapboxToken = settings?.mapbox_token || "";

  const [result, setResult] = useState<RouteDistanceResult>({
    distanceKm: null,
    durationMinutes: null,
    durationFormatted: null,
    isLoading: false,
    error: null,
    isRealRoute: false,
    originInfo: null,
    sameClientSameAddress: false,
  });

  useEffect(() => {
    if (!enabled || (!clientId && !machineId)) {
      return;
    }

    const fetchDistance = async () => {
      setResult((prev) => ({ ...prev, isLoading: true, error: null }));

      try {
        let originLat: number | null = null;
        let originLon: number | null = null;
        let originInfo: OriginInfo = { type: 'hq' };

        // Try to get origin from previous ticket if requested
        if (originMode === 'previous_ticket' && technicianUserId && currentTicketId) {
          // Filter to today's tickets only
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          const startOfToday = today.toISOString();

          const { data: prevTicket } = await supabase
            .from("tickets")
            .select("id, ticket_number, client_latitude, client_longitude, client_id, client_location_id")
            .eq("assigned_to", technicianUserId)
            .in("status", ["chiuso", "risolto"])
            .neq("id", currentTicketId)
            .gte("closed_at", startOfToday)
            .order("closed_at", { ascending: false })
            .limit(1)
            .maybeSingle();

          if (prevTicket) {
            // Check if same client and same address
            const sameClient = prevTicket.client_id === clientId;
            const sameLocation = clientLocationId
              ? prevTicket.client_location_id === clientLocationId
              : !prevTicket.client_location_id; // both null = same (fallback address)

            if (sameClient && sameLocation) {
              // Same client, same address today → 0 km, no travel
              setResult({
                distanceKm: 0,
                durationMinutes: 0,
                durationFormatted: "0 min",
                isLoading: false,
                error: null,
                isRealRoute: true,
                originInfo: { type: 'previous_ticket', ticketNumber: prevTicket.ticket_number },
                sameClientSameAddress: true,
              });
              return;
            }

            // Different client/address: use previous ticket as origin
            if (prevTicket.client_latitude && prevTicket.client_longitude) {
              originLat = prevTicket.client_latitude;
              originLon = prevTicket.client_longitude;
              originInfo = { type: 'previous_ticket', ticketNumber: prevTicket.ticket_number };
            }
          }
        }

        // Fallback to company HQ
        if (!originLat || !originLon) {
          originLat = currentCompany?.sede_logistica_lat ?? null;
          originLon = currentCompany?.sede_logistica_lon ?? null;
          originInfo = { type: 'hq' };
        }

        if (!originLat || !originLon) {
          setResult({
            distanceKm: null,
            durationMinutes: null,
            durationFormatted: null,
            isLoading: false,
            error: "Sede logistica non configurata",
            isRealRoute: false,
            originInfo: null,
            sameClientSameAddress: false,
          });
          return;
        }

        // --- Get destination coordinates ---
        let destinationAddress: string | null = null;
        let destLat: number | null = null;
        let destLon: number | null = null;

        if (clientLocationId) {
          const { data: location } = await supabase
            .from("client_locations")
            .select("address, city, province, postal_code, latitude, longitude")
            .eq("id", clientLocationId)
            .single();

          if (location?.address) {
            destinationAddress = formatItalianAddress({
              street: location.address,
              city: location.city,
              province: location.province,
              cap: location.postal_code,
            });
            if (location.latitude && location.longitude) {
              destLat = location.latitude;
              destLon = location.longitude;
            }
          }
        }

        if (!destinationAddress && machineId) {
          const { data: machine } = await supabase
            .from("machines")
            .select("installation_address, installation_city, installation_province, installation_cap")
            .eq("id", machineId)
            .single();

          if (machine?.installation_address) {
            destinationAddress = formatItalianAddress({
              street: machine.installation_address,
              city: machine.installation_city,
              province: machine.installation_province,
              cap: machine.installation_cap,
            });
          }
        }

        if (!destinationAddress && clientId) {
          const { data: client } = await supabase
            .from("clients")
            .select("installation_address, legal_address")
            .eq("id", clientId)
            .single();

          if (client?.installation_address) {
            destinationAddress = client.installation_address;
          } else if (client?.legal_address) {
            destinationAddress = client.legal_address;
          }
        }

        if (!destinationAddress) {
          setResult({
            distanceKm: null, durationMinutes: null, durationFormatted: null,
            isLoading: false, error: "Indirizzo destinazione non disponibile",
            isRealRoute: false, originInfo: null, sameClientSameAddress: false,
          });
          return;
        }

        // Geocode destination if needed
        if (mapboxToken && (!destLat || !destLon)) {
          try {
            const coords = await geocodeItalianAddress(destinationAddress, mapboxToken);
            if (coords) {
              destLat = coords.lat;
              destLon = coords.lon;
            }
          } catch (geoError) {
            console.error("Geocoding error:", geoError);
          }
        }

        if (!destLat || !destLon) {
          setResult({
            distanceKm: null, durationMinutes: null, durationFormatted: null,
            isLoading: false, error: "Impossibile geocodificare l'indirizzo",
            isRealRoute: false, originInfo: null, sameClientSameAddress: false,
          });
          return;
        }

        // Try Mapbox route
        let routeInfo: RouteInfo | null = null;
        if (mapboxToken) {
          routeInfo = await getRouteInfo(originLat, originLon, destLat, destLon, mapboxToken);
        }

        if (routeInfo) {
          setResult({
            distanceKm: routeInfo.distanceKm,
            durationMinutes: routeInfo.durationMinutes,
            durationFormatted: routeInfo.durationFormatted,
            isLoading: false, error: null, isRealRoute: true, originInfo,
            sameClientSameAddress: false,
          });
        } else {
          const straightLineDistance = calculateDistanceKm(originLat, originLon, destLat, destLon);
          const estimatedRoadDistance = straightLineDistance * 1.3;
          const estimatedMinutes = (estimatedRoadDistance / 50) * 60;

          setResult({
            distanceKm: Math.round(estimatedRoadDistance * 10) / 10,
            durationMinutes: Math.round(estimatedMinutes),
            durationFormatted: formatMinutes(Math.round(estimatedMinutes)),
            isLoading: false, error: null, isRealRoute: false, originInfo,
            sameClientSameAddress: false,
          });
        }
      } catch (error) {
        console.error("Error calculating route distance:", error);
        setResult({
          distanceKm: null, durationMinutes: null, durationFormatted: null,
          isLoading: false, error: "Errore nel calcolo della distanza",
          isRealRoute: false, originInfo: null, sameClientSameAddress: false,
        });
      }
    };

    fetchDistance();
  }, [clientId, machineId, clientLocationId, currentCompany?.sede_logistica_lat, currentCompany?.sede_logistica_lon, mapboxToken, enabled, originMode, currentTicketId, technicianUserId]);

  return result;
}

function formatMinutes(minutes: number): string {
  if (minutes < 60) {
    return `${minutes} min`;
  }
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hours}h ${mins}min` : `${hours}h`;
}

/**
 * Costruisce una stringa indirizzo italiana ben formattata per il geocoding
 * Mapbox: "Via X 3, 81032 Teverola CE". Rimuove suffissi rumorosi tipo
 * " - AREA SVILUPPO INDUSTRIALE" che possono confondere il geocoder.
 */
function formatItalianAddress(parts: {
  street?: string | null;
  city?: string | null;
  province?: string | null;
  cap?: string | null;
}): string {
  const cleanStreet = (parts.street || "")
    // Taglia descrizioni dopo trattino o virgola (es. "- AREA SVILUPPO INDUSTRIALE")
    .split(/\s[-–]\s/)[0]
    .trim();
  const localityBits = [parts.cap, parts.city, parts.province].filter(Boolean).join(" ");
  return [cleanStreet, localityBits].filter(Boolean).join(", ");
}

/**
 * Geocoding robusto: prova prima l'indirizzo completo; se fallisce o restituisce
 * un risultato a precisione bassa, ripiega su CAP + città per garantire almeno
 * la geolocalizzazione corretta del comune.
 */
async function geocodeItalianAddress(
  address: string,
  token: string
): Promise<{ lat: number; lon: number } | null> {
  const tryQuery = async (query: string, types?: string) => {
    const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query + ", Italy")}.json?access_token=${token}&country=IT&language=it&limit=1${types ? `&types=${types}` : ""}`;
    const res = await fetch(url);
    const data = await res.json();
    const feature = data.features?.[0];
    if (!feature) return null;
    const [lon, lat] = feature.center;
    return { lat, lon, relevance: feature.relevance ?? 0 };
  };

  // 1) prova address completo, ma solo risultati di tipo "address"
  const primary = await tryQuery(address, "address");
  if (primary && primary.relevance >= 0.7) {
    return { lat: primary.lat, lon: primary.lon };
  }

  // 2) fallback: estrae la parte locality (CAP + città + provincia)
  const localityMatch = address.split(",").slice(-1)[0]?.trim();
  if (localityMatch) {
    const fallback = await tryQuery(localityMatch, "place,postcode");
    if (fallback) return { lat: fallback.lat, lon: fallback.lon };
  }

  // 3) ultima spiaggia: usa la prima risposta anche con bassa relevance
  return primary ? { lat: primary.lat, lon: primary.lon } : null;
}
