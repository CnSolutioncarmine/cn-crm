-- Enum per categorie corsi
CREATE TYPE public.course_category AS ENUM (
  'sicurezza', 
  'tecnica', 
  'commerciale', 
  'soft_skills', 
  'onboarding', 
  'altro'
);

-- Enum per stato corso
CREATE TYPE public.course_status AS ENUM ('bozza', 'pubblicato', 'archiviato');

-- Enum per tipo contenuto lezione
CREATE TYPE public.lesson_content_type AS ENUM ('video', 'pdf', 'testo');

-- Enum per stato iscrizione
CREATE TYPE public.enrollment_status AS ENUM ('non_iniziato', 'in_corso', 'completato');

-- Tabella Corsi di formazione
CREATE TABLE public.training_courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  category public.course_category NOT NULL DEFAULT 'altro',
  status public.course_status NOT NULL DEFAULT 'bozza',
  thumbnail_url TEXT,
  total_duration_minutes INTEGER DEFAULT 0,
  visibility_type TEXT NOT NULL DEFAULT 'all' CHECK (visibility_type IN ('all', 'roles', 'employees')),
  created_by UUID,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Tabella Lezioni
CREATE TABLE public.course_lessons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID REFERENCES public.training_courses(id) ON DELETE CASCADE NOT NULL,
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

-- Visibilita per ruoli
CREATE TABLE public.course_role_visibility (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID REFERENCES public.training_courses(id) ON DELETE CASCADE NOT NULL,
  role TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(course_id, role)
);

-- Visibilita per dipendenti specifici
CREATE TABLE public.course_employee_visibility (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID REFERENCES public.training_courses(id) ON DELETE CASCADE NOT NULL,
  employee_id UUID REFERENCES public.employees(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(course_id, employee_id)
);

-- Iscrizioni ai corsi
CREATE TABLE public.course_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID REFERENCES public.training_courses(id) ON DELETE CASCADE NOT NULL,
  employee_id UUID REFERENCES public.employees(id) ON DELETE CASCADE NOT NULL,
  status public.enrollment_status NOT NULL DEFAULT 'non_iniziato',
  progress_percentage INTEGER DEFAULT 0 CHECK (progress_percentage >= 0 AND progress_percentage <= 100),
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  due_date DATE,
  assigned_by UUID,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(course_id, employee_id)
);

-- Progressi lezioni
CREATE TABLE public.lesson_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id UUID REFERENCES public.course_enrollments(id) ON DELETE CASCADE NOT NULL,
  lesson_id UUID REFERENCES public.course_lessons(id) ON DELETE CASCADE NOT NULL,
  completed BOOLEAN DEFAULT false,
  completed_at TIMESTAMPTZ,
  watch_time_seconds INTEGER DEFAULT 0,
  last_position_seconds INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(enrollment_id, lesson_id)
);

-- Indici per performance
CREATE INDEX idx_training_courses_company ON public.training_courses(company_id);
CREATE INDEX idx_training_courses_status ON public.training_courses(status);
CREATE INDEX idx_course_lessons_course ON public.course_lessons(course_id);
CREATE INDEX idx_course_lessons_position ON public.course_lessons(course_id, position);
CREATE INDEX idx_course_enrollments_employee ON public.course_enrollments(employee_id);
CREATE INDEX idx_course_enrollments_course ON public.course_enrollments(course_id);
CREATE INDEX idx_course_enrollments_status ON public.course_enrollments(status);
CREATE INDEX idx_lesson_progress_enrollment ON public.lesson_progress(enrollment_id);

-- Enable RLS
ALTER TABLE public.training_courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_role_visibility ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_employee_visibility ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_progress ENABLE ROW LEVEL SECURITY;

-- Policy training_courses: Admin/HR CRUD
CREATE POLICY "Admin HR can manage training courses"
ON public.training_courses
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid() 
    AND ur.role IN ('admin', 'hr')
  )
);

-- Policy training_courses: Dipendenti SELECT corsi pubblicati assegnati
CREATE POLICY "Employees can view assigned published courses"
ON public.training_courses
FOR SELECT
USING (
  status = 'pubblicato' AND (
    visibility_type = 'all' OR
    EXISTS (
      SELECT 1 FROM public.course_enrollments ce
      JOIN public.employees e ON e.id = ce.employee_id
      WHERE ce.course_id = training_courses.id
      AND e.user_id = auth.uid()
    )
  )
);

-- Policy course_lessons: Admin/HR CRUD
CREATE POLICY "Admin HR can manage lessons"
ON public.course_lessons
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid() 
    AND ur.role IN ('admin', 'hr')
  )
);

-- Policy course_lessons: Dipendenti SELECT su corsi assegnati
CREATE POLICY "Employees can view lessons of assigned courses"
ON public.course_lessons
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.course_enrollments ce
    JOIN public.employees e ON e.id = ce.employee_id
    WHERE ce.course_id = course_lessons.course_id
    AND e.user_id = auth.uid()
  )
);

-- Policy course_role_visibility: Admin/HR CRUD
CREATE POLICY "Admin HR can manage role visibility"
ON public.course_role_visibility
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid() 
    AND ur.role IN ('admin', 'hr')
  )
);

-- Policy course_employee_visibility: Admin/HR CRUD
CREATE POLICY "Admin HR can manage employee visibility"
ON public.course_employee_visibility
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid() 
    AND ur.role IN ('admin', 'hr')
  )
);

-- Policy course_enrollments: Admin/HR CRUD
CREATE POLICY "Admin HR can manage enrollments"
ON public.course_enrollments
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid() 
    AND ur.role IN ('admin', 'hr')
  )
);

-- Policy course_enrollments: Dipendenti SELECT e UPDATE proprio
CREATE POLICY "Employees can view own enrollments"
ON public.course_enrollments
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.employees e
    WHERE e.id = course_enrollments.employee_id
    AND e.user_id = auth.uid()
  )
);

CREATE POLICY "Employees can update own enrollment progress"
ON public.course_enrollments
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.employees e
    WHERE e.id = course_enrollments.employee_id
    AND e.user_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.employees e
    WHERE e.id = course_enrollments.employee_id
    AND e.user_id = auth.uid()
  )
);

-- Policy lesson_progress: Admin/HR SELECT
CREATE POLICY "Admin HR can view all progress"
ON public.lesson_progress
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid() 
    AND ur.role IN ('admin', 'hr')
  )
);

-- Policy lesson_progress: Dipendenti CRUD proprio
CREATE POLICY "Employees can manage own lesson progress"
ON public.lesson_progress
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.course_enrollments ce
    JOIN public.employees e ON e.id = ce.employee_id
    WHERE ce.id = lesson_progress.enrollment_id
    AND e.user_id = auth.uid()
  )
);

-- Trigger per aggiornare updated_at
CREATE TRIGGER update_training_courses_updated_at
BEFORE UPDATE ON public.training_courses
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_course_lessons_updated_at
BEFORE UPDATE ON public.course_lessons
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_course_enrollments_updated_at
BEFORE UPDATE ON public.course_enrollments
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_lesson_progress_updated_at
BEFORE UPDATE ON public.lesson_progress
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Function per calcolare progresso enrollment
CREATE OR REPLACE FUNCTION public.update_enrollment_progress()
RETURNS TRIGGER AS $$
DECLARE
  total_lessons INTEGER;
  completed_lessons INTEGER;
  new_progress INTEGER;
  new_status public.enrollment_status;
BEGIN
  -- Conta lezioni totali e completate
  SELECT COUNT(*) INTO total_lessons
  FROM public.course_lessons cl
  JOIN public.course_enrollments ce ON ce.course_id = cl.course_id
  WHERE ce.id = NEW.enrollment_id;

  SELECT COUNT(*) INTO completed_lessons
  FROM public.lesson_progress lp
  WHERE lp.enrollment_id = NEW.enrollment_id AND lp.completed = true;

  -- Calcola percentuale
  IF total_lessons > 0 THEN
    new_progress := (completed_lessons * 100) / total_lessons;
  ELSE
    new_progress := 0;
  END IF;

  -- Determina stato
  IF new_progress = 0 THEN
    new_status := 'non_iniziato';
  ELSIF new_progress = 100 THEN
    new_status := 'completato';
  ELSE
    new_status := 'in_corso';
  END IF;

  -- Aggiorna enrollment
  UPDATE public.course_enrollments
  SET 
    progress_percentage = new_progress,
    status = new_status,
    started_at = CASE WHEN started_at IS NULL AND new_progress > 0 THEN now() ELSE started_at END,
    completed_at = CASE WHEN new_status = 'completato' AND completed_at IS NULL THEN now() ELSE completed_at END
  WHERE id = NEW.enrollment_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Trigger per aggiornare progresso automaticamente
CREATE TRIGGER update_enrollment_on_progress
AFTER INSERT OR UPDATE ON public.lesson_progress
FOR EACH ROW
EXECUTE FUNCTION public.update_enrollment_progress();

-- Storage bucket per contenuti formazione
INSERT INTO storage.buckets (id, name, public)
VALUES ('training-content', 'training-content', false)
ON CONFLICT (id) DO NOTHING;

-- Policy storage: Admin/HR upload
CREATE POLICY "Admin HR can upload training content"
ON storage.objects
FOR INSERT
WITH CHECK (
  bucket_id = 'training-content' AND
  EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid() 
    AND ur.role IN ('admin', 'hr')
  )
);

-- Policy storage: Admin/HR delete
CREATE POLICY "Admin HR can delete training content"
ON storage.objects
FOR DELETE
USING (
  bucket_id = 'training-content' AND
  EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid() 
    AND ur.role IN ('admin', 'hr')
  )
);

-- Policy storage: Authenticated users can read
CREATE POLICY "Authenticated can read training content"
ON storage.objects
FOR SELECT
USING (
  bucket_id = 'training-content' AND
  auth.role() = 'authenticated'
);