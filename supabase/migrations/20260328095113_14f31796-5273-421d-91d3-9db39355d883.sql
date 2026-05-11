ALTER TABLE public.machines
  ADD COLUMN warranty_id uuid REFERENCES public.warranties(id) ON DELETE SET NULL,
  ADD COLUMN warranty_start_date date;