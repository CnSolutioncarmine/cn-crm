-- =============================================
-- FASE 1: AUDIT TRAIL E STORICO MACCHINE
-- =============================================

-- 1. TABELLA AUDIT LOGS - Traccia tutte le modifiche
CREATE TABLE public.audit_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  table_name TEXT NOT NULL,
  record_id UUID NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('INSERT', 'UPDATE', 'DELETE')),
  old_data JSONB,
  new_data JSONB,
  changed_fields TEXT[],
  user_id UUID,
  user_email TEXT,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Indici per performance
CREATE INDEX idx_audit_logs_table_record ON public.audit_logs(table_name, record_id);
CREATE INDEX idx_audit_logs_company ON public.audit_logs(company_id);
CREATE INDEX idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
CREATE INDEX idx_audit_logs_user ON public.audit_logs(user_id);

-- RLS per audit_logs
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view audit logs for their company"
ON public.audit_logs FOR SELECT
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships 
    WHERE user_id = auth.uid()
  )
);

-- 2. TABELLA MACHINE HISTORY - Storico eventi macchine
CREATE TABLE public.machine_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  machine_id UUID NOT NULL REFERENCES public.machines(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN (
    'installation', 'relocation', 'replacement', 'repair', 
    'status_change', 'contract_change', 'counter_anomaly', 'decommission'
  )),
  event_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  from_client_id UUID REFERENCES public.clients(id),
  to_client_id UUID REFERENCES public.clients(id),
  from_location TEXT,
  to_location TEXT,
  from_status TEXT,
  to_status TEXT,
  related_ticket_id UUID REFERENCES public.tickets(id),
  related_contract_id UUID REFERENCES public.contracts(id),
  notes TEXT,
  metadata JSONB,
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Indici
CREATE INDEX idx_machine_history_machine ON public.machine_history(machine_id);
CREATE INDEX idx_machine_history_event_date ON public.machine_history(event_date DESC);
CREATE INDEX idx_machine_history_event_type ON public.machine_history(event_type);

-- RLS
ALTER TABLE public.machine_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view machine history for their company"
ON public.machine_history FOR SELECT
USING (
  machine_id IN (
    SELECT id FROM public.machines 
    WHERE company_id IN (
      SELECT company_id FROM public.company_memberships 
      WHERE user_id = auth.uid()
    )
  )
);

CREATE POLICY "Users can insert machine history for their company"
ON public.machine_history FOR INSERT
WITH CHECK (
  machine_id IN (
    SELECT id FROM public.machines 
    WHERE company_id IN (
      SELECT company_id FROM public.company_memberships 
      WHERE user_id = auth.uid()
    )
  )
);

-- 3. FUNZIONE PER REGISTRARE AUDIT LOG
CREATE OR REPLACE FUNCTION public.log_audit()
RETURNS TRIGGER AS $$
DECLARE
  v_old_data JSONB;
  v_new_data JSONB;
  v_changed_fields TEXT[];
  v_company_id UUID;
  v_user_id UUID;
  v_user_email TEXT;
  key TEXT;
BEGIN
  -- Get current user
  v_user_id := auth.uid();
  SELECT email INTO v_user_email FROM auth.users WHERE id = v_user_id;
  
  IF TG_OP = 'DELETE' THEN
    v_old_data := to_jsonb(OLD);
    v_new_data := NULL;
    v_company_id := OLD.company_id;
  ELSIF TG_OP = 'INSERT' THEN
    v_old_data := NULL;
    v_new_data := to_jsonb(NEW);
    v_company_id := NEW.company_id;
  ELSIF TG_OP = 'UPDATE' THEN
    v_old_data := to_jsonb(OLD);
    v_new_data := to_jsonb(NEW);
    v_company_id := COALESCE(NEW.company_id, OLD.company_id);
    
    -- Calculate changed fields
    FOR key IN SELECT jsonb_object_keys(v_new_data)
    LOOP
      IF v_old_data->key IS DISTINCT FROM v_new_data->key THEN
        v_changed_fields := array_append(v_changed_fields, key);
      END IF;
    END LOOP;
  END IF;
  
  INSERT INTO public.audit_logs (
    company_id, table_name, record_id, action,
    old_data, new_data, changed_fields,
    user_id, user_email
  ) VALUES (
    v_company_id, TG_TABLE_NAME, COALESCE(NEW.id, OLD.id), TG_OP,
    v_old_data, v_new_data, v_changed_fields,
    v_user_id, v_user_email
  );
  
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 4. FUNZIONE PER REGISTRARE STORICO MACCHINE
CREATE OR REPLACE FUNCTION public.log_machine_history()
RETURNS TRIGGER AS $$
DECLARE
  v_event_type TEXT;
  v_notes TEXT;
BEGIN
  -- Detect event type based on changes
  IF TG_OP = 'INSERT' THEN
    v_event_type := 'installation';
    v_notes := 'Macchina inserita nel sistema';
    
    INSERT INTO public.machine_history (
      machine_id, event_type, to_client_id, to_location, to_status,
      notes, created_by
    ) VALUES (
      NEW.id, v_event_type, NEW.client_id, NEW.installation_address, NEW.status,
      v_notes, auth.uid()
    );
    
  ELSIF TG_OP = 'UPDATE' THEN
    -- Check for client change (relocation)
    IF OLD.client_id IS DISTINCT FROM NEW.client_id THEN
      INSERT INTO public.machine_history (
        machine_id, event_type, 
        from_client_id, to_client_id,
        from_location, to_location,
        notes, created_by
      ) VALUES (
        NEW.id, 'relocation',
        OLD.client_id, NEW.client_id,
        OLD.installation_address, NEW.installation_address,
        'Macchina trasferita a nuovo cliente', auth.uid()
      );
    -- Check for location change within same client
    ELSIF OLD.installation_address IS DISTINCT FROM NEW.installation_address THEN
      INSERT INTO public.machine_history (
        machine_id, event_type,
        from_location, to_location,
        notes, created_by
      ) VALUES (
        NEW.id, 'relocation',
        OLD.installation_address, NEW.installation_address,
        'Macchina spostata di sede', auth.uid()
      );
    END IF;
    
    -- Check for status change
    IF OLD.status IS DISTINCT FROM NEW.status THEN
      INSERT INTO public.machine_history (
        machine_id, event_type,
        from_status, to_status,
        notes, created_by
      ) VALUES (
        NEW.id, 'status_change',
        OLD.status, NEW.status,
        'Cambio stato macchina', auth.uid()
      );
    END IF;
    
  ELSIF TG_OP = 'DELETE' THEN
    INSERT INTO public.machine_history (
      machine_id, event_type,
      from_client_id, from_status,
      notes, created_by
    ) VALUES (
      OLD.id, 'decommission',
      OLD.client_id, OLD.status,
      'Macchina dismessa/eliminata', auth.uid()
    );
  END IF;
  
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 5. CREARE TRIGGER PER AUDIT SULLE TABELLE PRINCIPALI
CREATE TRIGGER audit_clients
  AFTER INSERT OR UPDATE OR DELETE ON public.clients
  FOR EACH ROW EXECUTE FUNCTION public.log_audit();

CREATE TRIGGER audit_machines
  AFTER INSERT OR UPDATE OR DELETE ON public.machines
  FOR EACH ROW EXECUTE FUNCTION public.log_audit();

CREATE TRIGGER audit_contracts
  AFTER INSERT OR UPDATE OR DELETE ON public.contracts
  FOR EACH ROW EXECUTE FUNCTION public.log_audit();

CREATE TRIGGER audit_tickets
  AFTER INSERT OR UPDATE OR DELETE ON public.tickets
  FOR EACH ROW EXECUTE FUNCTION public.log_audit();

-- 6. CREARE TRIGGER PER STORICO MACCHINE
CREATE TRIGGER machine_history_trigger
  AFTER INSERT OR UPDATE OR DELETE ON public.machines
  FOR EACH ROW EXECUTE FUNCTION public.log_machine_history();

-- 7. TABELLA STORICO MODIFICHE CONTRATTI
CREATE TABLE public.contract_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  contract_id UUID NOT NULL REFERENCES public.contracts(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN (
    'created', 'renewed', 'modified', 'suspended', 'terminated', 'machine_changed'
  )),
  event_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  from_machine_id UUID REFERENCES public.machines(id),
  to_machine_id UUID REFERENCES public.machines(id),
  from_status TEXT,
  to_status TEXT,
  old_values JSONB,
  new_values JSONB,
  notes TEXT,
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX idx_contract_history_contract ON public.contract_history(contract_id);
CREATE INDEX idx_contract_history_event_date ON public.contract_history(event_date DESC);

ALTER TABLE public.contract_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view contract history for their company"
ON public.contract_history FOR SELECT
USING (
  contract_id IN (
    SELECT id FROM public.contracts 
    WHERE company_id IN (
      SELECT company_id FROM public.company_memberships 
      WHERE user_id = auth.uid()
    )
  )
);

CREATE POLICY "Users can insert contract history for their company"
ON public.contract_history FOR INSERT
WITH CHECK (
  contract_id IN (
    SELECT id FROM public.contracts 
    WHERE company_id IN (
      SELECT company_id FROM public.company_memberships 
      WHERE user_id = auth.uid()
    )
  )
);

-- 8. TRIGGER PER STORICO CONTRATTI
CREATE OR REPLACE FUNCTION public.log_contract_history()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.contract_history (
      contract_id, event_type, to_status, notes, created_by
    ) VALUES (
      NEW.id, 'created', NEW.status, 'Contratto creato', auth.uid()
    );
    
  ELSIF TG_OP = 'UPDATE' THEN
    -- Status change
    IF OLD.status IS DISTINCT FROM NEW.status THEN
      INSERT INTO public.contract_history (
        contract_id, event_type, from_status, to_status, notes, created_by
      ) VALUES (
        NEW.id, 
        CASE 
          WHEN NEW.status = 'sospeso' THEN 'suspended'
          WHEN NEW.status = 'cessato' THEN 'terminated'
          ELSE 'modified'
        END,
        OLD.status, NEW.status, 
        'Cambio stato contratto', auth.uid()
      );
    END IF;
    
    -- Machine change
    IF OLD.machine_id IS DISTINCT FROM NEW.machine_id THEN
      INSERT INTO public.contract_history (
        contract_id, event_type, from_machine_id, to_machine_id, notes, created_by
      ) VALUES (
        NEW.id, 'machine_changed', OLD.machine_id, NEW.machine_id,
        'Macchina associata modificata', auth.uid()
      );
    END IF;
    
    -- Fee or terms change
    IF OLD.monthly_fee IS DISTINCT FROM NEW.monthly_fee 
       OR OLD.included_copies_bw IS DISTINCT FROM NEW.included_copies_bw
       OR OLD.included_copies_color IS DISTINCT FROM NEW.included_copies_color THEN
      INSERT INTO public.contract_history (
        contract_id, event_type, 
        old_values, new_values,
        notes, created_by
      ) VALUES (
        NEW.id, 'modified',
        jsonb_build_object(
          'monthly_fee', OLD.monthly_fee,
          'included_copies_bw', OLD.included_copies_bw,
          'included_copies_color', OLD.included_copies_color
        ),
        jsonb_build_object(
          'monthly_fee', NEW.monthly_fee,
          'included_copies_bw', NEW.included_copies_bw,
          'included_copies_color', NEW.included_copies_color
        ),
        'Modifica condizioni contrattuali', auth.uid()
      );
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER contract_history_trigger
  AFTER INSERT OR UPDATE ON public.contracts
  FOR EACH ROW EXECUTE FUNCTION public.log_contract_history();

-- 9. ENABLE REALTIME PER AUDIT (opzionale per dashboard live)
ALTER PUBLICATION supabase_realtime ADD TABLE public.audit_logs;