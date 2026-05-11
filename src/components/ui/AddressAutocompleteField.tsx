import { useState, useEffect, useRef } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MapPin, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAppSetting } from "@/hooks/useAppSettings";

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
}

interface AddressValue {
  address: string;
  postal_code: string;
  city: string;
  province: string;
}

interface AddressAutocompleteFieldProps {
  value: AddressValue;
  onChange: (values: Partial<AddressValue>) => void;
  label?: string;
  placeholder?: string;
  disabled?: boolean;
}

export const AddressAutocompleteField = ({
  value,
  onChange,
  label = "Indirizzo",
  placeholder = "Inizia a digitare l'indirizzo...",
  disabled = false,
}: AddressAutocompleteFieldProps) => {
  const mapboxToken = useAppSetting("mapbox_token");
  const [query, setQuery] = useState(value.address || "");
  const [suggestions, setSuggestions] = useState<MapboxFeature[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<NodeJS.Timeout>();

  // Sync query with external value changes
  useEffect(() => {
    if (value.address !== query && !isOpen) {
      setQuery(value.address || "");
    }
  }, [value.address]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Debounced search
  useEffect(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    if (query.length < 3) {
      setSuggestions([]);
      setIsOpen(false);
      return;
    }

    debounceRef.current = setTimeout(async () => {
      await fetchSuggestions(query);
    }, 300);

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [query]);

  const fetchSuggestions = async (text: string) => {
    if (!mapboxToken) {
      console.warn("Mapbox token not configured in app_settings");
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(
        `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(text)}.json?` +
        `country=IT&types=address&language=it&limit=5&access_token=${mapboxToken}`
      );
      const data = await response.json();
      setSuggestions(data.features || []);
      setIsOpen(data.features?.length > 0);
    } catch (error) {
      console.error("Mapbox geocoding error:", error);
      setSuggestions([]);
    } finally {
      setIsLoading(false);
    }
  };

  const parseFeature = (feature: MapboxFeature) => {
    // Extract address (street name + number)
    const addressParts = feature.place_name.split(",");
    const address = addressParts[0]?.trim() || feature.text;

    // Extract postcode, city, province from context
    let postalCode = "";
    let city = "";
    let province = "";

    if (feature.context) {
      for (const ctx of feature.context) {
        if (ctx.id.startsWith("postcode")) {
          postalCode = ctx.text;
        } else if (ctx.id.startsWith("place")) {
          city = ctx.text;
        } else if (ctx.id.startsWith("region")) {
          // Italian regions have short_code like "IT-MI"
          if (ctx.short_code) {
            province = ctx.short_code.replace("IT-", "").toUpperCase();
          }
        } else if (ctx.id.startsWith("locality")) {
          // Sometimes city is in locality
          if (!city) city = ctx.text;
        }
      }
    }

    // Try to extract province from place_name if not found
    if (!province && addressParts.length > 1) {
      const lastPart = addressParts[addressParts.length - 1]?.trim();
      const provinceMatch = lastPart?.match(/\(([A-Z]{2})\)/);
      if (provinceMatch) {
        province = provinceMatch[1];
      }
    }

    return { address, postal_code: postalCode, city, province };
  };

  const handleSelect = (feature: MapboxFeature) => {
    const parsed = parseFeature(feature);
    setQuery(parsed.address);
    onChange(parsed);
    setIsOpen(false);
    setSuggestions([]);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setQuery(newValue);
    onChange({ address: newValue });
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2" ref={containerRef}>
        <Label>{label}</Label>
        <div className="relative">
          <div className="relative">
            <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={handleInputChange}
              placeholder={placeholder}
              disabled={disabled}
              className="pl-9"
              onFocus={() => {
                if (suggestions.length > 0) setIsOpen(true);
              }}
            />
            {isLoading && (
              <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-muted-foreground" />
            )}
          </div>

          {isOpen && suggestions.length > 0 && (
            <div className="absolute z-50 w-full mt-1 bg-popover border rounded-md shadow-lg max-h-60 overflow-auto">
              {suggestions.map((feature) => (
                <button
                  key={feature.id}
                  type="button"
                  onClick={() => handleSelect(feature)}
                  className={cn(
                    "w-full px-3 py-2 text-left text-sm hover:bg-accent transition-colors",
                    "flex items-start gap-2"
                  )}
                >
                  <MapPin className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
                  <span className="line-clamp-2">{feature.place_name}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="space-y-2">
          <Label>CAP</Label>
          <Input
            value={value.postal_code || ""}
            onChange={(e) => onChange({ postal_code: e.target.value })}
            placeholder="20100"
            disabled={disabled}
          />
        </div>
        <div className="space-y-2">
          <Label>Città</Label>
          <Input
            value={value.city || ""}
            onChange={(e) => onChange({ city: e.target.value })}
            placeholder="Milano"
            disabled={disabled}
          />
        </div>
        <div className="space-y-2">
          <Label>Provincia</Label>
          <Input
            value={value.province || ""}
            onChange={(e) => onChange({ province: e.target.value.toUpperCase() })}
            placeholder="MI"
            maxLength={2}
            disabled={disabled}
          />
        </div>
      </div>
    </div>
  );
};
