import { useState, useCallback } from "react";
import { useAppSettingsObject } from "@/hooks/useAppSettings";

interface GeocodingResult {
  lat: number;
  lon: number;
  address: string;
  place_name: string;
}

interface CachedCoordinate {
  lat: number;
  lon: number;
  timestamp: number;
}

// In-memory cache for geocoded addresses
const geocodeCache = new Map<string, CachedCoordinate>();
const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

/**
 * Pulisce un indirizzo italiano grezzo prima di passarlo a Mapbox.
 * Rimuove suffissi descrittivi (es. " - AREA SVILUPPO INDUSTRIALE")
 * che fanno matchare strade con lo stesso nome in altre regioni.
 */
function sanitizeItalianAddress(raw: string): string {
  return raw
    .replace(/\s[-–—]\s.*$/g, "") // taglia tutto dopo " - " / " – "
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Estrae l'ultimo "blocco località" da un indirizzo (CAP + città + provincia)
 * per il fallback geocoding quando l'indirizzo specifico non risolve bene.
 */
function extractLocalityFallback(raw: string): string | null {
  // Prova a trovare "<CAP> <CITTA> [PR]" anche senza virgole
  const m = raw.match(/\b(\d{5})\s+([A-Za-zÀ-ù'’\s]+?)(?:\s+([A-Z]{2}))?\b/);
  if (m) {
    const [, cap, city, prov] = m;
    return [cap, city.trim(), prov].filter(Boolean).join(" ");
  }
  // Altrimenti l'ultimo segmento separato da virgola
  const tail = raw.split(",").map((s) => s.trim()).filter(Boolean).pop();
  return tail || null;
}

export function useGeocoding() {
  const { settings } = useAppSettingsObject();
  const mapboxToken = settings?.mapbox_token || "";
  const [isGeocoding, setIsGeocoding] = useState(false);

  const geocodeAddress = useCallback(async (address: string): Promise<GeocodingResult | null> => {
    if (!address || !mapboxToken) return null;

    const cleaned = sanitizeItalianAddress(address);
    const normalizedAddress = cleaned.toLowerCase();
    
    // Check cache first
    const cached = geocodeCache.get(normalizedAddress);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      return {
        lat: cached.lat,
        lon: cached.lon,
        address: normalizedAddress,
        place_name: cleaned,
      };
    }

    const queryMapbox = async (q: string, types?: string) => {
      const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(
        `${q}, Italy`,
      )}.json?access_token=${mapboxToken}&country=IT&language=it&limit=1${types ? `&types=${types}` : ""}`;
      const response = await fetch(url);
      if (!response.ok) return null;
      const data = await response.json();
      const f = data.features?.[0];
      if (!f) return null;
      const [lon, lat] = f.center;
      return { lat, lon, place_name: f.place_name as string, relevance: (f.relevance as number) ?? 0 };
    };

    try {
      // 1) prova address completo (alta precisione)
      let chosen = await queryMapbox(cleaned, "address");
      // Se la confidence è bassa, cadiamo al fallback su località per evitare
      // match casuali di vie con lo stesso nome in altre regioni.
      if (!chosen || chosen.relevance < 0.7) {
        const locality = extractLocalityFallback(cleaned);
        if (locality) {
          const fallback = await queryMapbox(locality, "place,postcode,locality");
          if (fallback) chosen = fallback;
        }
      }
      if (!chosen) return null;

      const result: GeocodingResult = {
        lat: chosen.lat,
        lon: chosen.lon,
        address: chosen.place_name,
        place_name: chosen.place_name,
      };

      geocodeCache.set(normalizedAddress, {
        lat: chosen.lat,
        lon: chosen.lon,
        timestamp: Date.now(),
      });

      return result;
    } catch (error) {
      console.error("Geocoding error:", error);
      return null;
    }
  }, [mapboxToken]);

  const geocodeMultiple = useCallback(async (addresses: Array<{ id: string; address: string | null }>): Promise<Map<string, GeocodingResult>> => {
    const results = new Map<string, GeocodingResult>();
    
    if (!mapboxToken) return results;
    
    setIsGeocoding(true);
    
    try {
      // Process in batches to avoid rate limiting
      const BATCH_SIZE = 5;
      const addressesWithData = addresses.filter(a => a.address);
      
      for (let i = 0; i < addressesWithData.length; i += BATCH_SIZE) {
        const batch = addressesWithData.slice(i, i + BATCH_SIZE);
        
        await Promise.all(batch.map(async ({ id, address }) => {
          if (!address) return;
          const result = await geocodeAddress(address);
          if (result) {
            results.set(id, result);
          }
        }));
        
        // Small delay between batches to respect rate limits
        if (i + BATCH_SIZE < addressesWithData.length) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }
      }
    } finally {
      setIsGeocoding(false);
    }
    
    return results;
  }, [mapboxToken, geocodeAddress]);

  const calculateRoute = useCallback(async (
    origin: { lat: number; lon: number },
    destination: { lat: number; lon: number }
  ): Promise<{ distance: number; duration: number; geometry: any } | null> => {
    if (!mapboxToken) return null;

    try {
      const response = await fetch(
        `https://api.mapbox.com/directions/v5/mapbox/driving/${origin.lon},${origin.lat};${destination.lon},${destination.lat}?access_token=${mapboxToken}&geometries=geojson&overview=full`
      );
      
      if (!response.ok) {
        console.error("Route calculation failed:", response.statusText);
        return null;
      }

      const data = await response.json();
      
      if (data.routes && data.routes.length > 0) {
        const route = data.routes[0];
        return {
          distance: route.distance, // meters
          duration: route.duration, // seconds
          geometry: route.geometry,
        };
      }
      
      return null;
    } catch (error) {
      console.error("Route calculation error:", error);
      return null;
    }
  }, [mapboxToken]);

  const optimizeRoute = useCallback(async (
    origin: { lat: number; lon: number },
    waypoints: Array<{ id: string; lat: number; lon: number }>
  ): Promise<{ order: string[]; totalDistance: number; totalDuration: number; geometry: any } | null> => {
    if (!mapboxToken || waypoints.length === 0) return null;

    try {
      const coordinates = [
        `${origin.lon},${origin.lat}`,
        ...waypoints.map(w => `${w.lon},${w.lat}`)
      ].join(';');

      const response = await fetch(
        `https://api.mapbox.com/optimized-trips/v1/mapbox/driving/${coordinates}?access_token=${mapboxToken}&roundtrip=false&source=first&geometries=geojson&overview=full`
      );
      
      if (!response.ok) {
        console.error("Route optimization failed:", response.statusText);
        return null;
      }

      const data = await response.json();
      
      if (data.trips && data.trips.length > 0) {
        const trip = data.trips[0];
        
        const waypointOrder = data.waypoints
          .slice(1)
          .sort((a: any, b: any) => a.waypoint_index - b.waypoint_index)
          .map((w: any, idx: number) => waypoints[w.waypoint_index - 1]?.id || idx.toString());
        
        return {
          order: waypointOrder,
          totalDistance: trip.distance,
          totalDuration: trip.duration,
          geometry: trip.geometry,
        };
      }
      
      return null;
    } catch (error) {
      console.error("Route optimization error:", error);
      return null;
    }
  }, [mapboxToken]);

  return {
    geocodeAddress,
    geocodeMultiple,
    calculateRoute,
    optimizeRoute,
    isGeocoding,
    hasToken: !!mapboxToken,
  };
}

// Utility function to format distance
export function formatDistance(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(1)} km`;
}

// Utility function to format duration
export function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  
  if (hours > 0) {
    return `${hours}h ${minutes}min`;
  }
  return `${minutes} min`;
}
