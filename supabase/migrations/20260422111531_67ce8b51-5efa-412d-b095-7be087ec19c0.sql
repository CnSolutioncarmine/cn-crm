
CREATE TABLE public.printer_admin_credentials (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  serial_number TEXT,
  ip_address TEXT,
  brand TEXT,
  model TEXT,
  username TEXT NOT NULL,
  password_ciphertext BYTEA NOT NULL,
  iv BYTEA NOT NULL,
  auth_key_version INT NOT NULL DEFAULT 1,
  notes TEXT,
  last_used_at TIMESTAMPTZ,
  last_login_success BOOLEAN,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT pac_target_chk CHECK (serial_number IS NOT NULL OR ip_address IS NOT NULL)
);

CREATE UNIQUE INDEX printer_admin_credentials_serial_uq
  ON public.printer_admin_credentials(company_id, serial_number)
  WHERE serial_number IS NOT NULL;
CREATE UNIQUE INDEX printer_admin_credentials_ip_uq
  ON public.printer_admin_credentials(company_id, ip_address)
  WHERE serial_number IS NULL AND ip_address IS NOT NULL;

ALTER TABLE public.printer_admin_credentials ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Tecnici view credentials own company"
  ON public.printer_admin_credentials FOR SELECT TO authenticated
  USING (
    company_id = public.get_employee_company_id(auth.uid())
    AND (
      public.has_role(auth.uid(), 'admin')
      OR public.has_role(auth.uid(), 'super_admin')
      OR public.has_role(auth.uid(), 'tecnico')
      OR public.has_role(auth.uid(), 'responsabile_tecnico')
    )
  );

CREATE POLICY "Tecnici insert credentials own company"
  ON public.printer_admin_credentials FOR INSERT TO authenticated
  WITH CHECK (
    company_id = public.get_employee_company_id(auth.uid())
    AND (
      public.has_role(auth.uid(), 'admin')
      OR public.has_role(auth.uid(), 'super_admin')
      OR public.has_role(auth.uid(), 'tecnico')
      OR public.has_role(auth.uid(), 'responsabile_tecnico')
    )
  );

CREATE POLICY "Tecnici update credentials own company"
  ON public.printer_admin_credentials FOR UPDATE TO authenticated
  USING (
    company_id = public.get_employee_company_id(auth.uid())
    AND (
      public.has_role(auth.uid(), 'admin')
      OR public.has_role(auth.uid(), 'super_admin')
      OR public.has_role(auth.uid(), 'tecnico')
      OR public.has_role(auth.uid(), 'responsabile_tecnico')
    )
  );

CREATE POLICY "Admins delete credentials own company"
  ON public.printer_admin_credentials FOR DELETE TO authenticated
  USING (
    company_id = public.get_employee_company_id(auth.uid())
    AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  );

CREATE TRIGGER pac_set_updated_at
  BEFORE UPDATE ON public.printer_admin_credentials
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


CREATE TABLE public.printer_credential_requests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  agent_instance_id UUID REFERENCES public.agent_instances(id) ON DELETE SET NULL,
  serial_number TEXT,
  ip_address TEXT NOT NULL,
  brand TEXT,
  model TEXT,
  endpoint_path TEXT,
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','provided','ignored','expired')),
  attempted_default_users JSONB DEFAULT '[]'::jsonb,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ,
  resolved_by UUID REFERENCES auth.users(id),
  credential_id UUID REFERENCES public.printer_admin_credentials(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX pcr_company_status_idx
  ON public.printer_credential_requests(company_id, status, requested_at DESC);
CREATE INDEX pcr_agent_idx
  ON public.printer_credential_requests(agent_instance_id);

ALTER TABLE public.printer_credential_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Tecnici view credential requests own company"
  ON public.printer_credential_requests FOR SELECT TO authenticated
  USING (
    company_id = public.get_employee_company_id(auth.uid())
    AND (
      public.has_role(auth.uid(), 'admin')
      OR public.has_role(auth.uid(), 'super_admin')
      OR public.has_role(auth.uid(), 'tecnico')
      OR public.has_role(auth.uid(), 'responsabile_tecnico')
    )
  );

CREATE POLICY "Tecnici update credential requests own company"
  ON public.printer_credential_requests FOR UPDATE TO authenticated
  USING (
    company_id = public.get_employee_company_id(auth.uid())
    AND (
      public.has_role(auth.uid(), 'admin')
      OR public.has_role(auth.uid(), 'super_admin')
      OR public.has_role(auth.uid(), 'tecnico')
      OR public.has_role(auth.uid(), 'responsabile_tecnico')
    )
  );

CREATE POLICY "Admins delete credential requests own company"
  ON public.printer_credential_requests FOR DELETE TO authenticated
  USING (
    company_id = public.get_employee_company_id(auth.uid())
    AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  );

CREATE TRIGGER pcr_set_updated_at
  BEFORE UPDATE ON public.printer_credential_requests
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
