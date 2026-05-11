-- Create customer portal users table (linked to clients)
CREATE TABLE public.customer_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  client_id UUID REFERENCES public.clients(id) ON DELETE CASCADE NOT NULL,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  is_primary_contact BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id),
  UNIQUE(email)
);

-- Enable RLS
ALTER TABLE public.customer_users ENABLE ROW LEVEL SECURITY;

-- Policies for customer_users
CREATE POLICY "Users can view their own customer profile"
ON public.customer_users FOR SELECT
TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Users can update their own customer profile"
ON public.customer_users FOR UPDATE
TO authenticated
USING (user_id = auth.uid());

-- Admins can manage all customer users
CREATE POLICY "Admins can manage customer users"
ON public.customer_users FOR ALL
TO authenticated
USING (public.is_admin(auth.uid()));

-- Allow customers to view their contracts
CREATE POLICY "Customers can view their contracts"
ON public.contracts FOR SELECT
TO authenticated
USING (
  client_id IN (
    SELECT client_id FROM public.customer_users WHERE user_id = auth.uid()
  )
  OR public.is_admin(auth.uid())
  OR EXISTS (SELECT 1 FROM public.employees WHERE user_id = auth.uid())
);

-- Allow customers to view their machines
CREATE POLICY "Customers can view their machines"
ON public.machines FOR SELECT
TO authenticated
USING (
  client_id IN (
    SELECT client_id FROM public.customer_users WHERE user_id = auth.uid()
  )
  OR public.is_admin(auth.uid())
  OR EXISTS (SELECT 1 FROM public.employees WHERE user_id = auth.uid())
);

-- Allow customers to view their tickets
CREATE POLICY "Customers can view their tickets"
ON public.tickets FOR SELECT
TO authenticated
USING (
  client_id IN (
    SELECT client_id FROM public.customer_users WHERE user_id = auth.uid()
  )
  OR public.is_admin(auth.uid())
  OR EXISTS (SELECT 1 FROM public.employees WHERE user_id = auth.uid())
);

-- Allow customers to create tickets
CREATE POLICY "Customers can create tickets"
ON public.tickets FOR INSERT
TO authenticated
WITH CHECK (
  client_id IN (
    SELECT client_id FROM public.customer_users WHERE user_id = auth.uid()
  )
);

-- Function to check if user is a customer
CREATE OR REPLACE FUNCTION public.is_customer(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.customer_users
    WHERE user_id = _user_id
      AND is_active = true
  )
$$;

-- Function to get customer's client_id
CREATE OR REPLACE FUNCTION public.get_customer_client_id(_user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT client_id
  FROM public.customer_users
  WHERE user_id = _user_id
  LIMIT 1
$$;

-- Trigger to update updated_at
CREATE TRIGGER update_customer_users_updated_at
BEFORE UPDATE ON public.customer_users
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();