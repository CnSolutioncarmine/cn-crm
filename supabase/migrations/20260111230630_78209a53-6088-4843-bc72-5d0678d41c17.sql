-- Tabella corsi per clienti (legati a prodotti/macchine)
CREATE TABLE public.customer_training_courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'tutorial',
  status public.course_status NOT NULL DEFAULT 'bozza',
  thumbnail_url TEXT,
  total_duration_minutes INTEGER DEFAULT 0,
  created_by UUID,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Lezioni per corsi clienti
CREATE TABLE public.customer_course_lessons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID REFERENCES public.customer_training_courses(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  content_type public.lesson_content_type NOT NULL,
  content_url TEXT,
  content_text TEXT,
  position INTEGER NOT NULL DEFAULT 0,
  duration_minutes INTEGER DEFAULT 5,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Collegamento corsi-modelli macchine (un corso può essere per più modelli)
CREATE TABLE public.customer_course_machines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID REFERENCES public.customer_training_courses(id) ON DELETE CASCADE NOT NULL,
  brand TEXT NOT NULL,
  model TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(course_id, brand, model)
);

-- Progressi clienti sulle lezioni
CREATE TABLE public.customer_lesson_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_user_id UUID REFERENCES public.customer_users(id) ON DELETE CASCADE NOT NULL,
  lesson_id UUID REFERENCES public.customer_course_lessons(id) ON DELETE CASCADE NOT NULL,
  completed BOOLEAN DEFAULT false,
  completed_at TIMESTAMPTZ,
  watch_time_seconds INTEGER DEFAULT 0,
  last_position_seconds INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(customer_user_id, lesson_id)
);

-- Indici
CREATE INDEX idx_customer_courses_company ON public.customer_training_courses(company_id);
CREATE INDEX idx_customer_courses_status ON public.customer_training_courses(status);
CREATE INDEX idx_customer_lessons_course ON public.customer_course_lessons(course_id);
CREATE INDEX idx_customer_course_machines_course ON public.customer_course_machines(course_id);
CREATE INDEX idx_customer_course_machines_model ON public.customer_course_machines(brand, model);
CREATE INDEX idx_customer_lesson_progress_user ON public.customer_lesson_progress(customer_user_id);

-- Enable RLS
ALTER TABLE public.customer_training_courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_course_lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_course_machines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_lesson_progress ENABLE ROW LEVEL SECURITY;

-- RLS: Admin/HR gestiscono corsi clienti
CREATE POLICY "Admin HR can manage customer courses"
ON public.customer_training_courses
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid() 
    AND ur.role IN ('admin', 'hr')
  )
);

-- RLS: Clienti vedono corsi pubblicati per le loro macchine
CREATE POLICY "Customers can view relevant published courses"
ON public.customer_training_courses
FOR SELECT
USING (
  status = 'pubblicato' AND
  EXISTS (
    SELECT 1 FROM public.customer_users cu
    JOIN public.machines m ON m.client_id = cu.client_id
    JOIN public.customer_course_machines ccm ON ccm.brand = m.brand AND ccm.model = m.model
    WHERE cu.user_id = auth.uid()
    AND ccm.course_id = customer_training_courses.id
  )
);

-- RLS: Admin/HR gestiscono lezioni
CREATE POLICY "Admin HR can manage customer lessons"
ON public.customer_course_lessons
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid() 
    AND ur.role IN ('admin', 'hr')
  )
);

-- RLS: Clienti vedono lezioni dei loro corsi
CREATE POLICY "Customers can view lessons of their courses"
ON public.customer_course_lessons
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.customer_training_courses ctc
    JOIN public.customer_course_machines ccm ON ccm.course_id = ctc.id
    JOIN public.machines m ON m.brand = ccm.brand AND m.model = ccm.model
    JOIN public.customer_users cu ON cu.client_id = m.client_id
    WHERE cu.user_id = auth.uid()
    AND ctc.id = customer_course_lessons.course_id
    AND ctc.status = 'pubblicato'
  )
);

-- RLS: Admin/HR gestiscono associazioni macchine
CREATE POLICY "Admin HR can manage course machines"
ON public.customer_course_machines
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid() 
    AND ur.role IN ('admin', 'hr')
  )
);

-- RLS: Clienti vedono associazioni
CREATE POLICY "Customers can view course machines"
ON public.customer_course_machines
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.customer_users cu
    WHERE cu.user_id = auth.uid()
  )
);

-- RLS: Clienti gestiscono proprio progresso
CREATE POLICY "Customers can manage own progress"
ON public.customer_lesson_progress
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.customer_users cu
    WHERE cu.user_id = auth.uid()
    AND cu.id = customer_lesson_progress.customer_user_id
  )
);

-- RLS: Admin/HR vedono tutti i progressi
CREATE POLICY "Admin HR can view all customer progress"
ON public.customer_lesson_progress
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid() 
    AND ur.role IN ('admin', 'hr')
  )
);

-- Triggers per updated_at
CREATE TRIGGER update_customer_training_courses_updated_at
BEFORE UPDATE ON public.customer_training_courses
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_customer_course_lessons_updated_at
BEFORE UPDATE ON public.customer_course_lessons
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_customer_lesson_progress_updated_at
BEFORE UPDATE ON public.customer_lesson_progress
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();