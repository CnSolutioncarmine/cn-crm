ALTER TABLE public.warehouses 
  ADD COLUMN IF NOT EXISTS warehouse_type text NOT NULL DEFAULT 'sede',
  ADD COLUMN IF NOT EXISTS assigned_employee_id uuid REFERENCES public.employees(id) ON DELETE SET NULL;