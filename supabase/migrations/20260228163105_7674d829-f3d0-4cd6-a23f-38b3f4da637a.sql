CREATE OR REPLACE FUNCTION public.log_audit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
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

    IF v_old_data ? 'company_id' THEN
      v_company_id := NULLIF(v_old_data->>'company_id', '')::uuid;
    END IF;
  ELSIF TG_OP = 'INSERT' THEN
    v_old_data := NULL;
    v_new_data := to_jsonb(NEW);

    IF v_new_data ? 'company_id' THEN
      v_company_id := NULLIF(v_new_data->>'company_id', '')::uuid;
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    v_old_data := to_jsonb(OLD);
    v_new_data := to_jsonb(NEW);

    IF v_new_data ? 'company_id' THEN
      v_company_id := NULLIF(v_new_data->>'company_id', '')::uuid;
    ELSIF v_old_data ? 'company_id' THEN
      v_company_id := NULLIF(v_old_data->>'company_id', '')::uuid;
    END IF;

    -- Calculate changed fields
    FOR key IN SELECT jsonb_object_keys(v_new_data)
    LOOP
      IF v_old_data->key IS DISTINCT FROM v_new_data->key THEN
        v_changed_fields := array_append(v_changed_fields, key);
      END IF;
    END LOOP;
  END IF;

  -- Fallback for tables without company_id (e.g. invoice_lines)
  IF v_company_id IS NULL AND TG_TABLE_NAME = 'invoice_lines' THEN
    SELECT i.company_id
    INTO v_company_id
    FROM public.invoices i
    WHERE i.id = COALESCE(NEW.invoice_id, OLD.invoice_id);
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
$function$;