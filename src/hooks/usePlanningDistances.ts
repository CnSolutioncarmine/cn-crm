import { useMemo } from "react";

interface DistanceTicket {
  id: string;
  assigned_to: string | null;
  scheduled_date: string;
  scheduled_time: string | null;
  client_latitude?: number | null;
  client_longitude?: number | null;
  installation_address?: string | null;
}

export interface DistanceBadgeData {
  fromTicketId: string;
  toTicketId: string;
  distanceKm: number;
  durationMin: number;
}

// Haversine formula with road multiplier
function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c * 1.3; // 1.3 road multiplier
}

export function usePlanningDistances(tickets: DistanceTicket[]) {
  const distances = useMemo(() => {
    const result = new Map<string, DistanceBadgeData>();

    // Group tickets by tech+day
    const groups = new Map<string, DistanceTicket[]>();
    tickets.forEach(t => {
      if (!t.assigned_to || !t.scheduled_time) return;
      const key = `${t.assigned_to}_${t.scheduled_date}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(t);
    });

    groups.forEach(group => {
      // Sort by scheduled_time
      group.sort((a, b) => (a.scheduled_time || "").localeCompare(b.scheduled_time || ""));
      
      for (let i = 0; i < group.length - 1; i++) {
        const from = group[i];
        const to = group[i + 1];
        const lat1 = (from as any).client_latitude;
        const lon1 = (from as any).client_longitude;
        const lat2 = (to as any).client_latitude;
        const lon2 = (to as any).client_longitude;

        if (lat1 && lon1 && lat2 && lon2) {
          const km = haversineKm(lat1, lon1, lat2, lon2);
          const mins = Math.round(km * 1.2); // ~50km/h average
          result.set(`${from.id}_${to.id}`, {
            fromTicketId: from.id,
            toTicketId: to.id,
            distanceKm: Math.round(km * 10) / 10,
            durationMin: mins,
          });
        }
      }
    });

    return result;
  }, [tickets]);

  const totalKmByTech = useMemo(() => {
    const totals = new Map<string, number>();
    distances.forEach(d => {
      const fromTicket = tickets.find(t => t.id === d.fromTicketId);
      if (fromTicket?.assigned_to) {
        totals.set(fromTicket.assigned_to, (totals.get(fromTicket.assigned_to) || 0) + d.distanceKm);
      }
    });
    return totals;
  }, [distances, tickets]);

  return { distances, totalKmByTech };
}
