import { useQuery } from '@tanstack/react-query';

const STOREFRONT_COMPANY_ID = 'aaf43813-6d3c-471f-abe2-eeb95dd743aa';

interface SitePage {
  slug: string;
  title: string;
  seo_title: string | null;
  seo_description: string | null;
  content: Record<string, any>;
  updated_at: string;
}

export function useSitePage(slug: string) {
  return useQuery({
    queryKey: ['site-page', slug],
    queryFn: async (): Promise<SitePage> => {
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ecommerce-catalog?page_slug=${encodeURIComponent(slug)}&company_id=${STOREFRONT_COMPANY_ID}`;
      const response = await fetch(url, {
        headers: {
          'apikey': import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        },
      });

      if (!response.ok) {
        throw new Error('Page not found');
      }

      const result = await response.json();
      return result.page;
    },
    enabled: !!slug,
    staleTime: 5 * 60 * 1000,
  });
}
