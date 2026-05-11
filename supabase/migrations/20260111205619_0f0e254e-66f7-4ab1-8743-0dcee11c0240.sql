
-- Create pipelines table for customizable sales pipelines
CREATE TABLE public.pipelines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  is_default BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Create pipeline_stages table for custom stages
CREATE TABLE public.pipeline_stages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pipeline_id UUID REFERENCES public.pipelines(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  color TEXT DEFAULT '#6B7280',
  position INTEGER NOT NULL DEFAULT 0,
  is_won_stage BOOLEAN DEFAULT false,
  is_lost_stage BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create sales_opportunities table
CREATE TABLE public.sales_opportunities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  pipeline_id UUID REFERENCES public.pipelines(id) ON DELETE CASCADE NOT NULL,
  stage_id UUID REFERENCES public.pipeline_stages(id) ON DELETE SET NULL,
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  
  title TEXT NOT NULL,
  description TEXT,
  estimated_value NUMERIC(12,2) DEFAULT 0,
  probability INTEGER DEFAULT 50 CHECK (probability >= 0 AND probability <= 100),
  
  expected_close_date DATE,
  actual_close_date DATE,
  stage_changed_at TIMESTAMPTZ DEFAULT now(),
  
  quote_id UUID REFERENCES public.sales_quotes(id) ON DELETE SET NULL,
  contract_id UUID REFERENCES public.contracts(id) ON DELETE SET NULL,
  assigned_to UUID,
  
  source TEXT,
  lost_reason TEXT,
  notes TEXT,
  position INTEGER DEFAULT 0,
  
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Create opportunity_activities table
CREATE TABLE public.opportunity_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  opportunity_id UUID REFERENCES public.sales_opportunities(id) ON DELETE CASCADE NOT NULL,
  activity_type TEXT NOT NULL CHECK (activity_type IN ('chiamata', 'email', 'meeting', 'demo', 'nota', 'task')),
  title TEXT NOT NULL,
  description TEXT,
  scheduled_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  is_completed BOOLEAN DEFAULT false,
  created_by UUID,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE public.pipelines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pipeline_stages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opportunity_activities ENABLE ROW LEVEL SECURITY;

-- RLS policies for pipelines
CREATE POLICY "Users can view pipelines of their companies"
ON public.pipelines FOR SELECT
USING (company_id IN (SELECT public.get_user_companies(auth.uid())));

CREATE POLICY "Admins can manage pipelines"
ON public.pipelines FOR ALL
USING (public.is_admin(auth.uid()) AND company_id IN (SELECT public.get_user_companies(auth.uid())));

-- RLS policies for pipeline_stages
CREATE POLICY "Users can view stages of accessible pipelines"
ON public.pipeline_stages FOR SELECT
USING (pipeline_id IN (
  SELECT id FROM public.pipelines WHERE company_id IN (SELECT public.get_user_companies(auth.uid()))
));

CREATE POLICY "Admins can manage stages"
ON public.pipeline_stages FOR ALL
USING (
  public.is_admin(auth.uid()) AND 
  pipeline_id IN (SELECT id FROM public.pipelines WHERE company_id IN (SELECT public.get_user_companies(auth.uid())))
);

-- RLS policies for sales_opportunities
CREATE POLICY "Users can view opportunities of their companies"
ON public.sales_opportunities FOR SELECT
USING (company_id IN (SELECT public.get_user_companies(auth.uid())));

CREATE POLICY "Users can insert opportunities"
ON public.sales_opportunities FOR INSERT
WITH CHECK (company_id IN (SELECT public.get_user_companies(auth.uid())));

CREATE POLICY "Users can update opportunities"
ON public.sales_opportunities FOR UPDATE
USING (company_id IN (SELECT public.get_user_companies(auth.uid())));

CREATE POLICY "Users can delete opportunities"
ON public.sales_opportunities FOR DELETE
USING (company_id IN (SELECT public.get_user_companies(auth.uid())));

-- RLS policies for opportunity_activities
CREATE POLICY "Users can view activities of accessible opportunities"
ON public.opportunity_activities FOR SELECT
USING (opportunity_id IN (
  SELECT id FROM public.sales_opportunities WHERE company_id IN (SELECT public.get_user_companies(auth.uid()))
));

CREATE POLICY "Users can manage activities"
ON public.opportunity_activities FOR ALL
USING (opportunity_id IN (
  SELECT id FROM public.sales_opportunities WHERE company_id IN (SELECT public.get_user_companies(auth.uid()))
));

-- Triggers for updated_at
CREATE TRIGGER update_pipelines_updated_at
BEFORE UPDATE ON public.pipelines
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_sales_opportunities_updated_at
BEFORE UPDATE ON public.sales_opportunities
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Create indexes for performance
CREATE INDEX idx_pipelines_company ON public.pipelines(company_id);
CREATE INDEX idx_pipeline_stages_pipeline ON public.pipeline_stages(pipeline_id);
CREATE INDEX idx_sales_opportunities_company ON public.sales_opportunities(company_id);
CREATE INDEX idx_sales_opportunities_pipeline ON public.sales_opportunities(pipeline_id);
CREATE INDEX idx_sales_opportunities_stage ON public.sales_opportunities(stage_id);
CREATE INDEX idx_sales_opportunities_client ON public.sales_opportunities(client_id);
CREATE INDEX idx_opportunity_activities_opportunity ON public.opportunity_activities(opportunity_id);
