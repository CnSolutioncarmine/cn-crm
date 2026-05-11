import { useState, useEffect, useRef, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useAppSettingsObject } from "@/hooks/useAppSettings";
import { useGeocoding, formatDistance, formatDuration } from "@/hooks/useGeocoding";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MapPin, Ticket, AlertTriangle, Clock, Settings, Navigation, Route, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useNavigate, Link } from "react-router-dom";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";

interface MapTicket {
  id: string;
  ticket_number: string;
  subject: string;
  status: string;
  priority: string;
  created_at: string;
  client_name: string;
  client_address: string | null;
  lat: number | null;
  lon: number | null;
  geocoded?: boolean;
}

const statusColors: Record<string, string> = {
  aperto: "#3b82f6",
  assegnato: "#8b5cf6",
  in_lavorazione: "#eab308",
  in_attesa_ricambi: "#f97316",
  risolto: "#10b981",
  chiuso: "#22c55e",
};

const priorityLabels: Record<string, string> = {
  fermo_macchina: "Fermo Macchina",
  alta: "Alta",
  normale: "Normale",
  bassa: "Bassa",
};

export default function TicketMap() {
  const navigate = useNavigate();
  const { currentCompany } = useCompanyContext();
  const { settings: appSettings, isLoading: isLoadingSettings } = useAppSettingsObject();
  const mapboxToken = appSettings?.mapbox_token || "";
  const { geocodeMultiple, optimizeRoute, isGeocoding } = useGeocoding();
  
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);
  
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [selectedTicket, setSelectedTicket] = useState<MapTicket | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const [geocodedTickets, setGeocodedTickets] = useState<MapTicket[]>([]);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [optimizedRoute, setOptimizedRoute] = useState<{ order: string[]; totalDistance: number; totalDuration: number } | null>(null);

  // Fetch tickets
  const { data: rawTickets, isLoading } = useQuery({
    queryKey: ["map-tickets", currentCompany?.id, statusFilter, priorityFilter],
    queryFn: async () => {
      let query = supabase
        .from("tickets")
        .select(`
          id,
          ticket_number,
          subject,
          status,
          priority,
          created_at,
          clients!inner(
            company_name,
            installation_address
          )
        `)
        .neq("status", "chiuso")
        .order("priority", { ascending: true });

      if (currentCompany?.id) {
        query = query.eq("company_id", currentCompany.id);
      }

      if (statusFilter !== "all") {
        query = query.eq("status", statusFilter as any);
      }

      if (priorityFilter !== "all") {
        query = query.eq("priority", priorityFilter as any);
      }

      const { data, error } = await query.limit(100);

      if (error) throw error;

      return (data || []).map((t: any) => ({
        id: t.id,
        ticket_number: t.ticket_number,
        subject: t.subject,
        status: t.status,
        priority: t.priority,
        created_at: t.created_at,
        client_name: t.clients?.company_name || "N/A",
        client_address: t.clients?.installation_address,
        lat: null,
        lon: null,
        geocoded: false,
      })) as MapTicket[];
    },
  });

  // Geocode addresses when raw tickets change
  useEffect(() => {
    if (!rawTickets || rawTickets.length === 0 || !mapboxToken) {
      setGeocodedTickets(rawTickets || []);
      return;
    }

    const doGeocode = async () => {
      const addressesToGeocode = rawTickets
        .filter(t => t.client_address)
        .map(t => ({ id: t.id, address: t.client_address }));

      if (addressesToGeocode.length === 0) {
        setGeocodedTickets(rawTickets);
        return;
      }

      const results = await geocodeMultiple(addressesToGeocode);
      
      const updated = rawTickets.map(ticket => {
        const geocoded = results.get(ticket.id);
        if (geocoded) {
          return {
            ...ticket,
            lat: geocoded.lat,
            lon: geocoded.lon,
            geocoded: true,
          };
        }
        return ticket;
      });

      setGeocodedTickets(updated);
    };

    doGeocode();
  }, [rawTickets, mapboxToken, geocodeMultiple]);

  // Initialize map
  useEffect(() => {
    if (!mapContainer.current || map.current || !mapboxToken) return;

    try {
      mapboxgl.accessToken = mapboxToken;
      
      map.current = new mapboxgl.Map({
        container: mapContainer.current,
        style: "mapbox://styles/mapbox/light-v11",
        center: [12.5, 41.9], // Italy center
        zoom: 5,
      });

      map.current.addControl(new mapboxgl.NavigationControl(), "top-right");
    } catch (error) {
      console.error("Map initialization error:", error);
      setMapError("Impossibile caricare la mappa. Verifica la configurazione.");
    }

    return () => {
      map.current?.remove();
      map.current = null;
    };
  }, [mapboxToken]);

  // Update markers when geocoded tickets change
  useEffect(() => {
    if (!map.current || !geocodedTickets) return;

    // Clear existing markers
    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = [];

    // Add new markers
    geocodedTickets.forEach((ticket) => {
      if (!ticket.lat || !ticket.lon) return;

      const el = document.createElement("div");
      el.className = "ticket-marker";
      el.style.width = "28px";
      el.style.height = "28px";
      el.style.borderRadius = "50%";
      el.style.backgroundColor = statusColors[ticket.status] || "#6b7280";
      el.style.border = ticket.priority === "fermo_macchina" ? "3px solid #ef4444" : "2px solid white";
      el.style.cursor = "pointer";
      el.style.boxShadow = "0 2px 6px rgba(0,0,0,0.3)";
      el.style.display = "flex";
      el.style.alignItems = "center";
      el.style.justifyContent = "center";
      
      // Add number indicator for optimized route
      if (optimizedRoute) {
        const orderIndex = optimizedRoute.order.indexOf(ticket.id);
        if (orderIndex !== -1) {
          el.innerHTML = `<span style="color: white; font-size: 12px; font-weight: bold;">${orderIndex + 1}</span>`;
        }
      }

      el.addEventListener("click", () => {
        setSelectedTicket(ticket);
      });

      const marker = new mapboxgl.Marker(el)
        .setLngLat([ticket.lon, ticket.lat])
        .addTo(map.current!);

      markersRef.current.push(marker);
    });

    // Fit bounds to show all markers
    const ticketsWithCoords = geocodedTickets.filter(t => t.lat && t.lon);
    if (ticketsWithCoords.length > 0) {
      const bounds = new mapboxgl.LngLatBounds();
      ticketsWithCoords.forEach((ticket) => {
        if (ticket.lat && ticket.lon) {
          bounds.extend([ticket.lon, ticket.lat]);
        }
      });
      map.current.fitBounds(bounds, { padding: 50 });
    }
  }, [geocodedTickets, optimizedRoute]);

  // Handle route optimization
  const handleOptimizeRoute = useCallback(async () => {
    if (!currentCompany?.sede_logistica_lat || !currentCompany?.sede_logistica_lon) {
      alert("Configura prima la sede logistica nelle Impostazioni.");
      return;
    }

    const ticketsWithCoords = geocodedTickets.filter(t => t.lat && t.lon);
    if (ticketsWithCoords.length < 2) {
      alert("Servono almeno 2 ticket con indirizzo valido per ottimizzare il percorso.");
      return;
    }

    setIsOptimizing(true);
    try {
      const origin = {
        lat: currentCompany.sede_logistica_lat,
        lon: currentCompany.sede_logistica_lon,
      };
      
      const waypoints = ticketsWithCoords.map(t => ({
        id: t.id,
        lat: t.lat!,
        lon: t.lon!,
      }));

      const result = await optimizeRoute(origin, waypoints);
      if (result) {
        setOptimizedRoute(result);
      }
    } finally {
      setIsOptimizing(false);
    }
  }, [geocodedTickets, currentCompany, optimizeRoute]);

  const ticketsWithCoords = geocodedTickets.filter(t => t.lat && t.lon);
  const ticketStats = {
    total: geocodedTickets.length,
    geocoded: ticketsWithCoords.length,
    critical: geocodedTickets.filter((t) => t.priority === "fermo_macchina").length,
    open: geocodedTickets.filter((t) => t.status === "aperto").length,
    inProgress: geocodedTickets.filter((t) => t.status === "in_lavorazione").length,
  };

  return (
    <div className="container mx-auto p-4 md:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <MapPin className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Mappa Ticket</h1>
            <p className="text-sm text-muted-foreground">
              {isGeocoding ? "Geocodifica indirizzi in corso..." : `${ticketStats.geocoded}/${ticketStats.total} ticket geolocalizzati`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={handleOptimizeRoute}
            disabled={isOptimizing || ticketsWithCoords.length < 2}
          >
            {isOptimizing ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Route className="h-4 w-4 mr-2" />
            )}
            Ottimizza Percorso
          </Button>
          
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="Stato" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tutti gli stati</SelectItem>
              <SelectItem value="aperto">Aperti</SelectItem>
              <SelectItem value="assegnato">Assegnati</SelectItem>
              <SelectItem value="in_lavorazione">In Lavorazione</SelectItem>
              <SelectItem value="in_attesa_ricambi">Attesa Ricambi</SelectItem>
            </SelectContent>
          </Select>

          <Select value={priorityFilter} onValueChange={setPriorityFilter}>
            <SelectTrigger className="w-[160px]">
              <SelectValue placeholder="Priorità" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tutte</SelectItem>
              <SelectItem value="fermo_macchina">Fermo Macchina</SelectItem>
              <SelectItem value="alta">Alta</SelectItem>
              <SelectItem value="normale">Normale</SelectItem>
              <SelectItem value="bassa">Bassa</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Optimized Route Info */}
      {optimizedRoute && (
        <Card className="border-green-200 bg-green-50/50">
          <CardContent className="py-4">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div className="flex items-center gap-3">
                <Navigation className="h-5 w-5 text-green-600" />
                <div>
                  <p className="font-medium text-green-800">Percorso Ottimizzato</p>
                  <p className="text-sm text-green-600">
                    {optimizedRoute.order.length} tappe • {formatDistance(optimizedRoute.totalDistance)} • {formatDuration(optimizedRoute.totalDuration)}
                  </p>
                </div>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setOptimizedRoute(null)}>
                Rimuovi
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-full bg-blue-100">
              <Ticket className="h-4 w-4 text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{ticketStats.total}</p>
              <p className="text-xs text-muted-foreground">Ticket Totali</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-full bg-red-100">
              <AlertTriangle className="h-4 w-4 text-red-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{ticketStats.critical}</p>
              <p className="text-xs text-muted-foreground">Critici</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-full bg-blue-100">
              <Clock className="h-4 w-4 text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{ticketStats.open}</p>
              <p className="text-xs text-muted-foreground">Aperti</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-full bg-green-100">
              <MapPin className="h-4 w-4 text-green-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{ticketStats.geocoded}</p>
              <p className="text-xs text-muted-foreground">Geolocalizzati</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Map */}
        <Card className="lg:col-span-2">
          <CardContent className="p-0">
            {isLoading || isLoadingSettings ? (
              <Skeleton className="h-[500px] rounded-lg" />
            ) : !mapboxToken ? (
              <div className="h-[500px] flex items-center justify-center bg-muted rounded-lg">
                <div className="text-center text-muted-foreground">
                  <MapPin className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p>Token Mapbox non configurato</p>
                  <p className="text-sm mt-2">
                    Vai in Impostazioni → Spedizioni per configurare il token Mapbox.
                  </p>
                  <Button asChild variant="outline" size="sm" className="mt-4">
                    <Link to="/impostazioni">
                      <Settings className="h-4 w-4 mr-2" />
                      Impostazioni
                    </Link>
                  </Button>
                </div>
              </div>
            ) : mapError ? (
              <div className="h-[500px] flex items-center justify-center bg-muted rounded-lg">
                <div className="text-center text-muted-foreground">
                  <MapPin className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p>{mapError}</p>
                  <p className="text-sm mt-2">
                    Verifica la configurazione del token Mapbox.
                  </p>
                </div>
              </div>
            ) : (
              <div
                ref={mapContainer}
                className="h-[500px] rounded-lg"
              />
            )}
          </CardContent>
        </Card>

        {/* Ticket List / Details */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">
              {selectedTicket ? "Dettaglio Ticket" : optimizedRoute ? "Ordine Visite" : "Lista Ticket"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {selectedTicket ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Badge variant="outline">#{selectedTicket.ticket_number}</Badge>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedTicket(null)}
                  >
                    ← Torna alla lista
                  </Button>
                </div>
                <div>
                  <h3 className="font-semibold">{selectedTicket.subject}</h3>
                  <p className="text-sm text-muted-foreground mt-1">
                    {selectedTicket.client_name}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Badge
                    style={{ backgroundColor: statusColors[selectedTicket.status] }}
                    className="text-white"
                  >
                    {selectedTicket.status}
                  </Badge>
                  <Badge variant="outline">
                    {priorityLabels[selectedTicket.priority] || selectedTicket.priority}
                  </Badge>
                </div>
                {selectedTicket.client_address && (
                  <div className="text-sm">
                    <p className="text-muted-foreground">Indirizzo:</p>
                    <p>{selectedTicket.client_address}</p>
                    {selectedTicket.geocoded && (
                      <Badge variant="secondary" className="mt-1 text-xs">
                        <MapPin className="h-3 w-3 mr-1" />
                        Geolocalizzato
                      </Badge>
                    )}
                  </div>
                )}
                <div className="flex gap-2">
                  <Button
                    className="flex-1"
                    onClick={() => navigate(`/ticket/${selectedTicket.id}`)}
                  >
                    Apri Ticket
                  </Button>
                  {selectedTicket.lat && selectedTicket.lon && (
                    <Button
                      variant="outline"
                      onClick={() => window.open(`https://www.google.com/maps/dir/?api=1&destination=${selectedTicket.lat},${selectedTicket.lon}`, '_blank')}
                    >
                      <Navigation className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <ScrollArea className="h-[400px]">
                {geocodedTickets.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                    <Ticket className="h-12 w-12 mb-3 opacity-50" />
                    <p>Nessun ticket trovato</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {(optimizedRoute 
                      ? optimizedRoute.order.map(id => geocodedTickets.find(t => t.id === id)).filter(Boolean) as MapTicket[]
                      : geocodedTickets
                    ).map((ticket, index) => (
                      <div
                        key={ticket.id}
                        className={cn(
                          "p-3 rounded-lg border cursor-pointer transition-colors",
                          "hover:bg-accent/50",
                          ticket.priority === "fermo_macchina" && "border-red-300 bg-red-50/50"
                        )}
                        onClick={() => setSelectedTicket(ticket)}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {optimizedRoute && (
                              <span className="flex items-center justify-center w-5 h-5 rounded-full bg-primary text-primary-foreground text-xs font-bold">
                                {index + 1}
                              </span>
                            )}
                            <Badge variant="outline" className="text-xs">
                              #{ticket.ticket_number}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-2">
                            {ticket.geocoded && (
                              <MapPin className="h-3 w-3 text-green-500" />
                            )}
                            <div
                              className="w-3 h-3 rounded-full"
                              style={{ backgroundColor: statusColors[ticket.status] }}
                            />
                          </div>
                        </div>
                        <p className="font-medium text-sm mt-1 truncate">
                          {ticket.subject}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {ticket.client_name}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Legend */}
      <Card>
        <CardContent className="py-4">
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <span className="font-medium text-muted-foreground">Legenda:</span>
            {Object.entries(statusColors).map(([status, color]) => (
              <div key={status} className="flex items-center gap-2">
                <div
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: color }}
                />
                <span className="capitalize">{status.replace("_", " ")}</span>
              </div>
            ))}
            <div className="flex items-center gap-2 ml-4">
              <div className="w-3 h-3 rounded-full border-2 border-red-500 bg-gray-400" />
              <span>Bordo rosso = Critico</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
