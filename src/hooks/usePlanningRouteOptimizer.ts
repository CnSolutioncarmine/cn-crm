import { useState, useCallback } from "react";
import { useGeocoding } from "@/hooks/useGeocoding";

interface RoutePoint {
  id: string;
  lat: number;
  lon: number;
  label: string;
  time?: string;
}

interface OptimizedRoute {
  order: RoutePoint[];
  totalDistanceKm: number;
  totalDurationMin: number;
  geometry?: any;
}

export function usePlanningRouteOptimizer() {
  const { optimizeRoute, calculateRoute, hasToken } = useGeocoding();
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [optimizedRoute, setOptimizedRoute] = useState<OptimizedRoute | null>(null);

  const optimize = useCallback(async (
    origin: { lat: number; lon: number },
    waypoints: RoutePoint[]
  ) => {
    if (!hasToken || waypoints.length === 0) return null;
    setIsOptimizing(true);

    try {
      if (waypoints.length === 1) {
        const route = await calculateRoute(origin, waypoints[0]);
        const result: OptimizedRoute = {
          order: waypoints,
          totalDistanceKm: route ? Math.round(route.distance / 100) / 10 : 0,
          totalDurationMin: route ? Math.round(route.duration / 60) : 0,
          geometry: route?.geometry,
        };
        setOptimizedRoute(result);
        return result;
      }

      const optimized = await optimizeRoute(origin, waypoints);
      if (!optimized) {
        setOptimizedRoute(null);
        return null;
      }

      const orderedPoints = optimized.order
        .map(id => waypoints.find(w => w.id === id))
        .filter(Boolean) as RoutePoint[];

      const result: OptimizedRoute = {
        order: orderedPoints,
        totalDistanceKm: Math.round(optimized.totalDistance / 100) / 10,
        totalDurationMin: Math.round(optimized.totalDuration / 60),
        geometry: optimized.geometry,
      };
      setOptimizedRoute(result);
      return result;
    } catch (e) {
      console.error("Route optimization error:", e);
      return null;
    } finally {
      setIsOptimizing(false);
    }
  }, [hasToken, optimizeRoute, calculateRoute]);

  return {
    optimize,
    optimizedRoute,
    isOptimizing,
    hasToken,
    clearRoute: () => setOptimizedRoute(null),
  };
}
