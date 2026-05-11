import { useState, useCallback } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, X, Loader2 } from "lucide-react";
import { useDebouncedCallback } from "@/hooks/useDebouncedCallback";
import { useTrackSearch } from "@/hooks/useSearchAnalytics";

interface CatalogSearchBarProps {
  initialValue?: string;
  onSearch: (query: string) => void;
  isLoading?: boolean;
  placeholder?: string;
  companyId?: string;
}

export function CatalogSearchBar({
  initialValue = "",
  onSearch,
  isLoading = false,
  placeholder = "Cerca prodotti, codici, attributi...",
  companyId,
}: CatalogSearchBarProps) {
  const [value, setValue] = useState(initialValue);
  const trackSearch = useTrackSearch();

  // Debounce search to avoid too many requests
  const debouncedSearch = useDebouncedCallback((query: string) => {
    onSearch(query);
    // Track search if query is at least 2 characters
    if (query.trim().length >= 2) {
      trackSearch.mutate({ query, companyId });
    }
  }, 400);

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setValue(newValue);
    debouncedSearch(newValue);
  }, [debouncedSearch]);

  const handleClear = useCallback(() => {
    setValue("");
    onSearch("");
  }, [onSearch]);

  const handleSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    onSearch(value);
    // Track search on submit if query is at least 2 characters
    if (value.trim().length >= 2) {
      trackSearch.mutate({ query: value, companyId });
    }
  }, [value, onSearch, trackSearch, companyId]);

  return (
    <form onSubmit={handleSubmit} className="relative flex-1">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          type="search"
          value={value}
          onChange={handleChange}
          placeholder={placeholder}
          className="pl-10 pr-10"
        />
        {isLoading ? (
          <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-muted-foreground" />
        ) : value ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
            onClick={handleClear}
          >
            <X className="w-4 h-4" />
          </Button>
        ) : null}
      </div>
    </form>
  );
}
