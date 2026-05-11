import { useQuery } from "@tanstack/react-query";
import { useState, useCallback, useMemo } from "react";

const API_BASE = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ecommerce-catalog`;

// Company ID for the storefront - in production this would come from config or subdomain
const STOREFRONT_COMPANY_ID = 'aaf43813-6d3c-471f-abe2-eeb95dd743aa';

export interface ProductFilter {
  value: string;
  count: number;
}

export interface CategoryGroup {
  value: string;
  count: number;
  subgroups: { value: string; count: number }[];
}

export interface CategoryFilter {
  id: string;
  label: string;
  count: number;
  groups: CategoryGroup[];
}

export interface CatalogFilters {
  categories?: CategoryFilter[];
  colore?: ProductFilter[];
  formato?: ProductFilter[];
  grammatura?: ProductFilter[];
  materiale?: ProductFilter[];
  punta?: ProductFilter[];
  capacita?: ProductFilter[];
  fogli?: ProductFilter[];
  dimensione?: ProductFilter[];
  brand?: ProductFilter[];
  [key: string]: ProductFilter[] | CategoryFilter[] | undefined;
}

export interface CatalogProduct {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  brand: string | null;
  image_url: string | null;
  // Pricing
  price_ex_vat: number | null;
  vat_rate: number | null;
  vat_amount: number | null;
  recommended_sale_price: number | null; // Price with VAT (backwards compatible)
  stock_quantity: number;
  weight_kg: number | null;
  product_category: string | null;
  is_new: boolean;
  marked_new_at: string | null;
  // Status fields
  product_status: string | null;
  next_arrival_date: string | null;
  // Promo fields
  is_promo: boolean;
  promo_end_date: string | null;
  discount_percent: number;
  regular_price_ex_vat: number | null;
  technical_specs: {
    attributes?: Record<string, string>;
    filters?: Record<string, string>;
    group_name?: string;
    subgroup_name?: string;
    min_qty?: number;
    qty_per_unit?: number;
    selling_unit?: string;
    multiple_qty?: number;
  } | null;
  requires_contract: boolean;
}

export interface CatalogResponse {
  products: CatalogProduct[];
  total: number;
  filters: CatalogFilters;
  pagination: {
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface CatalogParams {
  category?: string;
  group?: string;
  subgroup?: string;
  search?: string;
  page?: number;
  limit?: number;
  brand?: string;
  [key: string]: string | number | undefined;
}

export interface CatalogHookOptions {
  clientId?: string | null;
}

export function useEcommerceCatalog(
  initialParams: CatalogParams = {},
  options: CatalogHookOptions = {}
) {
  const [params, setParams] = useState<CatalogParams>({
    page: 1,
    limit: 24,
    ...initialParams,
  });

  const { clientId } = options;

  // Build query string from params
  const queryString = useMemo(() => {
    const searchParams = new URLSearchParams();
    // Always include company_id
    searchParams.set('company_id', STOREFRONT_COMPANY_ID);
    
    // Include client_id for personalized pricing if available
    if (clientId) {
      searchParams.set('client_id', clientId);
    }
    
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        searchParams.set(key, String(value));
      }
    });
    return searchParams.toString();
  }, [params, clientId]);

  const { data, isLoading, error, refetch } = useQuery<CatalogResponse>({
    queryKey: ["ecommerce-catalog", queryString],
    queryFn: async () => {
      const response = await fetch(`${API_BASE}?${queryString}`);
      if (!response.ok) {
        throw new Error("Errore nel caricamento del catalogo");
      }
      return response.json();
    },
    staleTime: 1000 * 60 * 5, // 5 minuti
  });

  // Update a single filter
  const setFilter = useCallback((key: string, value: string | undefined) => {
    setParams(prev => ({
      ...prev,
      [key]: value,
      page: 1, // Reset to page 1 when filter changes
    }));
  }, []);

  // Toggle a filter value (for multi-select)
  const toggleFilter = useCallback((key: string, value: string) => {
    setParams(prev => {
      const currentValue = prev[key] as string | undefined;
      const currentValues = currentValue ? currentValue.split(",") : [];
      
      const newValues = currentValues.includes(value)
        ? currentValues.filter(v => v !== value)
        : [...currentValues, value];
      
      return {
        ...prev,
        [key]: newValues.length > 0 ? newValues.join(",") : undefined,
        page: 1,
      };
    });
  }, []);

  // Set search query
  const setSearch = useCallback((search: string) => {
    setParams(prev => ({
      ...prev,
      search: search || undefined,
      page: 1,
    }));
  }, []);

  // Set category
  const setCategory = useCallback((category: string | undefined) => {
    setParams(prev => ({
      ...prev,
      category,
      group: undefined,
      subgroup: undefined,
      page: 1,
    }));
  }, []);

  // Set group (within category)
  const setGroup = useCallback((group: string | undefined) => {
    setParams(prev => ({
      ...prev,
      group,
      subgroup: undefined,
      page: 1,
    }));
  }, []);

  // Set subgroup (within group)
  const setSubgroup = useCallback((subgroup: string | undefined) => {
    setParams(prev => ({
      ...prev,
      subgroup,
      page: 1,
    }));
  }, []);

  // Set page
  const setPage = useCallback((page: number) => {
    setParams(prev => ({ ...prev, page }));
  }, []);

  // Clear all filters
  const clearFilters = useCallback(() => {
    setParams(prev => ({
      page: 1,
      limit: prev.limit,
      category: prev.category,
    }));
  }, []);

  // Check if a filter is active
  const isFilterActive = useCallback((key: string, value: string): boolean => {
    const currentValue = params[key] as string | undefined;
    if (!currentValue) return false;
    return currentValue.split(",").includes(value);
  }, [params]);

  // Get active filter count
  const activeFilterCount = useMemo(() => {
    let count = 0;
    const filterKeys = ["colore", "formato", "grammatura", "materiale", "punta", "capacita", "fogli", "dimensione", "brand"];
    filterKeys.forEach(key => {
      if (params[key]) {
        count += (params[key] as string).split(",").length;
      }
    });
    if (params.search) count++;
    return count;
  }, [params]);

  return {
    products: data?.products || [],
    total: data?.total || 0,
    filters: data?.filters || {},
    pagination: data?.pagination || { page: 1, limit: 24, totalPages: 0 },
    isLoading,
    error,
    params,
    setFilter,
    toggleFilter,
    setSearch,
    setCategory,
    setGroup,
    setSubgroup,
    setPage,
    clearFilters,
    isFilterActive,
    activeFilterCount,
    refetch,
  };
}
