
ALTER TABLE public.rental_ddts ADD COLUMN IF NOT EXISTS external_ddt_number text;
CREATE INDEX IF NOT EXISTS idx_rental_ddts_external_number ON public.rental_ddts(external_ddt_number);

-- Update the sync trigger to prefer external_ddt_number for document_number
CREATE OR REPLACE FUNCTION public.sync_rental_ddt_to_contract_cost()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cost_id uuid;
  v_doc_number text;
BEGIN
  v_doc_number := COALESCE(NEW.external_ddt_number, NEW.ddt_number);

  IF NEW.status = 'confirmed' AND NEW.contract_id IS NOT NULL THEN
    IF NEW.contract_ddt_cost_id IS NULL THEN
      INSERT INTO public.contract_ddt_costs (
        contract_id, company_id, document_date, document_number,
        description, cost_type, amount
      ) VALUES (
        NEW.contract_id, NEW.company_id, NEW.ddt_date, v_doc_number,
        COALESCE(NEW.transport_reason, 'DDT Conto Noleggio'),
        'noleggio_ddt', NEW.total_amount
      ) RETURNING id INTO v_cost_id;
      NEW.contract_ddt_cost_id := v_cost_id;
    ELSE
      UPDATE public.contract_ddt_costs
      SET document_date = NEW.ddt_date,
          document_number = v_doc_number,
          description = COALESCE(NEW.transport_reason, 'DDT Conto Noleggio'),
          amount = NEW.total_amount,
          contract_id = NEW.contract_id
      WHERE id = NEW.contract_ddt_cost_id;
    END IF;
  ELSIF NEW.status IN ('cancelled','draft') AND NEW.contract_ddt_cost_id IS NOT NULL THEN
    DELETE FROM public.contract_ddt_costs WHERE id = NEW.contract_ddt_cost_id;
    NEW.contract_ddt_cost_id := NULL;
  END IF;

  RETURN NEW;
END;
$$;
