-- Table for video tutorials linked to machine models/problems
CREATE TABLE IF NOT EXISTS public.video_tutorials (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  video_url TEXT NOT NULL,
  thumbnail_url TEXT,
  duration_seconds INTEGER,
  machine_brand TEXT,
  machine_model TEXT,
  problem_keywords TEXT[] DEFAULT '{}',
  category TEXT DEFAULT 'troubleshooting',
  is_active BOOLEAN NOT NULL DEFAULT true,
  view_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.video_tutorials ENABLE ROW LEVEL SECURITY;

-- Allow public read access for active tutorials
CREATE POLICY "Anyone can view active tutorials"
  ON public.video_tutorials
  FOR SELECT
  USING (is_active = true);

-- Company admins can manage their tutorials
CREATE POLICY "Company admins can manage tutorials"
  ON public.video_tutorials
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.company_memberships cm
      WHERE cm.user_id = auth.uid()
      AND cm.company_id = video_tutorials.company_id
      AND cm.role IN ('admin', 'owner')
    )
  );

-- Index for video tutorials
CREATE INDEX IF NOT EXISTS idx_video_tutorials_brand_model ON public.video_tutorials(machine_brand, machine_model);
CREATE INDEX IF NOT EXISTS idx_video_tutorials_keywords ON public.video_tutorials USING GIN(problem_keywords);

-- Add trigger for updated_at
CREATE TRIGGER update_video_tutorials_updated_at
  BEFORE UPDATE ON public.video_tutorials
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();