import { useState, useEffect, useRef, useCallback } from "react";
import { Input } from "@/components/ui/input";
import { useZoneCities, useZoneCaps } from "@/hooks/useZoneCities";
import { MapPin, Loader2, Check } from "lucide-react";
import { useShippingZones } from "@/hooks/useShippingZones";
import { useAppSetting } from "@/hooks/useAppSettings";
import { Badge } from "@/components/ui/badge";

interface AddressAutocompleteProps {
  indirizzo: string;
  citta: string;
  cap: string;
  provincia: string;
  onAddressChange: (indirizzo: string) => void;
  onCittaChange: (citta: string) => void;
  onCapChange: (cap: string) => void;
  onProvinciaChange: (provincia: string) => void;
  onZoneFound?: (zoneId: number | null, giorno: string | null) => void;
}

interface MapboxFeature {
  id: string;
  place_name: string;
  text: string;
  context?: Array<{
    id: string;
    text: string;
    short_code?: string;
  }>;
  center: [number, number];
  address?: string;
}

// Italian province abbreviations mapping
const PROVINCE_MAP: Record<string, string> = {
  "agrigento": "AG", "alessandria": "AL", "ancona": "AN", "aosta": "AO", "arezzo": "AR",
  "ascoli piceno": "AP", "asti": "AT", "avellino": "AV", "bari": "BA", "barletta-andria-trani": "BT",
  "belluno": "BL", "benevento": "BN", "bergamo": "BG", "biella": "BI", "bologna": "BO",
  "bolzano": "BZ", "brescia": "BS", "brindisi": "BR", "cagliari": "CA", "caltanissetta": "CL",
  "campobasso": "CB", "caserta": "CE", "catania": "CT", "catanzaro": "CZ", "chieti": "CH",
  "como": "CO", "cosenza": "CS", "cremona": "CR", "crotone": "KR", "cuneo": "CN",
  "enna": "EN", "fermo": "FM", "ferrara": "FE", "firenze": "FI", "foggia": "FG",
  "forlì-cesena": "FC", "frosinone": "FR", "genova": "GE", "gorizia": "GO", "grosseto": "GR",
  "imperia": "IM", "isernia": "IS", "la spezia": "SP", "l'aquila": "AQ", "latina": "LT",
  "lecce": "LE", "lecco": "LC", "livorno": "LI", "lodi": "LO", "lucca": "LU",
  "macerata": "MC", "mantova": "MN", "massa-carrara": "MS", "matera": "MT", "messina": "ME",
  "milano": "MI", "modena": "MO", "monza e brianza": "MB", "napoli": "NA", "novara": "NO",
  "nuoro": "NU", "oristano": "OR", "padova": "PD", "palermo": "PA", "parma": "PR",
  "pavia": "PV", "perugia": "PG", "pesaro e urbino": "PU", "pescara": "PE", "piacenza": "PC",
  "pisa": "PI", "pistoia": "PT", "pordenone": "PN", "potenza": "PZ", "prato": "PO",
  "ragusa": "RG", "ravenna": "RA", "reggio calabria": "RC", "reggio emilia": "RE", "rieti": "RI",
  "rimini": "RN", "roma": "RM", "rovigo": "RO", "salerno": "SA", "sassari": "SS",
  "savona": "SV", "siena": "SI", "siracusa": "SR", "sondrio": "SO", "sud sardegna": "SU",
  "taranto": "TA", "teramo": "TE", "terni": "TR", "torino": "TO", "trapani": "TP",
  "trento": "TN", "treviso": "TV", "trieste": "TS", "udine": "UD", "varese": "VA",
  "venezia": "VE", "verbano-cusio-ossola": "VB", "vercelli": "VC", "verona": "VR", "vibo valentia": "VV",
  "vicenza": "VI", "viterbo": "VT",
};

export function AddressAutocomplete({
  indirizzo,
  citta,
  cap,
  provincia,
  onAddressChange,
  onCittaChange,
  onCapChange,
  onProvinciaChange,
  onZoneFound,
}: AddressAutocompleteProps) {
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestions, setSuggestions] = useState<MapboxFeature[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [zoneInfo, setZoneInfo] = useState<{ nome: string; colore: string; giorno: string } | null>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  
  const { data: cities } = useZoneCities();
  const { data: caps } = useZoneCaps();
  const { data: zones } = useShippingZones();

  // Get Mapbox token from database settings
  const mapboxToken = useAppSetting("mapbox_token");

  // Debounced Mapbox geocoding search
  const searchAddress = useCallback(async (query: string) => {
    if (!mapboxToken || query.length < 3) {
      setSuggestions([]);
      return;
    }

    setIsLoading(true);
    try {
      const encodedQuery = encodeURIComponent(query);
      const response = await fetch(
        `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodedQuery}.json?access_token=${mapboxToken}&country=IT&types=address,place&limit=6&language=it`
      );
      const data = await response.json();
      
      if (data.features) {
        setSuggestions(data.features);
        setShowSuggestions(data.features.length > 0);
      }
    } catch (error) {
      console.error("Mapbox geocoding error:", error);
      setSuggestions([]);
    } finally {
      setIsLoading(false);
    }
  }, [mapboxToken]);

  // Handle address input change with debounce
  const handleAddressInput = (value: string) => {
    setSearchQuery(value);
    onAddressChange(value);
    
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    
    debounceRef.current = setTimeout(() => {
      searchAddress(value);
    }, 300);
  };

  // Extract province abbreviation from various formats
  const extractProvince = (feature: MapboxFeature): string => {
    if (!feature.context) return "";
    
    // Look for region or place context
    for (const ctx of feature.context) {
      if (ctx.id.startsWith("region") || ctx.id.startsWith("district")) {
        const regionText = ctx.text.toLowerCase();
        // Check direct province match
        if (PROVINCE_MAP[regionText]) {
          return PROVINCE_MAP[regionText];
        }
        // Check if short_code contains province info (e.g., "IT-NA")
        if (ctx.short_code) {
          const code = ctx.short_code.toUpperCase();
          if (code.startsWith("IT-")) {
            return code.slice(3);
          }
        }
      }
    }
    
    // Try to extract from place name pattern (e.g., "Napoli" -> "NA")
    for (const ctx of feature.context) {
      if (ctx.id.startsWith("place")) {
        const cityLower = ctx.text.toLowerCase();
        // Common city to province mappings
        const cityToProvince: Record<string, string> = {
          "napoli": "NA", "roma": "RM", "milano": "MI", "torino": "TO",
          "caserta": "CE", "salerno": "SA", "avellino": "AV", "benevento": "BN",
        };
        if (cityToProvince[cityLower]) {
          return cityToProvince[cityLower];
        }
      }
    }
    
    return "";
  };

  // Parse Mapbox feature to extract address components
  const parseMapboxFeature = (feature: MapboxFeature) => {
    let streetAddress = feature.text;
    let cityName = "";
    let postalCode = "";
    let provinceName = "";

    // Add house number if present
    if (feature.address) {
      streetAddress = `${feature.text}, ${feature.address}`;
    }

    // Parse context for city, postcode, province
    if (feature.context) {
      for (const ctx of feature.context) {
        if (ctx.id.startsWith("postcode")) {
          postalCode = ctx.text;
        } else if (ctx.id.startsWith("place")) {
          cityName = ctx.text;
        } else if (ctx.id.startsWith("locality")) {
          // Use locality if no place found
          if (!cityName) cityName = ctx.text;
        } else if (ctx.id.startsWith("district")) {
          // District can sometimes contain province info
          if (!provinceName) {
            provinceName = extractProvince(feature);
          }
        }
      }
    }
    
    // If this is a place type (city), use the text as city
    if (feature.id.startsWith("place.") && !cityName) {
      cityName = feature.text;
      streetAddress = ""; // Will be filled by user
    }

    // Extract province if not found yet
    if (!provinceName) {
      provinceName = extractProvince(feature);
    }

    // Try to extract CAP from place_name if not in context (format: "Via X, 12345 City")
    if (!postalCode && feature.place_name) {
      const capMatch = feature.place_name.match(/\b(\d{5})\b/);
      if (capMatch) {
        postalCode = capMatch[1];
      }
    }

    // Try to extract city from place_name if not found
    if (!cityName && feature.place_name) {
      // Pattern: "Via Roma, 12345 Napoli, ..."
      const parts = feature.place_name.split(",");
      if (parts.length >= 2) {
        const secondPart = parts[1].trim();
        // Remove CAP if present
        const cityFromPart = secondPart.replace(/^\d{5}\s*/, "").trim();
        if (cityFromPart && !cityFromPart.match(/^\d+$/)) {
          cityName = cityFromPart;
        }
      }
    }

    console.log("Parsed address:", { streetAddress, cityName, postalCode, provinceName, feature });

    return { streetAddress, cityName, postalCode, provinceName };
  };

  // Find zone based on city or CAP
  const findZoneForCityOrCap = useCallback((cityName: string, capValue?: string) => {
    if (!zones) return;
    
    // First try by CAP
    if (capValue && caps) {
      const capMatch = caps.find(c => c.cap === capValue);
      if (capMatch?.zona_id) {
        const zone = zones.find(z => z.id === capMatch.zona_id);
        if (zone) {
          setZoneInfo({ nome: zone.nome, colore: zone.colore, giorno: zone.giorno });
          onZoneFound?.(capMatch.zona_id, zone.giorno);
          return;
        }
      }
    }
    
    // Then try by city (case-insensitive and partial match)
    if (cities && cityName) {
      const cityLower = cityName.toLowerCase().trim();
      const cityMatch = cities.find(c => 
        c.citta.toLowerCase() === cityLower ||
        c.citta.toLowerCase().includes(cityLower) ||
        cityLower.includes(c.citta.toLowerCase())
      );
      
      if (cityMatch?.zona_id) {
        const zone = zones.find(z => z.id === cityMatch.zona_id);
        if (zone) {
          setZoneInfo({ nome: zone.nome, colore: zone.colore, giorno: zone.giorno });
          onZoneFound?.(cityMatch.zona_id, zone.giorno);
          return;
        }
      }
    }
    
    // No zone found
    setZoneInfo(null);
    onZoneFound?.(null, null);
  }, [cities, caps, zones, onZoneFound]);

  // Handle suggestion selection
  const selectSuggestion = (feature: MapboxFeature) => {
    const { streetAddress, cityName, postalCode, provinceName } = parseMapboxFeature(feature);
    
    // Always update address
    onAddressChange(streetAddress || feature.place_name.split(",")[0] || "");
    setSearchQuery(streetAddress || feature.place_name.split(",")[0] || "");
    
    // Always update city, cap, province - even if empty to clear previous values
    onCittaChange(cityName);
    onCapChange(postalCode);
    onProvinciaChange(provinceName);
    
    // Find zone for this city/CAP
    if (cityName || postalCode) {
      findZoneForCityOrCap(cityName, postalCode);
    }
    
    setShowSuggestions(false);
    setSuggestions([]);
  };

  // Re-check zone when city or CAP changes manually
  useEffect(() => {
    if (citta || cap) {
      findZoneForCityOrCap(citta, cap);
    }
  }, [citta, cap, findZoneForCityOrCap]);

  // Sync searchQuery with indirizzo on mount/change
  useEffect(() => {
    if (indirizzo && !searchQuery) {
      setSearchQuery(indirizzo);
    }
  }, [indirizzo]);

  // Close suggestions on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (suggestionsRef.current && !suggestionsRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Cleanup debounce on unmount
  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, []);

  return (
    <div className="space-y-3">
      {/* Indirizzo con autocomplete Mapbox */}
      <div ref={suggestionsRef}>
        <label className="text-sm font-medium">Indirizzo *</label>
        <div className="relative">
          <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={searchQuery || indirizzo}
            onChange={(e) => handleAddressInput(e.target.value)}
            onFocus={() => {
              if (suggestions.length > 0) setShowSuggestions(true);
            }}
            placeholder="Inizia a digitare l'indirizzo..."
            className="pl-10 pr-10"
            required
          />
          {isLoading && (
            <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-muted-foreground" />
          )}
          
          {/* Suggestions dropdown */}
          {showSuggestions && suggestions.length > 0 && (
            <div className="absolute z-50 w-full mt-1 bg-popover border rounded-md shadow-lg max-h-72 overflow-y-auto">
              {suggestions.map((feature) => (
                <button
                  key={feature.id}
                  type="button"
                  className="w-full px-3 py-2.5 text-left hover:bg-accent text-sm flex items-start gap-2 border-b last:border-b-0"
                  onClick={() => selectSuggestion(feature)}
                >
                  <MapPin className="h-4 w-4 mt-0.5 text-primary shrink-0" />
                  <span className="line-clamp-2">{feature.place_name}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        {!mapboxToken && (
          <p className="text-xs text-muted-foreground mt-1">
            Configura il token Mapbox nelle impostazioni per abilitare l'autocomplete indirizzi
          </p>
        )}
      </div>

      <div className="grid grid-cols-4 gap-3">
        {/* Città */}
        <div className="col-span-2">
          <label className="text-sm font-medium">Città *</label>
          <Input
            value={citta}
            onChange={(e) => {
              onCittaChange(e.target.value);
            }}
            placeholder="Napoli"
            required
          />
        </div>

        {/* CAP */}
        <div>
          <label className="text-sm font-medium">CAP</label>
          <Input
            value={cap}
            onChange={(e) => onCapChange(e.target.value)}
            placeholder="80100"
            maxLength={5}
          />
        </div>

        {/* Provincia */}
        <div>
          <label className="text-sm font-medium">Prov.</label>
          <Input
            value={provincia}
            onChange={(e) => onProvinciaChange(e.target.value.toUpperCase())}
            placeholder="NA"
            maxLength={2}
          />
        </div>
      </div>

      {/* Zona trovata automaticamente */}
      {zoneInfo && (
        <div className="flex items-center gap-2 p-2 rounded-lg bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800">
          <Check className="h-4 w-4 text-green-600" />
          <div
            className="w-3 h-3 rounded-full"
            style={{ backgroundColor: zoneInfo.colore }}
          />
          <span className="text-sm font-medium text-green-700 dark:text-green-400">
            Zona: {zoneInfo.nome}
          </span>
          <Badge variant="secondary" className="ml-auto text-xs">
            {zoneInfo.giorno.charAt(0).toUpperCase() + zoneInfo.giorno.slice(1)}
          </Badge>
        </div>
      )}
    </div>
  );
}
