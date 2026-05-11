-- Create module_permissions table for granular access control
CREATE TABLE public.module_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  module_key TEXT NOT NULL,
  can_view BOOLEAN DEFAULT true,
  can_edit BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (user_id, module_key)
);

-- Enable Row Level Security
ALTER TABLE public.module_permissions ENABLE ROW LEVEL SECURITY;

-- Create security definer function to check module permissions
CREATE OR REPLACE FUNCTION public.has_module_permission(_user_id uuid, _module_key text, _permission text DEFAULT 'view')
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE 
    -- Admins have full access to everything
    WHEN public.has_role(_user_id, 'admin') THEN true
    -- HR users have access to HR modules
    WHEN public.has_role(_user_id, 'hr') AND _module_key IN ('hr', 'dashboard', 'dipendenti', 'ferie', 'presenze', 'timbrature', 'note_spese') THEN true
    -- Check specific module permissions
    WHEN _permission = 'view' THEN EXISTS (
      SELECT 1 FROM public.module_permissions
      WHERE user_id = _user_id AND module_key = _module_key AND can_view = true
    )
    WHEN _permission = 'edit' THEN EXISTS (
      SELECT 1 FROM public.module_permissions
      WHERE user_id = _user_id AND module_key = _module_key AND can_edit = true
    )
    ELSE false
  END
$$;

-- RLS Policies for module_permissions table
-- Admins can view all permissions
CREATE POLICY "Admins can view all module permissions"
ON public.module_permissions
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Admins can insert permissions
CREATE POLICY "Admins can insert module permissions"
ON public.module_permissions
FOR INSERT
TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Admins can update permissions
CREATE POLICY "Admins can update module permissions"
ON public.module_permissions
FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Admins can delete permissions
CREATE POLICY "Admins can delete module permissions"
ON public.module_permissions
FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Users can view their own permissions
CREATE POLICY "Users can view own module permissions"
ON public.module_permissions
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- Create trigger for updated_at
CREATE TRIGGER update_module_permissions_updated_at
BEFORE UPDATE ON public.module_permissions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();