
-- ============================================================
-- 1. FIX: kb-tools storage - restrict upload/delete to authenticated
-- ============================================================
DROP POLICY IF EXISTS "Admins can upload tool files" ON storage.objects;
DROP POLICY IF EXISTS "Admins can delete tool files" ON storage.objects;

CREATE POLICY "Authenticated users can upload kb-tools files"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'kb-tools');

CREATE POLICY "Authenticated users can delete kb-tools files"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'kb-tools');

-- ============================================================
-- 2. FIX: contract-attachments - remove redundant public policies
-- ============================================================
DROP POLICY IF EXISTS "Allow public read from contract-attachments" ON storage.objects;
DROP POLICY IF EXISTS "Allow public update contract-attachments" ON storage.objects;
DROP POLICY IF EXISTS "Allow public upload to contract-attachments" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload contract attachments" ON storage.objects;
DROP POLICY IF EXISTS "Service role can manage contract attachments" ON storage.objects;

-- ============================================================
-- 3. FIX: contract_machines - remove old permissive public policies
-- ============================================================
DROP POLICY IF EXISTS "contract_machines_select" ON public.contract_machines;
DROP POLICY IF EXISTS "contract_machines_insert" ON public.contract_machines;
DROP POLICY IF EXISTS "contract_machines_update" ON public.contract_machines;
DROP POLICY IF EXISTS "contract_machines_delete" ON public.contract_machines;

-- Add proper authenticated policies for SELECT and INSERT
CREATE POLICY "Company members can select contract_machines"
ON public.contract_machines FOR SELECT TO authenticated
USING (user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Company members can insert contract_machines"
ON public.contract_machines FOR INSERT TO authenticated
WITH CHECK (user_belongs_to_company(auth.uid(), company_id));

-- ============================================================
-- 4. FIX: agent_proxy_requests - replace anon ALL true with restricted anon access
-- ============================================================
DROP POLICY IF EXISTS "Agent can read and update proxy requests via anon" ON public.agent_proxy_requests;

-- Agent needs to poll for pending requests and update with responses
-- Restrict to only reading/updating via specific agent_instance_id (validated at edge function level)
CREATE POLICY "Anon can read pending proxy requests"
ON public.agent_proxy_requests FOR SELECT TO anon
USING (status IN ('pending', 'processing'));

CREATE POLICY "Anon can update proxy request responses"
ON public.agent_proxy_requests FOR UPDATE TO anon
USING (status IN ('pending', 'processing'))
WITH CHECK (status IN ('pending', 'processing', 'completed', 'error', 'expired'));
