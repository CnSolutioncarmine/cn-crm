
-- Gamification system for AI Training

-- Points transactions table
CREATE TABLE IF NOT EXISTS public.training_points (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id UUID REFERENCES public.employees(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  points INTEGER NOT NULL,
  action_type TEXT NOT NULL,
  reference_id UUID,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Badges/achievements table
CREATE TABLE IF NOT EXISTS public.training_badges (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  icon TEXT NOT NULL DEFAULT 'award',
  color TEXT NOT NULL DEFAULT 'primary',
  requirement_type TEXT NOT NULL,
  requirement_value INTEGER NOT NULL,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Employee badges (earned)
CREATE TABLE IF NOT EXISTS public.employee_badges (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  badge_id UUID NOT NULL REFERENCES public.training_badges(id) ON DELETE CASCADE,
  earned_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(employee_id, badge_id)
);

-- Team objectives
CREATE TABLE IF NOT EXISTS public.training_team_objectives (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  target_value INTEGER NOT NULL,
  current_value INTEGER DEFAULT 0,
  objective_type TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_completed BOOLEAN DEFAULT false,
  completed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.training_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.training_badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.training_team_objectives ENABLE ROW LEVEL SECURITY;

-- RLS Policies for training_points
CREATE POLICY "Employees can view their company's points" ON public.training_points
  FOR SELECT USING (
    company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid())
  );

CREATE POLICY "System can insert points" ON public.training_points
  FOR INSERT WITH CHECK (true);

-- RLS Policies for training_badges (public read)
CREATE POLICY "Anyone can view badges" ON public.training_badges
  FOR SELECT USING (true);

CREATE POLICY "Authenticated can manage badges" ON public.training_badges
  FOR ALL USING (auth.uid() IS NOT NULL);

-- RLS Policies for employee_badges
CREATE POLICY "Employees can view badges in their company" ON public.employee_badges
  FOR SELECT USING (
    employee_id IN (
      SELECT e2.id FROM public.employees e1
      JOIN public.employees e2 ON e1.company_id = e2.company_id
      WHERE e1.user_id = auth.uid()
    )
  );

CREATE POLICY "System can award badges" ON public.employee_badges
  FOR INSERT WITH CHECK (true);

-- RLS Policies for team objectives
CREATE POLICY "Employees can view their company's objectives" ON public.training_team_objectives
  FOR SELECT USING (
    company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid())
  );

CREATE POLICY "Authenticated can manage objectives" ON public.training_team_objectives
  FOR ALL USING (auth.uid() IS NOT NULL);

-- Insert default badges
INSERT INTO public.training_badges (company_id, name, description, icon, color, requirement_type, requirement_value) VALUES
  (NULL, 'Primo Passo', 'Valida la tua prima soluzione', 'star', 'yellow', 'solutions_validated', 1),
  (NULL, 'Validatore', 'Valida 10 soluzioni', 'check-circle', 'green', 'solutions_validated', 10),
  (NULL, 'Esperto', 'Valida 50 soluzioni', 'award', 'blue', 'solutions_validated', 50),
  (NULL, 'Maestro', 'Valida 100 soluzioni', 'crown', 'purple', 'solutions_validated', 100),
  (NULL, 'Contributore', 'Aggiungi 5 soluzioni manuali', 'plus-circle', 'green', 'solutions_added', 5),
  (NULL, 'Creatore', 'Aggiungi 25 soluzioni manuali', 'lightbulb', 'orange', 'solutions_added', 25),
  (NULL, 'Punto 100', 'Accumula 100 punti', 'zap', 'yellow', 'points_total', 100),
  (NULL, 'Punto 500', 'Accumula 500 punti', 'flame', 'orange', 'points_total', 500),
  (NULL, 'Punto 1000', 'Accumula 1000 punti', 'rocket', 'red', 'points_total', 1000);

-- Function to award points and check badges
CREATE OR REPLACE FUNCTION public.award_training_points(
  p_employee_id UUID,
  p_company_id UUID,
  p_points INTEGER,
  p_action_type TEXT,
  p_reference_id UUID DEFAULT NULL,
  p_description TEXT DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total_points INTEGER;
  v_solutions_validated INTEGER;
  v_solutions_added INTEGER;
  v_badge RECORD;
BEGIN
  -- Insert points transaction
  INSERT INTO training_points (employee_id, company_id, points, action_type, reference_id, description)
  VALUES (p_employee_id, p_company_id, p_points, p_action_type, p_reference_id, p_description);

  -- Calculate totals for badge checking
  SELECT COALESCE(SUM(points), 0) INTO v_total_points
  FROM training_points WHERE employee_id = p_employee_id;

  SELECT COUNT(*) INTO v_solutions_validated
  FROM training_points WHERE employee_id = p_employee_id AND action_type = 'solution_validated';

  SELECT COUNT(*) INTO v_solutions_added
  FROM training_points WHERE employee_id = p_employee_id AND action_type = 'solution_added';

  -- Check and award badges
  FOR v_badge IN 
    SELECT tb.id, tb.requirement_type, tb.requirement_value
    FROM training_badges tb
    WHERE tb.is_active = true
    AND (tb.company_id IS NULL OR tb.company_id = p_company_id)
    AND NOT EXISTS (
      SELECT 1 FROM employee_badges eb WHERE eb.badge_id = tb.id AND eb.employee_id = p_employee_id
    )
  LOOP
    IF (v_badge.requirement_type = 'points_total' AND v_total_points >= v_badge.requirement_value)
       OR (v_badge.requirement_type = 'solutions_validated' AND v_solutions_validated >= v_badge.requirement_value)
       OR (v_badge.requirement_type = 'solutions_added' AND v_solutions_added >= v_badge.requirement_value)
    THEN
      INSERT INTO employee_badges (employee_id, badge_id) VALUES (p_employee_id, v_badge.id);
    END IF;
  END LOOP;

  -- Update team objectives
  UPDATE training_team_objectives
  SET current_value = current_value + 1,
      is_completed = CASE WHEN current_value + 1 >= target_value THEN true ELSE false END,
      completed_at = CASE WHEN current_value + 1 >= target_value THEN now() ELSE NULL END
  WHERE company_id = p_company_id
    AND objective_type = p_action_type
    AND start_date <= CURRENT_DATE
    AND end_date >= CURRENT_DATE
    AND is_completed = false;
END;
$$;
