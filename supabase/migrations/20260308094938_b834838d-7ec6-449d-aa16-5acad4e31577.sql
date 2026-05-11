
DROP FUNCTION IF EXISTS public.validate_commission_sign_token(uuid);

CREATE OR REPLACE FUNCTION public.validate_commission_sign_token(p_token uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_token_record RECORD;
  v_commission RECORD;
  v_lines jsonb;
BEGIN
  SELECT * INTO v_token_record
  FROM commission_signature_tokens
  WHERE token = p_token
    AND status = 'pending'
    AND expires_at > now();

  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Token non valido o scaduto');
  END IF;

  SELECT * INTO v_commission
  FROM sales_commissions
  WHERE id = v_token_record.commission_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Commissione non trovata');
  END IF;

  SELECT COALESCE(jsonb_agg(to_jsonb(sub) ORDER BY sub.line_number), '[]'::jsonb)
  INTO v_lines
  FROM (
    SELECT * FROM sales_commission_lines
    WHERE commission_id = v_commission.id
    ORDER BY line_number
  ) sub;

  RETURN jsonb_build_object(
    'valid', true,
    'commission_id', v_commission.id,
    'commission_number', v_commission.commission_number,
    'ragione_sociale', v_commission.ragione_sociale,
    'email', COALESCE(v_token_record.signer_email, v_commission.email),
    'lines', v_lines,
    'note_installazione', v_commission.note_installazione,
    'omaggi', v_commission.omaggi,
    'contatore_unico', v_commission.contatore_unico,
    'copie_bw_incluse', v_commission.copie_bw_incluse,
    'copie_colore_incluse', v_commission.copie_colore_incluse,
    'eccedenza_bw', v_commission.eccedenza_bw,
    'eccedenza_colore', v_commission.eccedenza_colore
  );
END;
$$;
