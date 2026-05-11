import { getRouteInfo, calculateDistanceKm, formatDuration } from "@/lib/geoUtils";
import { supabase } from "@/integrations/supabase/client";

export interface ActualDistanceResult {
  distanceKm: number;
  durationMinutes: number;
  durationFormatted: string;
  isRealRoute: boolean;
}

/**
 * Calculate actual distance between two GPS points using Mapbox Directions API
 * Falls back to Haversine formula with road distance estimation if API fails
 */
export async function calculateActualDistance(
  startLat: number,
  startLon: number,
  endLat: number,
  endLon: number
): Promise<ActualDistanceResult> {
  // Try to get Mapbox token
  const { data: settings } = await supabase
    .from("app_settings")
    .select("value")
    .eq("key", "mapbox_token")
    .single();

  const mapboxToken = settings?.value;

  if (mapboxToken) {
    // Try Mapbox Directions API for real road distance
    const routeInfo = await getRouteInfo(
      startLat,
      startLon,
      endLat,
      endLon,
      mapboxToken
    );

    if (routeInfo) {
      return {
        distanceKm: routeInfo.distanceKm,
        durationMinutes: routeInfo.durationMinutes,
        durationFormatted: routeInfo.durationFormatted,
        isRealRoute: true,
      };
    }
  }

  // Fallback: Haversine distance with road multiplier
  const straightLineKm = calculateDistanceKm(startLat, startLon, endLat, endLon);
  const estimatedRoadKm = straightLineKm * 1.3; // Typical road/straight-line ratio
  const estimatedMinutes = (estimatedRoadKm / 50) * 60; // Assume 50 km/h average

  return {
    distanceKm: estimatedRoadKm,
    durationMinutes: estimatedMinutes,
    durationFormatted: formatDuration(estimatedMinutes),
    isRealRoute: false,
  };
}

/**
 * Calculate estimated distance from company HQ to a destination
 */
export async function calculateEstimatedDistance(
  companyId: string,
  destLat: number,
  destLon: number
): Promise<ActualDistanceResult | null> {
  // Get company HQ coordinates
  const { data: company } = await supabase
    .from("companies")
    .select("sede_logistica_lat, sede_logistica_lon")
    .eq("id", companyId)
    .single();

  if (!company?.sede_logistica_lat || !company?.sede_logistica_lon) {
    console.warn("Company HQ coordinates not configured");
    return null;
  }

  return calculateActualDistance(
    company.sede_logistica_lat,
    company.sede_logistica_lon,
    destLat,
    destLon
  );
}
