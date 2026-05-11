
-- =====================================================
-- SISTEMA MODELLI MACCHINA (stile MyWay Office)
-- =====================================================

-- 1. Tabella principale machine_models
CREATE TABLE public.machine_models (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  
  -- Sezione 1: Dati Generali
  brand VARCHAR(100) NOT NULL,
  model VARCHAR(200) NOT NULL,
  full_name VARCHAR(300),
  technology VARCHAR(50),
  format VARCHAR(10),
  is_color BOOLEAN DEFAULT false,
  machine_category VARCHAR(50),
  usage_type VARCHAR(50),
  technical_notes TEXT,
  image_url TEXT,
  
  -- Metadati
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  
  UNIQUE(company_id, brand, model)
);

-- 2. Tabella model_manuals (Sezione Manuali)
CREATE TABLE public.model_manuals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id UUID REFERENCES public.machine_models(id) ON DELETE CASCADE NOT NULL,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  
  manual_type VARCHAR(50) NOT NULL,
  file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size INTEGER,
  version VARCHAR(20),
  description TEXT,
  
  parsed_content TEXT,
  extracted_images JSONB,
  extraction_status VARCHAR(20) DEFAULT 'pending',
  
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Tabella model_parts (Part-List / Ricambi per Modello)
CREATE TABLE public.model_parts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id UUID REFERENCES public.machine_models(id) ON DELETE CASCADE NOT NULL,
  consumable_id UUID REFERENCES public.consumables(id) ON DELETE SET NULL,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  
  part_type VARCHAR(50) NOT NULL,
  part_number VARCHAR(100),
  description TEXT,
  is_critical BOOLEAN DEFAULT false,
  is_frequent BOOLEAN DEFAULT false,
  usage_notes TEXT,
  
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Tabella model_wear_components (Componenti soggetti a usura)
CREATE TABLE public.model_wear_components (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id UUID REFERENCES public.machine_models(id) ON DELETE CASCADE NOT NULL,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  
  component_name VARCHAR(200) NOT NULL,
  component_type VARCHAR(50),
  lifecycle_pages INTEGER,
  lifecycle_months INTEGER,
  alert_threshold_percent INTEGER DEFAULT 80,
  replacement_notes TEXT,
  linked_part_id UUID REFERENCES public.model_parts(id) ON DELETE SET NULL,
  
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 5. Tabella model_intervention_types (Tipologie di Intervento)
CREATE TABLE public.model_intervention_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id UUID REFERENCES public.machine_models(id) ON DELETE CASCADE NOT NULL,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  
  intervention_code VARCHAR(50),
  intervention_name VARCHAR(200) NOT NULL,
  description TEXT,
  estimated_minutes INTEGER,
  suggested_report_text TEXT,
  required_skills TEXT[],
  
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 6. Tabella model_rules (Regole Operative)
CREATE TABLE public.model_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id UUID REFERENCES public.machine_models(id) ON DELETE CASCADE NOT NULL,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  
  rule_type VARCHAR(50) NOT NULL,
  rule_name VARCHAR(200),
  rule_config JSONB NOT NULL DEFAULT '{}',
  error_message TEXT,
  is_blocking BOOLEAN DEFAULT true,
  
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 7. Aggiungere model_id a machines
ALTER TABLE public.machines 
ADD COLUMN IF NOT EXISTS model_id UUID REFERENCES public.machine_models(id) ON DELETE SET NULL;

-- 8. Aggiungere consumable_id a ticket_materials per lo scarico automatico
ALTER TABLE public.ticket_materials 
ADD COLUMN IF NOT EXISTS consumable_id UUID REFERENCES public.consumables(id) ON DELETE SET NULL;

-- =====================================================
-- INDICI PER PERFORMANCE
-- =====================================================
CREATE INDEX IF NOT EXISTS idx_machine_models_company ON public.machine_models(company_id);
CREATE INDEX IF NOT EXISTS idx_machine_models_brand ON public.machine_models(brand);
CREATE INDEX IF NOT EXISTS idx_machines_model_id ON public.machines(model_id);
CREATE INDEX IF NOT EXISTS idx_model_manuals_model ON public.model_manuals(model_id);
CREATE INDEX IF NOT EXISTS idx_model_parts_model ON public.model_parts(model_id);
CREATE INDEX IF NOT EXISTS idx_model_parts_consumable ON public.model_parts(consumable_id);
CREATE INDEX IF NOT EXISTS idx_model_wear_components_model ON public.model_wear_components(model_id);
CREATE INDEX IF NOT EXISTS idx_model_intervention_types_model ON public.model_intervention_types(model_id);
CREATE INDEX IF NOT EXISTS idx_model_rules_model ON public.model_rules(model_id);
CREATE INDEX IF NOT EXISTS idx_ticket_materials_consumable ON public.ticket_materials(consumable_id);

-- =====================================================
-- RLS POLICIES
-- =====================================================

-- Enable RLS on all new tables
ALTER TABLE public.machine_models ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.model_manuals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.model_parts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.model_wear_components ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.model_intervention_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.model_rules ENABLE ROW LEVEL SECURITY;

-- machine_models policies
CREATE POLICY "Users can view models in their company" ON public.machine_models
  FOR SELECT USING (
    company_id IN (
      SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert models in their company" ON public.machine_models
  FOR INSERT WITH CHECK (
    company_id IN (
      SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update models in their company" ON public.machine_models
  FOR UPDATE USING (
    company_id IN (
      SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete models in their company" ON public.machine_models
  FOR DELETE USING (
    company_id IN (
      SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
    )
  );

-- model_manuals policies
CREATE POLICY "Users can view model manuals in their company" ON public.model_manuals
  FOR SELECT USING (
    company_id IN (
      SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert model manuals in their company" ON public.model_manuals
  FOR INSERT WITH CHECK (
    company_id IN (
      SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update model manuals in their company" ON public.model_manuals
  FOR UPDATE USING (
    company_id IN (
      SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete model manuals in their company" ON public.model_manuals
  FOR DELETE USING (
    company_id IN (
      SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
    )
  );

-- model_parts policies
CREATE POLICY "Users can view model parts in their company" ON public.model_parts
  FOR SELECT USING (
    company_id IN (
      SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert model parts in their company" ON public.model_parts
  FOR INSERT WITH CHECK (
    company_id IN (
      SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update model parts in their company" ON public.model_parts
  FOR UPDATE USING (
    company_id IN (
      SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete model parts in their company" ON public.model_parts
  FOR DELETE USING (
    company_id IN (
      SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
    )
  );

-- model_wear_components policies
CREATE POLICY "Users can view wear components in their company" ON public.model_wear_components
  FOR SELECT USING (
    company_id IN (
      SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert wear components in their company" ON public.model_wear_components
  FOR INSERT WITH CHECK (
    company_id IN (
      SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update wear components in their company" ON public.model_wear_components
  FOR UPDATE USING (
    company_id IN (
      SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete wear components in their company" ON public.model_wear_components
  FOR DELETE USING (
    company_id IN (
      SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
    )
  );

-- model_intervention_types policies
CREATE POLICY "Users can view intervention types in their company" ON public.model_intervention_types
  FOR SELECT USING (
    company_id IN (
      SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert intervention types in their company" ON public.model_intervention_types
  FOR INSERT WITH CHECK (
    company_id IN (
      SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update intervention types in their company" ON public.model_intervention_types
  FOR UPDATE USING (
    company_id IN (
      SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete intervention types in their company" ON public.model_intervention_types
  FOR DELETE USING (
    company_id IN (
      SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
    )
  );

-- model_rules policies
CREATE POLICY "Users can view model rules in their company" ON public.model_rules
  FOR SELECT USING (
    company_id IN (
      SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert model rules in their company" ON public.model_rules
  FOR INSERT WITH CHECK (
    company_id IN (
      SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update model rules in their company" ON public.model_rules
  FOR UPDATE USING (
    company_id IN (
      SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete model rules in their company" ON public.model_rules
  FOR DELETE USING (
    company_id IN (
      SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
    )
  );

-- =====================================================
-- TRIGGER PER updated_at
-- =====================================================
CREATE TRIGGER update_machine_models_updated_at
  BEFORE UPDATE ON public.machine_models
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_model_manuals_updated_at
  BEFORE UPDATE ON public.model_manuals
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
