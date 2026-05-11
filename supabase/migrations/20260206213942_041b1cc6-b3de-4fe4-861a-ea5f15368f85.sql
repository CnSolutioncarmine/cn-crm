-- Create AI context cache table for performance optimization
CREATE TABLE public.ai_context_cache (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  cache_key TEXT NOT NULL,
  cache_type TEXT NOT NULL CHECK (cache_type IN ('price_list', 'policies', 'gifts', 'clauses', 'packages')),
  cache_data JSONB NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  UNIQUE(company_id, cache_key)
);

-- Enable RLS
ALTER TABLE public.ai_context_cache ENABLE ROW LEVEL SECURITY;

-- Allow service role full access (used by edge functions)
CREATE POLICY "Service role can manage cache"
ON public.ai_context_cache
FOR ALL
USING (true)
WITH CHECK (true);

-- Create index for fast lookups
CREATE INDEX idx_ai_context_cache_lookup ON public.ai_context_cache(company_id, cache_key, expires_at);
CREATE INDEX idx_ai_context_cache_expires ON public.ai_context_cache(expires_at);

-- Function to clean expired cache entries (run periodically)
CREATE OR REPLACE FUNCTION public.cleanup_ai_context_cache()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  DELETE FROM public.ai_context_cache
  WHERE expires_at < now();
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$;

-- Add comment
COMMENT ON TABLE public.ai_context_cache IS 'Caches static AI context data (price lists, policies, gifts) to reduce query load';