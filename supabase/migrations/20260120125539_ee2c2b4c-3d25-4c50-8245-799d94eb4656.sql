-- Fix infinite recursion in RLS policies by using SECURITY DEFINER functions

-- Step 1: Drop problematic policies
DROP POLICY IF EXISTS "Allow public view contracts via signature token" ON public.contracts;
DROP POLICY IF EXISTS "Allow public view clients via signature token" ON public.clients;
DROP POLICY IF EXISTS "Allow public view machines via signature token" ON public.machines;

-- Step 2: Create SECURITY DEFINER function to check for valid signature token
CREATE OR REPLACE FUNCTION public.has_valid_signature_token_for_contract(contract_id_input UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM contract_signatures
    WHERE contract_id = contract_id_input
    AND token IS NOT NULL
    AND token_expires_at > now()
    AND status = 'pending'
  );
$$;

-- Function to check if a client has a contract with valid signature token
CREATE OR REPLACE FUNCTION public.client_has_valid_signature_token(client_id_input UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM contracts c
    JOIN contract_signatures cs ON cs.contract_id = c.id
    WHERE c.client_id = client_id_input
    AND cs.token IS NOT NULL
    AND cs.token_expires_at > now()
    AND cs.status = 'pending'
  );
$$;

-- Function to check if a machine has a contract with valid signature token
CREATE OR REPLACE FUNCTION public.machine_has_valid_signature_token(machine_id_input UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM contracts c
    JOIN contract_signatures cs ON cs.contract_id = c.id
    WHERE c.machine_id = machine_id_input
    AND cs.token IS NOT NULL
    AND cs.token_expires_at > now()
    AND cs.status = 'pending'
  );
$$;

-- Step 3: Recreate policies using the SECURITY DEFINER functions
CREATE POLICY "Allow public view contracts via signature token"
ON public.contracts
FOR SELECT
TO public
USING (public.has_valid_signature_token_for_contract(id));

CREATE POLICY "Allow public view clients via signature token"
ON public.clients
FOR SELECT
TO public
USING (public.client_has_valid_signature_token(id));

CREATE POLICY "Allow public view machines via signature token"
ON public.machines
FOR SELECT
TO public
USING (public.machine_has_valid_signature_token(id));