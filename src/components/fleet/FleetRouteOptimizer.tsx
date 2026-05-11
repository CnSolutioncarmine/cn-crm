import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Navigation, MapPin, ArrowRight, Zap } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useVehicles } from "@/hooks/useVehicles";
import { useVerizonMappings } from "@/hooks/useVerizonConnect";
import { format } from "date-fns";
import { toast } from "sonner";

interface TicketWithLocation {
  id: string;
  subject: string;
  clientName: string;
  address: string;
  lat: number | null;
  lon: number | null;
  priority: string;
}

export function FleetRouteOptimizer() {
  const { currentCompany } = useCompanyContext();
  const { data: vehicles } = useVehicles();
  const { data: mappings } = useVerizonMappings();
  const [selectedEmployee, setSelectedEmployee] = useState<string>("all");
  const [optimized, setOptimized] = useState<TicketWithLocation[]>([]);

  // Fetch today's open tickets with locations
  const { data: todayTickets } = useQuery({
    queryKey: ["route-optimizer-tickets", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      const today = format(new Date(), "yyyy-MM-dd");
      const { data, error } = await supabase
        .from("tickets")
        .select(`
          id, subject, priority, assigned_to,
          client:clients!tickets_client_id_fkey(company_name, installation_address, lat, lon)
        `)
        .eq("company_id", currentCompany.id)
        .in("status", ["aperto", "in_lavorazione", "assegnato"])
        .order("priority");
      if (error) throw error;
      return (data || []).map((t: any) => ({
        id: t.id,
        subject: t.subject,
        clientName: t.client?.company_name || "N/D",
        address: t.client?.installation_address || "",
        lat: t.client?.lat,
        lon: t.client?.lon,
        priority: t.priority || "normale",
        assignedTo: t.assigned_to,
      }));
    },
    enabled: !!currentCompany?.id,
  });

  // Get employees with vehicles
  const employeesWithVehicles = useMemo(() => {
    if (!vehicles) return [];
    return vehicles
      .filter(v => v.assigned_employee_id && v.assigned_employee)
      .map(v => ({
        id: v.assigned_employee_id!,
        name: `${v.assigned_employee!.first_name} ${v.assigned_employee!.last_name}`,
        licensePlate: v.license_plate,
      }));
  }, [vehicles]);

  // Get vehicle's current location from mappings
  const getVehicleLocation = (employeeId: string) => {
    const vehicle = vehicles?.find(v => v.assigned_employee_id === employeeId);
    if (!vehicle) return null;
    const mapping = mappings?.find(m => m.vehicle_id === vehicle.id);
    if (!mapping?.last_lat || !mapping?.last_lon) return null;
    return { lat: mapping.last_lat, lon: mapping.last_lon };
  };

  const filteredTickets = useMemo(() => {
    if (!todayTickets) return [];
    if (selectedEmployee === "all") return todayTickets;
    return todayTickets.filter((t: any) => t.assignedTo === selectedEmployee);
  }, [todayTickets, selectedEmployee]);

  // Nearest-neighbor optimization
  const optimizeRoute = () => {
    const ticketsWithCoords = filteredTickets.filter(t => t.lat && t.lon);
    if (ticketsWithCoords.length === 0) {
      toast.error("Nessun ticket con coordinate GPS");
      return;
    }

    // Start from vehicle location or first ticket
    let startLat: number, startLon: number;
    if (selectedEmployee !== "all") {
      const vLoc = getVehicleLocation(selectedEmployee);
      if (vLoc) {
        startLat = vLoc.lat;
        startLon = vLoc.lon;
      } else {
        startLat = ticketsWithCoords[0].lat!;
        startLon = ticketsWithCoords[0].lon!;
      }
    } else {
      startLat = ticketsWithCoords[0].lat!;
      startLon = ticketsWithCoords[0].lon!;
    }

    // Nearest neighbor
    const remaining = [...ticketsWithCoords];
    const result: TicketWithLocation[] = [];
    let curLat = startLat;
    let curLon = startLon;

    // Prioritize "fermo_macchina" first
    const urgent = remaining.filter(t => t.priority === "fermo_macchina");
    for (const u of urgent) {
      result.push(u);
      remaining.splice(remaining.indexOf(u), 1);
      curLat = u.lat!;
      curLon = u.lon!;
    }

    while (remaining.length > 0) {
      let nearest = 0;
      let minDist = Infinity;
      for (let i = 0; i < remaining.length; i++) {
        const dist = haversine(curLat, curLon, remaining[i].lat!, remaining[i].lon!);
        if (dist < minDist) {
          minDist = dist;
          nearest = i;
        }
      }
      result.push(remaining[nearest]);
      curLat = remaining[nearest].lat!;
      curLon = remaining[nearest].lon!;
      remaining.splice(nearest, 1);
    }

    setOptimized(result);
    toast.success(`Percorso ottimizzato: ${result.length} tappe`);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Navigation className="h-4 w-4" />
          Ottimizzazione Percorsi
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-3">
          <Select value={selectedEmployee} onValueChange={setSelectedEmployee}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Tutti i tecnici" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tutti i tecnici</SelectItem>
              {employeesWithVehicles.map(e => (
                <SelectItem key={e.id} value={e.id}>{e.name} ({e.licensePlate})</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={optimizeRoute} disabled={filteredTickets.length === 0} className="gap-2">
            <Zap className="h-4 w-4" />
            Ottimizza
          </Button>
        </div>

        <p className="text-xs text-muted-foreground">
          {filteredTickets.length} ticket aperti — {filteredTickets.filter(t => t.lat && t.lon).length} con coordinate GPS
        </p>

        {optimized.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm font-medium">Ordine suggerito:</p>
            {optimized.map((ticket, i) => (
              <div key={ticket.id} className="flex items-center gap-3 p-2 rounded-lg border">
                <Badge variant="outline" className="shrink-0 w-7 h-7 flex items-center justify-center text-xs">
                  {i + 1}
                </Badge>
                <MapPin className="h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{ticket.clientName}</p>
                  <p className="text-xs text-muted-foreground truncate">{ticket.address}</p>
                </div>
                {i < optimized.length - 1 && (
                  <ArrowRight className="h-3 w-3 text-muted-foreground shrink-0" />
                )}
              </div>
            ))}
          </div>
        )}

        {filteredTickets.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-4">
            Nessun ticket aperto per oggi
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function haversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
