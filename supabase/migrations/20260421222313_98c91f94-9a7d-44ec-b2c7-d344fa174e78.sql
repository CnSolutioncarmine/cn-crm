-- Fix bulk_create_printer_qr_labels: use company_memberships (correct table) instead of non-existent user_company_assignments
CREATE OR REPLACE FUNCTION public.bulk_create_printer_qr_labels(
  p_count integer,
  p_template_id uuid DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS SETOF public.printer_qr_labels
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_company_id UUID;
  v_user_id UUID;
  i INT;
  v_record public.printer_qr_labels;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Non autenticato';
  END IF;

  -- Prefer the default membership; fall back to any membership
  SELECT company_id INTO v_company_id
  FROM public.company_memberships
  WHERE user_id = v_user_id
  ORDER BY is_default DESC NULLS LAST, created_at ASC
  LIMIT 1;

  -- Fallback to employees.company_id if no membership row exists
  IF v_company_id IS NULL THEN
    SELECT company_id INTO v_company_id
    FROM public.employees
    WHERE user_id = v_user_id
    LIMIT 1;
  END IF;

  IF v_company_id IS NULL THEN
    RAISE EXCEPTION 'Utente non assegnato a nessuna azienda';
  END IF;

  IF p_count < 1 OR p_count > 1000 THEN
    RAISE EXCEPTION 'Quantità non valida (1-1000)';
  END IF;

  FOR i IN 1..p_count LOOP
    INSERT INTO public.printer_qr_labels (
      company_id, created_by, short_code, access_token, status, template_id, notes
    ) VALUES (
      v_company_id,
      v_user_id,
      public.generate_printer_qr_short_code(),
      public.generate_printer_qr_token(),
      'libero',
      p_template_id,
      p_notes
    )
    RETURNING * INTO v_record;
    RETURN NEXT v_record;
  END LOOP;
  RETURN;
END;
$$;