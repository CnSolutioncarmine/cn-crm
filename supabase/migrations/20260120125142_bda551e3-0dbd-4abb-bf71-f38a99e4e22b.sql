-- Add RLS policies to allow public access to contract data when accessed via valid signature token
-- This enables the signature page to show contract details to unauthenticated users with a valid token

-- Policy for contracts: Allow SELECT when the contract has a valid pending signature token
CREATE POLICY "Allow public view contracts via signature token"
ON public.contracts
FOR SELECT
TO public
USING (
  EXISTS (
    SELECT 1 FROM contract_signatures cs
    WHERE cs.contract_id = contracts.id
    AND cs.token IS NOT NULL
    AND cs.token_expires_at > now()
    AND cs.status = 'pending'
  )
);

-- Policy for clients: Allow SELECT when the client has a contract with a valid signature token
CREATE POLICY "Allow public view clients via signature token"
ON public.clients
FOR SELECT
TO public
USING (
  EXISTS (
    SELECT 1 FROM contracts c
    JOIN contract_signatures cs ON cs.contract_id = c.id
    WHERE c.client_id = clients.id
    AND cs.token IS NOT NULL
    AND cs.token_expires_at > now()
    AND cs.status = 'pending'
  )
);

-- Policy for machines: Allow SELECT when the machine has a contract with a valid signature token
CREATE POLICY "Allow public view machines via signature token"
ON public.machines
FOR SELECT
TO public
USING (
  EXISTS (
    SELECT 1 FROM contracts c
    JOIN contract_signatures cs ON cs.contract_id = c.id
    WHERE c.machine_id = machines.id
    AND cs.token IS NOT NULL
    AND cs.token_expires_at > now()
    AND cs.status = 'pending'
  )
);