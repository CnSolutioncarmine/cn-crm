
CREATE OR REPLACE FUNCTION public.get_distinct_category_hierarchy(p_product_category text)
RETURNS TABLE(category_name text, group_name text, subgroup_name text)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT DISTINCT 
    (technical_specs::jsonb)->>'category_name',
    (technical_specs::jsonb)->>'group_name', 
    (technical_specs::jsonb)->>'subgroup_name'
  FROM products
  WHERE product_category::text = p_product_category
    AND technical_specs IS NOT NULL
    AND technical_specs LIKE '{%'
    AND (technical_specs::jsonb)->>'category_name' IS NOT NULL
  ORDER BY 1, 2, 3;
$$;
