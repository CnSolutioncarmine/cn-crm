
-- Create company_announcements table
CREATE TABLE public.company_announcements (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'info' CHECK (priority IN ('info', 'warning', 'urgent')),
  category TEXT,
  published_by UUID NOT NULL,
  published_by_name TEXT,
  is_pinned BOOLEAN NOT NULL DEFAULT false,
  expires_at TIMESTAMPTZ,
  target_departments TEXT[] DEFAULT '{}',
  requires_ack BOOLEAN NOT NULL DEFAULT false,
  attachment_url TEXT,
  attachment_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create announcement_reads table
CREATE TABLE public.announcement_reads (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  announcement_id UUID REFERENCES public.company_announcements(id) ON DELETE CASCADE NOT NULL,
  user_id UUID NOT NULL,
  read_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  acknowledged BOOLEAN NOT NULL DEFAULT false,
  UNIQUE(announcement_id, user_id)
);

-- Enable RLS
ALTER TABLE public.company_announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcement_reads ENABLE ROW LEVEL SECURITY;

-- RLS for company_announcements
CREATE POLICY "Authenticated users can read announcements for their company"
  ON public.company_announcements FOR SELECT TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Admin/HR can insert announcements"
  ON public.company_announcements FOR INSERT TO authenticated
  WITH CHECK (public.is_hr_or_admin(auth.uid()) AND public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Admin/HR can update announcements"
  ON public.company_announcements FOR UPDATE TO authenticated
  USING (public.is_hr_or_admin(auth.uid()) AND public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Admin/HR can delete announcements"
  ON public.company_announcements FOR DELETE TO authenticated
  USING (public.is_hr_or_admin(auth.uid()) AND public.user_belongs_to_company(auth.uid(), company_id));

-- RLS for announcement_reads
CREATE POLICY "Users can read their own reads"
  ON public.announcement_reads FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert their own reads"
  ON public.announcement_reads FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own reads"
  ON public.announcement_reads FOR UPDATE TO authenticated
  USING (user_id = auth.uid());

-- Admin can read all reads for stats
CREATE POLICY "Admin can read all announcement reads"
  ON public.announcement_reads FOR SELECT TO authenticated
  USING (public.is_hr_or_admin(auth.uid()));

-- Create storage bucket for announcement attachments
INSERT INTO storage.buckets (id, name, public) VALUES ('announcement-attachments', 'announcement-attachments', true);

-- Storage RLS
CREATE POLICY "Admin/HR can upload announcement attachments"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'announcement-attachments' AND public.is_hr_or_admin(auth.uid()));

CREATE POLICY "Anyone authenticated can read announcement attachments"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'announcement-attachments');

CREATE POLICY "Admin/HR can delete announcement attachments"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'announcement-attachments' AND public.is_hr_or_admin(auth.uid()));
