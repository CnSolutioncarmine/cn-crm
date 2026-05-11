
-- 1. model_spec_history table for changelog
CREATE TABLE public.model_spec_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  spec_id UUID REFERENCES public.model_specs(id) ON DELETE SET NULL,
  model_id UUID NOT NULL,
  company_id UUID NOT NULL,
  action TEXT NOT NULL,
  spec_group TEXT,
  spec_key TEXT,
  old_value TEXT,
  new_value TEXT,
  changed_by UUID,
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.model_spec_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view spec history for their company"
  ON public.model_spec_history FOR SELECT TO authenticated
  USING (company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid()));

CREATE POLICY "Users can insert spec history for their company"
  ON public.model_spec_history FOR INSERT TO authenticated
  WITH CHECK (company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid()));

-- Trigger to log spec changes
CREATE OR REPLACE FUNCTION public.log_model_spec_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO model_spec_history (spec_id, model_id, company_id, action, spec_group, spec_key, new_value, changed_by)
    VALUES (NEW.id, NEW.model_id, NEW.company_id, 'created', NEW.spec_group, NEW.spec_key, NEW.spec_value, auth.uid());
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.spec_value IS DISTINCT FROM NEW.spec_value OR OLD.spec_key IS DISTINCT FROM NEW.spec_key THEN
      INSERT INTO model_spec_history (spec_id, model_id, company_id, action, spec_group, spec_key, old_value, new_value, changed_by)
      VALUES (NEW.id, NEW.model_id, NEW.company_id, 'updated', NEW.spec_group, NEW.spec_key, OLD.spec_value, NEW.spec_value, auth.uid());
    END IF;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    INSERT INTO model_spec_history (spec_id, model_id, company_id, action, spec_group, spec_key, old_value, changed_by)
    VALUES (OLD.id, OLD.model_id, OLD.company_id, 'deleted', OLD.spec_group, OLD.spec_key, OLD.spec_value, auth.uid());
    RETURN OLD;
  END IF;
END;
$$;

CREATE TRIGGER trg_model_spec_change
AFTER INSERT OR UPDATE OR DELETE ON public.model_specs
FOR EACH ROW EXECUTE FUNCTION public.log_model_spec_change();

-- 2. model_technical_notes table
CREATE TABLE public.model_technical_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id UUID NOT NULL,
  company_id UUID NOT NULL,
  title TEXT NOT NULL,
  content TEXT,
  note_type TEXT DEFAULT 'general',
  priority TEXT DEFAULT 'normal',
  created_by UUID,
  is_pinned BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.model_technical_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage notes for their company"
  ON public.model_technical_notes FOR ALL TO authenticated
  USING (company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid()))
  WITH CHECK (company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid()));

-- 3. model_part_compatibility table
CREATE TABLE public.model_part_compatibility (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  part_id UUID REFERENCES public.model_parts(id) ON DELETE CASCADE NOT NULL,
  compatible_model_id UUID NOT NULL,
  company_id UUID NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(part_id, compatible_model_id)
);

ALTER TABLE public.model_part_compatibility ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage part compatibility for their company"
  ON public.model_part_compatibility FOR ALL TO authenticated
  USING (company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid()))
  WITH CHECK (company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid()));
