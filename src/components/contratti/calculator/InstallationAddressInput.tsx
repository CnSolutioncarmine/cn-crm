import { useState, useEffect, useCallback, useRef } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { MapPin, CheckCircle2, AlertCircle, Navigation, Building2, Clock, Route } from "lucide-react";
import { useAppSettings } from "@/hooks/useAppSettings";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { calculateDistanceKm, formatDistance, getRouteInfo, formatDuration, RouteInfo } from "@/lib/geoUtils";

// Simple debounce hook
function useDebouncedCallback<T extends (...args: any[]) => void>(
  callback: T,
  delay: number
): T {
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  
  return useCallback(
    ((...args: Parameters<T>) => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      timeoutRef.current = setTimeout(() => {
        callback(...args);
      }, delay);
    }) as T,
    [callback, delay]
  );
}

interface MapboxFeature {
  id: string;
  place_name: string;
  center: [number, number]; // [lon, lat]
  context?: Array<{
    id: string;
    text: string;
    short_code?: string;
  }>;
  properties?: {
    address?: string;
  };
  address?: string;
  text?: string;
}

interface InstallationAddressInputProps {
  address: string;
  city: string;
  cap: string;
  province: string;
  lat: number | null;
  lon: number | null;
  calculatedDistanceKm: number | null;
  routeDurationMinutes: number | null;  // Travel time from Mapbox
  onAddressChange: (value: string) => void;
  onCityChange: (value: string) => void;
  onCapChange: (value: string) => void;
  onProvinceChange: (value: string) => void;
  onCoordinatesChange: (lat: number | null, lon: number | null) => void;
  onDistanceCalculated: (distanceKm: number) => void;
  onRouteCalculated: (routeInfo: RouteInfo) => void;  // New: callback with full route info
}

// Province code mapping
const PROVINCE_MAP: Record<string, string> = {
  "napoli": "NA", "roma": "RM", "milano": "MI", "torino": "TO", "palermo": "PA",
  "genova": "GE", "bologna": "BO", "firenze": "FI", "bari": "BA", "catania": "CT",
  "venezia": "VE", "verona": "VR", "messina": "ME", "padova": "PD", "trieste": "TS",
  "brescia": "BS", "parma": "PR", "taranto": "TA", "prato": "PO", "modena": "MO",
  "reggio calabria": "RC", "reggio emilia": "RE", "perugia": "PG", "ravenna": "RA",
  "livorno": "LI", "cagliari": "CA", "foggia": "FG", "rimini": "RN", "salerno": "SA",
  "ferrara": "FE", "sassari": "SS", "latina": "LT", "giugliano in campania": "NA",
  "monza": "MB", "siracusa": "SR", "pescara": "PE", "bergamo": "BG", "forlì": "FC",
  "trento": "TN", "vicenza": "VI", "terni": "TR", "bolzano": "BZ", "novara": "NO",
  "piacenza": "PC", "ancona": "AN", "andria": "BT", "arezzo": "AR", "udine": "UD",
  "cesena": "FC", "lecce": "LE", "pesaro": "PU", "barletta": "BT", "alessandria": "AL",
  "la spezia": "SP", "pisa": "PI", "catanzaro": "CZ", "brindisi": "BR", "caserta": "CE",
  "avellino": "AV", "benevento": "BN", "isernia": "IS", "campobasso": "CB", "potenza": "PZ",
  "matera": "MT", "cosenza": "CS", "crotone": "KR", "vibo valentia": "VV", "agrigento": "AG",
  "caltanissetta": "CL", "enna": "EN", "ragusa": "RG", "trapani": "TP", "nuoro": "NU",
  "oristano": "OR", "l'aquila": "AQ", "chieti": "CH", "teramo": "TE", "frosinone": "FR",
  "rieti": "RI", "viterbo": "VT", "grosseto": "GR", "lucca": "LU", "massa": "MS",
  "pistoia": "PT", "siena": "SI", "ascoli piceno": "AP", "fermo": "FM", "macerata": "MC",
  "urbino": "PU", "belluno": "BL", "rovigo": "RO", "treviso": "TV", "gorizia": "GO",
  "pordenone": "PN", "aosta": "AO", "imperia": "IM", "savona": "SV", "asti": "AT",
  "biella": "BI", "cuneo": "CN", "verbania": "VB", "vercelli": "VC", "como": "CO",
  "cremona": "CR", "lecco": "LC", "lodi": "LO", "mantova": "MN", "pavia": "PV",
  "sondrio": "SO", "varese": "VA"
};

export function InstallationAddressInput({
  address,
  city,
  cap,
  province,
  lat,
  lon,
  calculatedDistanceKm,
  routeDurationMinutes,
  onAddressChange,
  onCityChange,
  onCapChange,
  onProvinceChange,
  onCoordinatesChange,
  onDistanceCalculated,
  onRouteCalculated,
}: InstallationAddressInputProps) {
  const [suggestions, setSuggestions] = useState<MapboxFeature[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingRoute, setIsLoadingRoute] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [searchQuery, setSearchQuery] = useState(address);
  const containerRef = useRef<HTMLDivElement>(null);

  const { data: appSettings } = useAppSettings();
  const mapboxToken = appSettings?.find(s => s.key === "mapbox_token")?.value || "";
  const { currentCompany } = useCompanyContext();

  // Get company HQ coordinates
  const sedeCoords = {
    lat: currentCompany?.sede_logistica_lat ?? null,
    lon: currentCompany?.sede_logistica_lon ?? null,
    address: currentCompany?.sede_logistica_address ?? null,
  };

  // Search addresses with debounce
  const searchAddress = useCallback(
    async (query: string) => {
      if (!query || query.length < 3 || !mapboxToken) {
        setSuggestions([]);
        return;
      }

      setIsLoading(true);
      try {
        const response = await fetch(
          `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(
            query
          )}.json?access_token=${mapboxToken}&country=IT&language=it&types=address,poi&limit=5`
        );
        const data = await response.json();
        setSuggestions(data.features || []);
        setShowSuggestions(true);
      } catch (error) {
        console.error("Error searching address:", error);
        setSuggestions([]);
      } finally {
        setIsLoading(false);
      }
    },
    [mapboxToken]
  );

  // Debounced search
  const debouncedSearch = useDebouncedCallback((query: string) => {
    searchAddress(query);
  }, 300);

  const handleAddressInput = (value: string) => {
    setSearchQuery(value);
    onAddressChange(value);
    debouncedSearch(value);
  };

  // Extract province from Mapbox feature
  const extractProvince = (feature: MapboxFeature): string => {
    const context = feature.context || [];
    
    // Try to find region in context
    const region = context.find((c) => c.id.startsWith("region"));
    if (region?.text) {
      const normalized = region.text.toLowerCase();
      if (PROVINCE_MAP[normalized]) {
        return PROVINCE_MAP[normalized];
      }
    }
    
    // Try place context
    const place = context.find((c) => c.id.startsWith("place"));
    if (place?.text) {
      const normalized = place.text.toLowerCase();
      if (PROVINCE_MAP[normalized]) {
        return PROVINCE_MAP[normalized];
      }
    }
    
    return "";
  };

  // Parse address from Mapbox feature
  const parseMapboxFeature = (feature: MapboxFeature) => {
    const context = feature.context || [];
    
    // Extract street address
    let streetAddress = feature.text || "";
    if (feature.address) {
      streetAddress = `${streetAddress} ${feature.address}`;
    }
    
    // Extract city
    const placeContext = context.find((c) => c.id.startsWith("place"));
    const cityName = placeContext?.text || "";
    
    // Extract CAP
    const postcodeContext = context.find((c) => c.id.startsWith("postcode"));
    const capValue = postcodeContext?.text || "";
    
    // Extract province
    const provinceCode = extractProvince(feature);
    
    // Extract coordinates
    const [longitude, latitude] = feature.center;
    
    return {
      address: streetAddress,
      city: cityName,
      cap: capValue,
      province: provinceCode,
      lat: latitude,
      lon: longitude,
    };
  };

  // Handle suggestion selection
  const selectSuggestion = async (feature: MapboxFeature) => {
    const parsed = parseMapboxFeature(feature);
    
    setSearchQuery(parsed.address);
    onAddressChange(parsed.address);
    onCityChange(parsed.city);
    onCapChange(parsed.cap);
    onProvinceChange(parsed.province);
    onCoordinatesChange(parsed.lat, parsed.lon);
    
    // Calculate route using Mapbox Directions API
    if (sedeCoords.lat && sedeCoords.lon && parsed.lat && parsed.lon) {
      setIsLoadingRoute(true);
      
      // Try to get route info from Mapbox Directions API
      const routeInfo = await getRouteInfo(
        sedeCoords.lat,
        sedeCoords.lon,
        parsed.lat,
        parsed.lon,
        mapboxToken
      );
      
      if (routeInfo) {
        // Use Mapbox Directions for accurate road distance and travel time
        onRouteCalculated(routeInfo);
        onDistanceCalculated(Math.round(routeInfo.distanceKm * 10) / 10);
      } else {
        // Fallback to Haversine distance if Directions API fails
        const haversineDistance = calculateDistanceKm(
          sedeCoords.lat,
          sedeCoords.lon,
          parsed.lat,
          parsed.lon
        );
        onDistanceCalculated(Math.round(haversineDistance * 10) / 10);
      }
      
      setIsLoadingRoute(false);
    }
    
    setSuggestions([]);
    setShowSuggestions(false);
  };

  // Close suggestions on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Sync search query with address prop
  useEffect(() => {
    if (address !== searchQuery && !showSuggestions) {
      setSearchQuery(address);
    }
  }, [address]);

  const hasSedeConfigured = sedeCoords.lat !== null && sedeCoords.lon !== null;
  const hasMapboxToken = !!mapboxToken;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <MapPin className="h-5 w-5" />
          Indirizzo Installazione
        </CardTitle>
        <CardDescription>
          Inserisci l'indirizzo per calcolare automaticamente la distanza dalla sede
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Warnings */}
        {!hasMapboxToken && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Token Mapbox non configurato. Vai in Impostazioni → App per configurarlo.
            </AlertDescription>
          </Alert>
        )}
        
        {hasMapboxToken && !hasSedeConfigured && (
          <Alert className="border-orange-200 bg-orange-50 dark:bg-orange-950/20">
            <AlertCircle className="h-4 w-4 text-orange-600" />
            <AlertDescription className="text-orange-700 dark:text-orange-400">
              Sede logistica non configurata. Vai in Aziende → Modifica per impostare le coordinate sede.
              La distanza verrà calcolata manualmente.
            </AlertDescription>
          </Alert>
        )}

        {/* Address Input with Autocomplete */}
        <div className="relative" ref={containerRef}>
          <Label htmlFor="address">Indirizzo</Label>
          <div className="relative">
            <Input
              id="address"
              placeholder="Inizia a digitare l'indirizzo..."
              value={searchQuery}
              onChange={(e) => handleAddressInput(e.target.value)}
              onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
              disabled={!hasMapboxToken}
              className="pr-10"
            />
            {isLoading && (
              <div className="absolute right-3 top-1/2 -translate-y-1/2">
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              </div>
            )}
          </div>

          {/* Suggestions Dropdown */}
          {showSuggestions && suggestions.length > 0 && (
            <div className="absolute z-50 w-full mt-1 bg-popover border rounded-md shadow-lg max-h-60 overflow-auto">
              {suggestions.map((feature) => (
                <button
                  key={feature.id}
                  className="w-full px-3 py-2 text-left hover:bg-accent flex items-start gap-2 text-sm"
                  onClick={() => selectSuggestion(feature)}
                >
                  <MapPin className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
                  <span>{feature.place_name}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* City, CAP, Province fields */}
        <div className="grid grid-cols-3 gap-3">
          <div>
            <Label htmlFor="city">Città</Label>
            <Input
              id="city"
              placeholder="Città"
              value={city}
              onChange={(e) => onCityChange(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="cap">CAP</Label>
            <Input
              id="cap"
              placeholder="00000"
              value={cap}
              onChange={(e) => onCapChange(e.target.value)}
              maxLength={5}
            />
          </div>
          <div>
            <Label htmlFor="province">Prov.</Label>
            <Input
              id="province"
              placeholder="XX"
              value={province}
              onChange={(e) => onProvinceChange(e.target.value.toUpperCase())}
              maxLength={2}
            />
          </div>
        </div>

        {/* Distance and Travel Time Result */}
        {calculatedDistanceKm !== null && hasSedeConfigured && (
          <div className="flex items-center justify-between p-3 bg-green-50 dark:bg-green-950/20 rounded-lg border border-green-200 dark:border-green-800">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-600" />
              <div>
                <p className="font-medium text-green-700 dark:text-green-400 flex items-center gap-2">
                  <Route className="h-4 w-4" />
                  Percorso calcolato: {formatDistance(calculatedDistanceKm)}
                  {routeDurationMinutes != null && (
                    <span className="flex items-center gap-1 text-sm">
                      <Clock className="h-3 w-3" />
                      {formatDuration(routeDurationMinutes)}
                    </span>
                  )}
                </p>
                <p className="text-xs text-green-600 dark:text-green-500">
                  <Navigation className="h-3 w-3 inline mr-1" />
                  {sedeCoords.address || "Sede aziendale"} → {city || address}
                  {routeDurationMinutes != null && (
                    <span className="ml-2">(tempo basato su limiti di velocità reali)</span>
                  )}
                </p>
              </div>
            </div>
            <div className="text-right">
              <Badge variant="secondary" className="text-lg px-3">
                {calculatedDistanceKm.toFixed(1)} km
              </Badge>
              {routeDurationMinutes != null && (
                <Badge variant="outline" className="ml-2 text-sm">
                  <Clock className="h-3 w-3 mr-1" />
                  {formatDuration(routeDurationMinutes)}
                </Badge>
              )}
            </div>
          </div>
        )}

        {/* Loading route indicator */}
        {isLoadingRoute && (
          <div className="flex items-center gap-2 p-3 bg-blue-50 dark:bg-blue-950/20 rounded-lg border border-blue-200">
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
            <span className="text-sm text-blue-700 dark:text-blue-400">
              Calcolo percorso in corso...
            </span>
          </div>
        )}

        {/* Manual distance indicator */}
        {calculatedDistanceKm === null && (
          <p className="text-sm text-muted-foreground">
            💡 Seleziona un indirizzo dai suggerimenti per calcolare automaticamente la distanza
          </p>
        )}

        {/* HQ Info */}
        {hasSedeConfigured && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Building2 className="h-3 w-3" />
            <span>
              Sede: {sedeCoords.address || `${sedeCoords.lat?.toFixed(4)}, ${sedeCoords.lon?.toFixed(4)}`}
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
