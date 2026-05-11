-- Function to bulk verify solutions with filters (avoids sending thousands of IDs)
CREATE OR REPLACE FUNCTION bulk_verify_solutions(
  p_company_id UUID,
  p_source_type TEXT DEFAULT NULL,
  p_is_verified BOOLEAN DEFAULT NULL,
  p_brand TEXT DEFAULT NULL,
  p_model TEXT DEFAULT NULL,
  p_search TEXT DEFAULT NULL
) RETURNS INTEGER AS $$
DECLARE
  updated_count INTEGER;
BEGIN
  UPDATE ai_learned_solutions
  SET is_verified = true, updated_at = now()
  WHERE company_id = p_company_id
    AND (p_source_type IS NULL OR source_type = p_source_type)
    AND (p_is_verified IS NULL OR is_verified = p_is_verified)
    AND (p_brand IS NULL OR machine_brand = p_brand)
    AND (p_model IS NULL OR machine_model = p_model)
    AND (p_search IS NULL OR (
      problem_description ILIKE '%' || p_search || '%' OR
      solution_summary ILIKE '%' || p_search || '%'
    ));
  
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RETURN updated_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;