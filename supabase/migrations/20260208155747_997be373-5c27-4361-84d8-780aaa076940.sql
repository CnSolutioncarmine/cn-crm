-- Create view for pricing analytics summary
CREATE OR REPLACE VIEW public.pricing_analytics_summary AS
SELECT 
  COUNT(*) as total_products,
  COUNT(CASE WHEN margin_pct < 0 THEN 1 END) as below_cost,
  COUNT(CASE WHEN margin_pct >= 0 AND margin_pct < 10 THEN 1 END) as low_margin,
  COUNT(CASE WHEN margin_pct >= 10 AND margin_pct < 20 THEN 1 END) as margin_10_20,
  COUNT(CASE WHEN margin_pct >= 20 AND margin_pct < 30 THEN 1 END) as margin_20_30,
  COUNT(CASE WHEN margin_pct >= 30 THEN 1 END) as margin_30_plus,
  ROUND(AVG(margin_pct)::numeric, 2) as avg_margin,
  ROUND(SUM(CASE WHEN margin_pct < 10 THEN purchase_price ELSE 0 END)::numeric, 2) as value_at_risk
FROM (
  SELECT 
    purchase_price,
    recommended_sale_price,
    CASE 
      WHEN purchase_price > 0 AND recommended_sale_price > 0 
      THEN ((recommended_sale_price - purchase_price) / purchase_price) * 100
      ELSE NULL 
    END as margin_pct
  FROM products
  WHERE purchase_price > 0 AND recommended_sale_price > 0
) t;

-- Create RPC function to get margin distribution
CREATE OR REPLACE FUNCTION public.get_margin_distribution()
RETURNS TABLE (
  segment text,
  count bigint,
  percentage numeric,
  color text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  total_count bigint;
BEGIN
  SELECT COUNT(*) INTO total_count
  FROM products
  WHERE purchase_price > 0 AND recommended_sale_price > 0;
  
  RETURN QUERY
  SELECT 
    segments.segment,
    segments.cnt,
    ROUND((segments.cnt::numeric / NULLIF(total_count, 0)::numeric) * 100, 2) as percentage,
    segments.color
  FROM (
    SELECT 'Sotto Costo' as segment, 
           COUNT(*) as cnt,
           '#ef4444' as color,
           1 as sort_order
    FROM products
    WHERE purchase_price > 0 AND recommended_sale_price > 0
      AND ((recommended_sale_price - purchase_price) / purchase_price) * 100 < 0
    UNION ALL
    SELECT '0-10%' as segment,
           COUNT(*) as cnt,
           '#f97316' as color,
           2 as sort_order
    FROM products
    WHERE purchase_price > 0 AND recommended_sale_price > 0
      AND ((recommended_sale_price - purchase_price) / purchase_price) * 100 >= 0
      AND ((recommended_sale_price - purchase_price) / purchase_price) * 100 < 10
    UNION ALL
    SELECT '10-20%' as segment,
           COUNT(*) as cnt,
           '#eab308' as color,
           3 as sort_order
    FROM products
    WHERE purchase_price > 0 AND recommended_sale_price > 0
      AND ((recommended_sale_price - purchase_price) / purchase_price) * 100 >= 10
      AND ((recommended_sale_price - purchase_price) / purchase_price) * 100 < 20
    UNION ALL
    SELECT '20-30%' as segment,
           COUNT(*) as cnt,
           '#84cc16' as color,
           4 as sort_order
    FROM products
    WHERE purchase_price > 0 AND recommended_sale_price > 0
      AND ((recommended_sale_price - purchase_price) / purchase_price) * 100 >= 20
      AND ((recommended_sale_price - purchase_price) / purchase_price) * 100 < 30
    UNION ALL
    SELECT '30%+' as segment,
           COUNT(*) as cnt,
           '#22c55e' as color,
           5 as sort_order
    FROM products
    WHERE purchase_price > 0 AND recommended_sale_price > 0
      AND ((recommended_sale_price - purchase_price) / purchase_price) * 100 >= 30
  ) segments
  ORDER BY segments.sort_order;
END;
$$;

-- Create RPC function to get critical products (below 10% margin)
CREATE OR REPLACE FUNCTION public.get_critical_products(
  p_limit int DEFAULT 50,
  p_offset int DEFAULT 0
)
RETURNS TABLE (
  id uuid,
  sku text,
  name text,
  brand text,
  purchase_price numeric,
  sale_price numeric,
  margin_pct numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    p.id,
    p.sku,
    p.name,
    p.brand,
    p.purchase_price::numeric,
    p.recommended_sale_price::numeric as sale_price,
    ROUND(((p.recommended_sale_price - p.purchase_price) / NULLIF(p.purchase_price, 0)) * 100, 2) as margin_pct
  FROM products p
  WHERE p.purchase_price > 0 AND p.recommended_sale_price > 0
    AND ((p.recommended_sale_price - p.purchase_price) / p.purchase_price) * 100 < 10
  ORDER BY margin_pct ASC
  LIMIT p_limit
  OFFSET p_offset;
END;
$$;

-- Create RPC function to get weekly pricing trends
CREATE OR REPLACE FUNCTION public.get_weekly_price_trends(
  p_weeks int DEFAULT 8
)
RETURNS TABLE (
  week_start date,
  avg_margin numeric,
  price_changes bigint,
  products_updated bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  WITH weeks AS (
    SELECT generate_series(
      date_trunc('week', CURRENT_DATE - (p_weeks || ' weeks')::interval),
      date_trunc('week', CURRENT_DATE),
      '1 week'::interval
    )::date as week_start
  )
  SELECT 
    w.week_start,
    COALESCE(ROUND(AVG(
      CASE 
        WHEN ppc.new_price > 0 AND ppc.old_price > 0 
        THEN ((ppc.new_price - ppc.old_price) / ppc.old_price) * 100 
        ELSE NULL 
      END
    )::numeric, 2), 0) as avg_margin,
    COUNT(ppc.id) as price_changes,
    COUNT(DISTINCT ppc.product_id) as products_updated
  FROM weeks w
  LEFT JOIN product_price_changes ppc 
    ON ppc.changed_at >= w.week_start 
    AND ppc.changed_at < w.week_start + interval '1 week'
  GROUP BY w.week_start
  ORDER BY w.week_start;
END;
$$;

-- Grant permissions
GRANT SELECT ON public.pricing_analytics_summary TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.get_margin_distribution() TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.get_critical_products(int, int) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.get_weekly_price_trends(int) TO authenticated, anon;