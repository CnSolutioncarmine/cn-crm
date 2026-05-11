import { useQuery } from "@tanstack/react-query";
import type { CatalogProduct } from "./useEcommerceCatalog";

const API_BASE = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ecommerce-catalog`;
const STOREFRONT_COMPANY_ID = 'aaf43813-6d3c-471f-abe2-eeb95dd743aa';

export interface PriceTier {
  min_quantity: number;
  unit_price: number;
  discount_percent: number;
  savings_percent: number;
}

export interface ProductDetailResponse {
  product: CatalogProduct;
  price_tiers: PriceTier[];
}

export function useProductDetail(productId: string | undefined, clientId?: string | null) {
  return useQuery<ProductDetailResponse>({
    queryKey: ["product-detail", productId, clientId],
    queryFn: async () => {
      const params = new URLSearchParams({
        company_id: STOREFRONT_COMPANY_ID,
        product_id: productId!,
      });
      if (clientId) params.set('client_id', clientId);

      const response = await fetch(`${API_BASE}?${params.toString()}`);
      if (!response.ok) throw new Error("Errore nel caricamento del prodotto");
      return response.json();
    },
    enabled: !!productId,
    staleTime: 1000 * 60 * 5,
  });
}
