-- Create km price tiers table
CREATE TABLE public.km_price_tiers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  price_list_id UUID NOT NULL REFERENCES public.service_price_lists(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id),
  from_km INTEGER NOT NULL DEFAULT 0,
  to_km INTEGER, -- NULL means unlimited
  price_per_km NUMERIC(10,4) NOT NULL DEFAULT 0,
  fixed_price NUMERIC(10,2), -- Optional fixed price for this tier
  description TEXT,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.km_price_tiers ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view km tiers for their company" 
ON public.km_price_tiers 
FOR SELECT 
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships 
    WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can manage km tiers for their company" 
ON public.km_price_tiers 
FOR ALL 
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships 
    WHERE user_id = auth.uid()
  )
);

-- Create index for faster lookups
CREATE INDEX idx_km_price_tiers_price_list ON public.km_price_tiers(price_list_id);

-- Add use_km_tiers flag to service_price_lists
ALTER TABLE public.service_price_lists 
ADD COLUMN use_km_tiers BOOLEAN NOT NULL DEFAULT false;