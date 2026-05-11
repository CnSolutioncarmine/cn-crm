/**
 * Route information from Mapbox Directions API
 */
export interface RouteInfo {
  distanceKm: number;        // Real road distance in km
  durationMinutes: number;   // Travel time in minutes (based on speed limits)
  durationFormatted: string; // "25 min" or "1h 15min"
}

/**
 * Calculate the distance between two GPS coordinates using the Haversine formula
 * This is a fallback when Mapbox Directions API is not available
 * @param lat1 Latitude of point 1
 * @param lon1 Longitude of point 1
 * @param lat2 Latitude of point 2
 * @param lon2 Longitude of point 2
 * @returns Distance in kilometers
 */
export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Format a distance in km to a readable string
 * @param distanceKm Distance in kilometers
 * @returns Formatted string like "15.3 km"
 */
export function formatDistance(distanceKm: number): string {
  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)} m`;
  }
  return `${distanceKm.toFixed(1)} km`;
}

/**
 * Format duration in minutes to a readable string
 * @param minutes Duration in minutes
 * @returns Formatted string like "25 min" or "1h 15min"
 */
export function formatDuration(minutes: number): string {
  if (minutes < 60) {
    return `${Math.round(minutes)} min`;
  }
  const hours = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  return mins > 0 ? `${hours}h ${mins}min` : `${hours}h`;
}

/**
 * Get route information using Mapbox Directions API
 * Returns real road distance and travel time based on speed limits
 * @param originLat Origin latitude
 * @param originLon Origin longitude
 * @param destLat Destination latitude
 * @param destLon Destination longitude
 * @param mapboxToken Mapbox API token
 * @returns Route info or null if API fails
 */
export async function getRouteInfo(
  originLat: number,
  originLon: number,
  destLat: number,
  destLon: number,
  mapboxToken: string
): Promise<RouteInfo | null> {
  try {
    const response = await fetch(
      `https://api.mapbox.com/directions/v5/mapbox/driving/` +
      `${originLon},${originLat};${destLon},${destLat}` +
      `?access_token=${mapboxToken}&overview=false`
    );
    
    if (!response.ok) {
      console.error("Mapbox Directions API error:", response.status);
      return null;
    }
    
    const data = await response.json();
    
    if (data.routes && data.routes.length > 0) {
      const route = data.routes[0];
      const durationMinutes = route.duration / 60; // Convert seconds to minutes
      return {
        distanceKm: route.distance / 1000,        // Convert meters to km
        durationMinutes,
        durationFormatted: formatDuration(durationMinutes)
      };
    }
    return null;
  } catch (error) {
    console.error("Error fetching route:", error);
    return null;
  }
}
