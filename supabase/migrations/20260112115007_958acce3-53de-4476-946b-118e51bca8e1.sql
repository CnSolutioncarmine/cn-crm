-- =============================================
-- INCOME STATEMENT ENTRIES (Conto Economico)
-- =============================================
CREATE TABLE public.income_statement_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  year INTEGER NOT NULL,
  month INTEGER NOT NULL CHECK (month >= 1 AND month <= 12),
  category TEXT NOT NULL CHECK (category IN ('revenue', 'variable_cost', 'fixed_cost', 'depreciation')),
  subcategory TEXT NOT NULL,
  description TEXT,
  amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  is_budget BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(company_id, year, month, category, subcategory, is_budget)
);

-- Enable RLS
ALTER TABLE public.income_statement_entries ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view income statement entries for their companies"
ON public.income_statement_entries FOR SELECT
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can insert income statement entries for their companies"
ON public.income_statement_entries FOR INSERT
WITH CHECK (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can update income statement entries for their companies"
ON public.income_statement_entries FOR UPDATE
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can delete income statement entries for their companies"
ON public.income_statement_entries FOR DELETE
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

-- =============================================
-- COACHING SESSIONS (Sessioni di Coaching)
-- =============================================
CREATE TABLE public.coaching_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  session_number INTEGER NOT NULL,
  week_start DATE NOT NULL,
  week_end DATE NOT NULL,
  successes TEXT,
  next_appointment TIMESTAMPTZ,
  evaluation_approaching TEXT CHECK (evaluation_approaching IN ('molto', 'abbastanza', 'lentamente', 'no')),
  evaluation_rating TEXT CHECK (evaluation_rating IN ('straordinario', 'ottimo', 'sufficiente', 'insufficiente')),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.coaching_sessions ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view coaching sessions for their companies"
ON public.coaching_sessions FOR SELECT
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can insert coaching sessions for their companies"
ON public.coaching_sessions FOR INSERT
WITH CHECK (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can update coaching sessions for their companies"
ON public.coaching_sessions FOR UPDATE
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can delete coaching sessions for their companies"
ON public.coaching_sessions FOR DELETE
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

-- =============================================
-- COACHING ACTIONS (Azioni Settimanali)
-- =============================================
CREATE TABLE public.coaching_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID REFERENCES public.coaching_sessions(id) ON DELETE CASCADE,
  area TEXT NOT NULL CHECK (area IN ('organizzazione', 'gestione_controllo', 'vendite_scalare')),
  description TEXT NOT NULL,
  completed BOOLEAN DEFAULT false,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.coaching_actions ENABLE ROW LEVEL SECURITY;

-- RLS Policies (via session)
CREATE POLICY "Users can view coaching actions for their sessions"
ON public.coaching_actions FOR SELECT
USING (
  session_id IN (
    SELECT cs.id FROM public.coaching_sessions cs
    WHERE cs.company_id IN (
      SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
    )
  )
);

CREATE POLICY "Users can insert coaching actions for their sessions"
ON public.coaching_actions FOR INSERT
WITH CHECK (
  session_id IN (
    SELECT cs.id FROM public.coaching_sessions cs
    WHERE cs.company_id IN (
      SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
    )
  )
);

CREATE POLICY "Users can update coaching actions for their sessions"
ON public.coaching_actions FOR UPDATE
USING (
  session_id IN (
    SELECT cs.id FROM public.coaching_sessions cs
    WHERE cs.company_id IN (
      SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
    )
  )
);

CREATE POLICY "Users can delete coaching actions for their sessions"
ON public.coaching_actions FOR DELETE
USING (
  session_id IN (
    SELECT cs.id FROM public.coaching_sessions cs
    WHERE cs.company_id IN (
      SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
    )
  )
);

-- =============================================
-- COMPANY OBJECTIVES (Obiettivi Aziendali)
-- =============================================
CREATE TABLE public.company_objectives (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  area TEXT NOT NULL CHECK (area IN ('organizzazione', 'gestione_controllo', 'vendite_scalare', 'generale')),
  objective TEXT NOT NULL,
  metric TEXT,
  target_value DECIMAL(12,2),
  current_value DECIMAL(12,2) DEFAULT 0,
  target_date DATE,
  status TEXT DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed', 'blocked', 'cancelled')),
  priority INTEGER DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.company_objectives ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view objectives for their companies"
ON public.company_objectives FOR SELECT
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can insert objectives for their companies"
ON public.company_objectives FOR INSERT
WITH CHECK (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can update objectives for their companies"
ON public.company_objectives FOR UPDATE
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can delete objectives for their companies"
ON public.company_objectives FOR DELETE
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

-- =============================================
-- TRIGGERS FOR UPDATED_AT
-- =============================================
CREATE TRIGGER update_income_statement_entries_updated_at
BEFORE UPDATE ON public.income_statement_entries
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_coaching_sessions_updated_at
BEFORE UPDATE ON public.coaching_sessions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_company_objectives_updated_at
BEFORE UPDATE ON public.company_objectives
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- =============================================
-- INDEXES FOR PERFORMANCE
-- =============================================
CREATE INDEX idx_income_statement_company_year ON public.income_statement_entries(company_id, year);
CREATE INDEX idx_income_statement_category ON public.income_statement_entries(category);
CREATE INDEX idx_coaching_sessions_company ON public.coaching_sessions(company_id);
CREATE INDEX idx_coaching_actions_session ON public.coaching_actions(session_id);
CREATE INDEX idx_company_objectives_company ON public.company_objectives(company_id);
CREATE INDEX idx_company_objectives_status ON public.company_objectives(status);