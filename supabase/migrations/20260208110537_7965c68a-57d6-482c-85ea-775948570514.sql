-- Create table to track search queries
CREATE TABLE public.search_queries (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  query text NOT NULL,
  normalized_query text NOT NULL,
  user_id uuid NULL,
  company_id uuid REFERENCES public.companies(id),
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Create index for fast aggregation queries
CREATE INDEX idx_search_queries_normalized ON public.search_queries(normalized_query);
CREATE INDEX idx_search_queries_created_at ON public.search_queries(created_at DESC);
CREATE INDEX idx_search_queries_company_id ON public.search_queries(company_id);

-- Enable RLS
ALTER TABLE public.search_queries ENABLE ROW LEVEL SECURITY;

-- Allow anyone to insert search queries
CREATE POLICY "Anyone can insert search queries"
ON public.search_queries
FOR INSERT
WITH CHECK (true);

-- Allow anyone to read search queries
CREATE POLICY "Anyone can read search queries"
ON public.search_queries
FOR SELECT
USING (true);

-- Create a function to get popular searches from the last 30 days
CREATE OR REPLACE FUNCTION public.get_popular_searches(p_company_id uuid DEFAULT NULL, result_limit integer DEFAULT 10)
RETURNS TABLE(query text, search_count bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    normalized_query as query,
    COUNT(*) as search_count
  FROM public.search_queries
  WHERE created_at > NOW() - INTERVAL '30 days'
    AND LENGTH(normalized_query) >= 2
    AND (p_company_id IS NULL OR company_id = p_company_id)
  GROUP BY normalized_query
  ORDER BY search_count DESC, normalized_query
  LIMIT result_limit;
$$;

-- Create ecommerce_coupons table for discount codes
CREATE TABLE public.ecommerce_coupons (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id uuid REFERENCES public.companies(id),
  code text NOT NULL,
  description text,
  discount_type text NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value numeric NOT NULL CHECK (discount_value > 0),
  min_order_amount numeric DEFAULT 0,
  max_uses integer,
  current_uses integer DEFAULT 0,
  valid_from timestamp with time zone NOT NULL DEFAULT now(),
  valid_until timestamp with time zone,
  is_active boolean DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id),
  UNIQUE(company_id, code)
);

-- Create indexes
CREATE INDEX idx_ecommerce_coupons_company_id ON public.ecommerce_coupons(company_id);
CREATE INDEX idx_ecommerce_coupons_code ON public.ecommerce_coupons(code);
CREATE INDEX idx_ecommerce_coupons_active ON public.ecommerce_coupons(is_active) WHERE is_active = true;

-- Enable RLS
ALTER TABLE public.ecommerce_coupons ENABLE ROW LEVEL SECURITY;

-- Policies for coupons
CREATE POLICY "Users can view active coupons"
ON public.ecommerce_coupons
FOR SELECT
USING (is_active = true AND (valid_until IS NULL OR valid_until > now()));

CREATE POLICY "Authenticated users can manage coupons"
ON public.ecommerce_coupons
FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

-- Trigger for updated_at
CREATE TRIGGER update_ecommerce_coupons_updated_at
BEFORE UPDATE ON public.ecommerce_coupons
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();